import { useEffect, useRef, useState } from "react";
import { forwardingAddress } from "../../workers/inbox/address.js";
import { isConfirmation, statuses } from "../../supabase/functions/_shared/inbox.js";
import { matchApplication } from "../lib/inboxMatch";
import { useVisiblePoll } from "../lib/useVisiblePoll";
import { supabase } from "../lib/supabaseClient";

import InboxSetup from "./InboxSetup";

const domain = import.meta.env.VITE_INBOX_DOMAIN || "inbox.offerlyjob.com";

function Review({mail,jobs,busy,run}) {
  const match=matchApplication(mail,jobs);
  const [job,setJob]=useState(()=>String(match?.id ?? ""));
  const [status,setStatus]=useState(mail.suggestion);
  const [ai,setAi]=useState(null);
  const selected=jobs.find(j=>String(j.id)===job);
  const verification=isConfirmation(mail);
  async function classify(){
    setAi({loading:true});
    try {
      const {data,error}=await supabase.functions.invoke("offerly-ai-agent",{body:{mode:"classifyInbox",messageId:mail.id}});
      if(error) throw error;
      setAi(data.suggestion || {notice:"No clear status found. Choose one manually."});
    }catch(error){
      setAi({notice:error.context?.status===429?"AI limit reached. Choose a status manually.":"AI unavailable. You can still review manually."});
    }
  }
  return <article className="inbox-message">
    <div className="inbox-message-meta">
      <span className={"inbox-message-badge"+(mail.auto_applied ? " updated" : "")}>{mail.auto_applied ? "Updated" : verification ? "Verification" : "Needs review"}</span>
      <time dateTime={mail.received_at}>{new Date(mail.received_at).toLocaleString()}</time>
    </div>
    <h3>{mail.subject || "No subject"}</h3>
    <details className="inbox-preview" open={verification || undefined}>
      <summary><span className="inbox-excerpt">{mail.preview}</span><span className="inbox-preview-toggle">Read message</span></summary>
      <p>{mail.preview}</p>
    </details>
    {mail.auto_applied ? <strong>Updated automatically</strong> : !verification && <>
      <div className="mail-match">{match ? <>Suggested match · <strong>{match.company} — {match.role}</strong></> : "Choose an application to match this email"}</div>
      <details>
        <summary>{status ? "Review update · "+status : "Review and choose status"}</summary>
        <label>Application
          <select value={job} onChange={e=>setJob(e.target.value)}>
            <option value="">Choose an application</option>
            {jobs.map(j=><option key={j.id} value={j.id}>{j.company} · {j.role} ({j.status}) {j.location}</option>)}
          </select>
        </label>
        <label>New status
          <select value={status} onChange={e=>setStatus(e.target.value)}>
            <option value="">Choose status</option>
            {statuses.map(s=><option key={s}>{s}</option>)}
          </select>
        </label>
        <div className="mail-ai">
          {!ai && <><p>Send this subject and preview to OpenAI for a status suggestion. Uses one AI generation.</p>
            <button disabled={busy} onClick={classify}>Suggest with AI</button></>}
          <div role="status">{ai?.loading?"Reading preview…":ai?.notice}</div>
          {ai?.status && <><p>AI suggests {ai.status} · “{ai.evidence}”</p>
            <button onClick={()=>setStatus(ai.status)}>Use {ai.status}</button></>}
        </div>
        {selected && <p>Check the original email. This changes {selected.company} from {selected.status} to {status || "your chosen status"}.</p>}
        <button disabled={busy||!selected||!status||ai?.loading} onClick={()=>run(()=>supabase.rpc("inbox_apply",{
          message:mail.id,job,previous:selected.status,next_status:status
        }))}>Save update and remove preview</button>
      </details>
    </>}
    <button className="inbox-remove" disabled={busy} onClick={()=>run(()=>supabase.from("inbox_messages").delete().eq("id",mail.id))}>Remove from Offerly</button>
  </article>;
}

async function applications(userId){
  const jobs=[];
  for(let offset=0; ;offset+=500){
    const {data,error}=await supabase.from("applications").select("id,company,role,location,status")
      .eq("user_id",userId).order("updated_at",{ascending:false}).order("id").range(offset,offset+499);
    if(error) throw error;
    jobs.push(...data);
    if(data.length<500) return jobs;
  }
}

