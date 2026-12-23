import {mountManual} from "../offerly-extension/manualConnect";
import {useRef} from "react";
import {ConnectPanel} from "../networking/Connect";
import Outreach from "./Outreach";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiArrowUpRight } from "react-icons/fi";
import { supabase } from "../lib/supabaseClient";
import { recruiterMatches, followUpDate, searches, prompts, introduction } from "../lib/connect";

function ContactReminder({contact,onRefresh}) {
  const [date,setDate]=useState(()=>contact.next_follow_up || followUpDate());
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  async function record(){
    if(!date || !window.confirm("Have you already sent this message? This updates the contact’s follow-up date."))return;
    setBusy(true);
    try {
      const {data:{user}}=await supabase.auth.getUser();
      const now=new Date();
      const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
      let query=supabase.from("contacts").update({last_contacted:today,next_follow_up:date,updated_at:now.toISOString()})
        .eq("id",contact.id).eq("user_id",user.id);
      query=contact.next_follow_up?query.eq("next_follow_up",contact.next_follow_up):query.is("next_follow_up",null);
      const {error}=await query.select("id").single();
      if(error)throw error;
      setNotice("Follow-up saved for "+date+".");
      await onRefresh();
    } catch {setNotice("Check your contact for changes and try again.");}
    finally {setBusy(false);}
  }
  return <div className="choices">
    <label>Follow up on <input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
    <button className="tool" disabled={busy||!date} onClick={record}>I sent it · Schedule follow-up</button>
    <p role="status">{notice}</p>
  </div>;
}

