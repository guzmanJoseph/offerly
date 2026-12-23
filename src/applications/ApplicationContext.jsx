import {ConnectPanel} from "../networking/Connect";
import {useState,useEffect} from "react";
import {Link} from "react-router-dom";
import {supabase} from "../lib/supabaseClient";
import {recruiterMatches,searches} from "../lib/connect";
import {sourceOf} from "../dashboard/cohort";

export default function ApplicationContext({job}) {
  const [matches,setMatches]=useState(null);
  const [history,setHistory]=useState([]);
  const [error,setError]=useState(false);
  useEffect(()=>{
    let active=true;
    async function load() {
      const {data:{user}}=await supabase.auth.getUser();
      if (!user) throw new Error();
      const {data,error}=await supabase.from("contacts").select("*").eq("user_id",user.id);
      if (error) throw error;
      if (active) setMatches(recruiterMatches(data,job));
      if (import.meta.env.VITE_STAGE_HISTORY==="true") {
        const result=await supabase.from("offerly_stage_events").select("sequence,stage,recorded_at")
          .eq("user_id",user.id).eq("application_id",String(job.id)).order("sequence");
        if (active && result.data) setHistory(result.data);
      }
    }
    load().catch(()=>{if(active)setError(true);});
    return ()=>{active=false;};
  },[job]);
  const search=searches(job)[0];
  return <section className="application-context">
    <ConnectPanel job={job}/>
    <details>
      <summary>Timeline · Source {sourceOf(job)}</summary>
      {!history.length && <p>No recorded transitions available.</p>}
      {history.map(event=><p key={event.sequence}>{new Date(event.recorded_at).toLocaleDateString()} · {event.stage}</p>)}
      {job.notes && <p>{job.notes}</p>}
    </details>
    {error ? <p>Contacts unavailable.</p> : !matches ? <p>Checking your contacts…</p> : <>
      <strong>{matches.some(m=>m.recruiter)?"Possible recruiters · Assignment unknown":"No recruiter confirmed"}</strong>
      {matches.map(({contact,reasons})=><p key={contact.id}>{contact.name} · {reasons.join(" · ")}</p>)}
    </>}
    {search && <a target="_blank" rel="noreferrer" href={search.href}>Search people</a>}
    <Link to={"/networking?application="+encodeURIComponent(job.id)}>Add contact, draft or set reminder</Link>
  </section>;
}
