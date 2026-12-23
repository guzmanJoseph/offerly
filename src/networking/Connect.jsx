import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {supabase} from "../lib/supabaseClient";
import {mountConnect} from "../offerly-extension/connectPanel";
import {followUpDate} from "../lib/connect";
import "../offerly-extension/connect.css";

export const connectEnabled=import.meta.env.VITE_OFFERLY_CONNECT==="true";
async function call(body){
  const {data,error}=await supabase.functions.invoke("offerly-connect",{body});
  if(error){
    const details=await error.context?.json?.().catch(()=>null);
    throw Error(details?.error||"Offerly Connect is unavailable.");
  }
  return data;
}

export function ConnectPanel({job,onRefresh}){
 const ref=useRef(null);
 const id=job?.id;
 const active=connectEnabled&&id&&["Applied","Assessment","Interview","Offer"].includes(job.status);
 useEffect(()=>{
   if(!active)return;
   return mountConnect(ref.current,body=>call({...body,application:String(id)}),followUpDate,()=>{
     window.dispatchEvent(new Event("offerly-connect-change"));
     onRefresh?.();
   });
 },[id,active,onRefresh]);
 return active?<section ref={ref} aria-label="Offerly Connect"/>:null;
}

export function ConnectOverview(){
 const [result,setResult]=useState(null);
 const [notice,setNotice]=useState("");
 const [saving,setSaving]=useState(false);
 useEffect(()=>{
   let active=true;
   const load=()=>call({action:"stats"}).then(data=>{if(active)setResult(data);})
     .catch(()=>{if(active)setNotice("Couldn’t load Connect. Refresh to retry.");});
   void load();
   window.addEventListener("offerly-connect-change",load);
   return ()=>{active=false;window.removeEventListener("offerly-connect-change",load);};
 },[]);
 async function save(e){
   e.preventDefault();
   const data=new FormData(e.currentTarget);
   setSaving(true);
   try{
     await call({action:"preferences",discovery:data.has("discovery"),auto_reveal:data.has("auto_reveal"),auto_draft:data.has("auto_draft")});
     setNotice("Preferences saved for future applications.");
   }catch{setNotice("Couldn’t save preferences. Please retry.");}
   finally{setSaving(false);}
 }
 return <section className="oc-panel">
   <h2>Recruiter outreach</h2>
   {result&&<>
    <div className="oc-stats">{Object.entries({discovered:"Recruiters found",revealed:"Emails revealed",contacted:"Recruiters contacted",responses:"Responses",interviews:"Interviews after outreach",responseRate:"Response rate"}).map(([key,label])=>
      <div key={key}><b>{result[key]}{key==="responseRate"?"%":""}</b><small>{label}</small></div>)}</div>
    {result.external&&<small>This month · {result.credits} estimated credits · {result.unresolved} reserved pending reconciliation</small>}
    {result.reminders?.length>0&&<details open>
      <summary>Upcoming follow-ups</summary>
      {result.reminders.map(r=><p key={JSON.stringify([r.application_id,r.contact_id])}>
        <Link to={"/networking?application="+encodeURIComponent(r.application_id)}>{r.remind_on} · {r.name} · {r.company} · {r.role}</Link>
      </p>)}
    </details>}
    <details><summary>Automatic discovery and credit preferences</summary>
      <form onSubmit={save}>
        <label><input type="checkbox" name="discovery" defaultChecked={result.settings.discovery}/>Find recruiters after confirmed submissions {result.external?"using contacts and "+result.source+(result.source==="FullEnrich"?" (~0.25 credit per search)":""):"in my contacts"}</label>
        {result.external&&<label><input type="checkbox" name="auto_reveal" defaultChecked={result.settings.auto_reveal}/>Reveal the top match’s work email when available (up to one credit)</label>}
        {result.ai&&<label><input type="checkbox" name="auto_draft" defaultChecked={result.settings.auto_draft}/>Use one AI generation for an email and LinkedIn note to the top match. Share professional profile details and the posting with OpenAI.</label>}
        <button disabled={saving}>Save preferences</button>
      </form>
    </details>
   </>}
   <p role="status">{notice}</p>
 </section>;
}