function Composer({job, contact,onRefresh}) {
  const [subject,setSubject] = useState(job.role+" at "+job.company);
  const [type,setType] = useState(job.status==="Applied"?"After applying":Object.keys(prompts)[0]);
  const [tone,setTone] = useState("Professional");
  const [detail,setDetail] = useState("");
  const [draft,setDraft] = useState(null);
  const [feedback,setFeedback] = useState("");
  const [busy,setBusy] = useState(false);

  async function refine() {
    setBusy(true);
    try {
      const {data,error} = await supabase.functions.invoke("offerly-ai-agent", {
        body:{mode:"networkDraft",type,tone,draft}
      });
      if (error || !data?.draft) throw new Error();
      setDraft(data.draft);
      setFeedback("Check every claim before sending.");
    } catch {
      setFeedback("AI unavailable. Your draft is unchanged.");
    } finally {
      setBusy(false);
    }
  }

  return <fieldset disabled={busy}>
    <legend>Write to {contact.name}</legend>
    <div className="choices">
      <select aria-label="Message type" value={type} onChange={e => setType(e.target.value)}>
        {Object.keys(prompts).map(label => <option key={label}>{label}</option>)}
      </select>
      <select aria-label="Tone" value={tone} onChange={e => setTone(e.target.value)}>
        {["Professional","Friendly","Casual","Confident","Concise"].map(t => <option key={t}>{t}</option>)}
      </select>
    </div>
    <label>Email subject<input value={subject} onChange={e=>setSubject(e.target.value)}/></label>
    <textarea aria-label="Personal context" placeholder="Add a relevant skill or detail from a conversation" value={detail} maxLength={600} onChange={e => setDetail(e.target.value)}/>
    <button className="tool" onClick={() => {
      if (draft && !window.confirm("Replace your current draft?")) return;
      setDraft(introduction(job,contact,type,tone,detail));
      setFeedback("");
    }}>{draft ? "Replace draft" : "Create draft"}</button>
    {draft !== null && <textarea aria-label="Editable introduction" rows={8} maxLength={1800} value={draft} onChange={e => setDraft(e.target.value)}/>}
    {draft?.trim() && <>
      <p>Review the wording and any past interactions. AI editing shares this draft, message type and tone with OpenAI. Nothing is sent to the contact.</p>
      <div className="choices">
        {/^[^\s@?&#]+@[^\s@?&#]+$/.test(contact.email || "") && <a className="tool" href={"mailto:"+encodeURIComponent(contact.email)+"?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(draft)}>Open email composer</a>}
        {import.meta.env.VITE_NETWORK_DRAFTS==="true" && <button className="tool" disabled={draft.length>1800} onClick={refine}>{busy ? "Editing…" : "Edit with AI"}</button>}
        <button className="tool" onClick={async () => {
          try {await navigator.clipboard.writeText(draft); setFeedback("Copied");}
          catch {setFeedback("Select the text and copy manually.");}
        }}>Copy draft</button>
      </div>
      {import.meta.env.VITE_OUTREACH!=="true" && !["Rejected","Withdrawn"].includes(job.status) &&
        <ContactReminder contact={contact} onRefresh={onRefresh}/>}
    </>}
    <p role="status">{feedback}</p>
  </fieldset>;
}

export default function Discovery({contacts,onEdit,onAdd,onRefresh}) {
  const [params,setParams] = useSearchParams();
  const id = params.get("application") || "";
  const [jobs,setJobs] = useState(null);
  const [school,setSchool] = useState("");
  const [failed,setFailed] = useState(false);
  const selected=params.get("contact");
  useEffect(() => {
    let active = true;
    async function load() {
      const {data:{user}} = await supabase.auth.getUser();
      if (!user) throw new Error();
      const {data,error} = await supabase.from("applications").select("id,company,role,location,status").eq("user_id",user.id).order("company");
      if (error) throw error;
      if (active) setJobs(data);
    }
    load().catch(() => {if(active) setFailed(true);});
    return () => {active=false;};
  },[]);
  const job = jobs?.find(j => String(j.id) === id);
  const manual=useRef(null);
  useEffect(()=>{
    if(job&&manual.current)return mountManual(manual.current,job);
  },[job]);
  const matches = recruiterMatches(contacts,job);
  return <section className="panel discovery">
    <h2>Find connections</h2>
    {failed ? <p role="alert">Couldn’t load applications. Refresh to retry.</p> :
      <select aria-label="Choose application" value={id} onChange={e => {

        setParams(e.target.value ? {application:e.target.value} : {});
      }}>
        <option value="">{!jobs ? "Loading applications…" : jobs.length ? "Choose an application" : "Add an application to get started"}</option>
        {jobs?.map(j => <option key={j.id} value={j.id}>{j.company} · {j.role} {j.location}</option>)}
      </select>}
    {jobs && id && !job && <p>Application unavailable.</p>}
    {job && <>
      <div ref={manual}/>
      <ConnectPanel job={job} onRefresh={onRefresh}/>
      <h3>Your contacts at {job.company}</h3>
      {!matches.some(m=>m.recruiter) && <p>No recruiter confirmed. Search below or add a contact.</p>}
      {matches.map(({contact:c,reasons,recruiter}) => <article key={c.id}>
        <p>{recruiter ? "Possible recruiter · Assignment unknown" : "Other company contact"}</p>
        <strong>{c.name}</strong> {[c.role,c.status].filter(Boolean).join(" · ")}
        <p>{reasons.join(" · ")} {c.next_follow_up && " · Follow up "+c.next_follow_up}</p>
        <div className="choices">
          <button className="tool" onClick={() => setParams({application:id,contact:String(c.id)})}>Draft message</button>
          <button className="tool" onClick={() => onEdit({...c,next_follow_up:c.next_follow_up || followUpDate()})}>Edit or schedule follow-up</button>
        </div>
        {import.meta.env.VITE_OUTREACH==="true" && <Outreach key={id} job={job} contact={c}/>}
        {selected === String(c.id) && <Composer onRefresh={onRefresh} key={id} job={job} contact={c}/>}
      </article>)}
      <h3>Explore beyond your network</h3>
      <p>Searches open on LinkedIn or Google. Verify roles and affiliations before reaching out.</p>
      <input aria-label="University" placeholder="University for alumni search" value={school} onChange={e => setSchool(e.target.value)}/>
      <div className="choices">{searches(job,school).map(({label,href}) =>
        <a className="tool" key={label} href={href} target="_blank" rel="noreferrer">{label}<FiArrowUpRight/></a>)}</div>
      <button className="tool" onClick={() => onAdd(job.company)}>Add contact at {job.company}</button>
    </>}
  </section>;
}