export default function ForwardingInbox({userId,completed}){
  const [state,setState]=useState(null);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [failed,setFailed]=useState(false);
  const [query,setQuery]=useState("");
  const [stage,setStage]=useState("All messages");
  const version=useRef(0);
  const lastFullSync=useRef(0);
  useEffect(()=>()=>{version.current++;},[]);
  async function run(action,quiet=false){
    if(busy) return;
    const request=++version.current;
    if(!quiet){setBusy(true);setNotice("");}
    try{
      if(action){
        const {error}=await action();
        if(error) throw error;
      }
      const full=!quiet || !state || Date.now()-lastFullSync.current>60000;
      const [alias,mail,jobs]=await Promise.all([
        full ? supabase.from("inbox_aliases").select("token").eq("user_id",userId).maybeSingle() : null,
        supabase.from("inbox_messages").select("*")
          .eq("user_id",userId).order("received_at",{ascending:false}).limit(30),
        full ? applications(userId) : state.jobs
      ]);
      if(alias?.error||mail.error) throw Error();
      if(request!==version.current) return;
      if(full) lastFullSync.current=Date.now();
      setState({token:full?alias.data?.token:state.token,mail:mail.data,jobs});
      setFailed(false);
      if(action) setNotice("");
    }catch{
      if(request===version.current){
        setFailed(true);
        if(action) setNotice("Couldn’t confirm the change. Check your inbox before trying again.");
      }
    }finally{if(!quiet && request===version.current) setBusy(false);}
  }
  useVisiblePoll(()=>run(null,true),domain && userId ? 15000 : 0);
  if(!domain || !userId) return null;
  const address=state?.token && forwardingAddress(state.token,domain);
  async function copy(value){
    try{await navigator.clipboard.writeText(value);setNotice("Copied.");}
    catch{setNotice("Select the text and copy it manually.");}
  }
  const visibleMail=(state?.mail || []).filter(mail=>{
    const match=matchApplication(mail,state?.jobs || []);
    const q=query.trim().toLocaleLowerCase();
    const text=[mail.subject,mail.preview,match?.company,match?.role].filter(Boolean).join(" ").toLocaleLowerCase();
    if(q && !text.includes(q)) return false;
    if(stage==="Needs review") return !mail.auto_applied && !isConfirmation(mail);
    if(stage==="Updated automatically") return !!mail.auto_applied;
    if(stage==="Confirmation") return isConfirmation(mail);
    if(statuses.includes(stage)) return mail.suggestion===stage || (mail.auto_applied && match && stage===match.status);
    return true;
  });
  return <section className="gmail-content-card forwarding">
    <InboxSetup userId={userId} completed={completed} onChange={()=>run()}/>
    {!state && !failed && <p role="status">Opening inbox…</p>}
    {address && <>
      <div className="mail-address">
        <h2>Forward to your inbox</h2>
        <p>Forward a recruiting email here to update your tracker.</p>
        <div className="mail-copy"><input readOnly aria-label="Forwarding address" value={address} onFocus={e=>e.target.select()}/>
          <button onClick={()=>copy(address)}>Copy address</button></div>
      </div>
      <details><summary>Privacy and address settings</summary>
        <p>Offerly saves the subject and a short preview until you delete or apply the update. Attachments are discarded.</p>
        <p>Remove your email filters before disabling this address. Existing previews will stay here.</p>
        <button disabled={busy} onClick={()=>run(()=>supabase.from("inbox_aliases").delete().eq("user_id",userId).eq("token",state.token))}>Disable address</button>
      </details>
    </>}
    <div role="status">{failed?"Couldn’t refresh. Try again. ":""}{notice}</div>
    {failed && <button disabled={busy} onClick={()=>run()}>Try again</button>}
    {!!state?.mail.length && <>
      <div className="inbox-list-heading"><h2>Recent messages</h2><span>{visibleMail.length} of {state.mail.length}</span></div>
      <div className="inbox-filters">
        <input type="search" aria-label="Search inbox" placeholder="Search sender, subject, or application" value={query} onChange={e=>setQuery(e.target.value)}/>
        <select aria-label="Filter inbox by stage" value={stage} onChange={e=>setStage(e.target.value)}>
          {["All messages",...statuses,"Updated automatically","Needs review","Confirmation"].map(item=><option key={item}>{item}</option>)}
        </select>
      </div>
    </>}
    {address && !state.mail.length && <p>Your first forwarded email will appear here automatically.</p>}
    {visibleMail.map(mail=><Review key={mail.id} mail={mail} jobs={state.jobs} busy={busy||failed} run={run}/>)}
    {state?.mail.length>0 && !visibleMail.length && <p className="inbox-empty-filter">No messages match. Try another search or stage.</p>}
  </section>;
}
