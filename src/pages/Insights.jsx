import {useState,useEffect} from "react";
import {Link} from "react-router-dom";
import {supabase} from "../lib/supabaseClient";
import {cohort,responseGroups} from "../dashboard/cohort";

async function readAll(table,fields,userId,keys) {
  const rows=[];
  for(let start=0;;start+=500) {
    let query=supabase.from(table).select(fields).eq("user_id",userId);
    for(const key of keys) query=query.order(key);
    const {data,error}=await query.range(start,start+499);
    if(error) throw error;
    rows.push(...data);
    if(data.length<500) return rows;
  }
}

export default function Insights({calendar=false}) {
  const [data,setData]=useState(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    async function load(){
      const {data:{user}}=await supabase.auth.getUser();
      if (!user) throw new Error();
      const [jobs,activity]=await Promise.all([
        readAll("applications","id,company,role,status",user.id,["id"]),
        readAll("offerly_outreach","application_id,contact_id,contacted_at,replied_at,remind_on",user.id,["application_id","contact_id"])
      ]);
      if(active)setData({jobs,activity});
    }
    load().catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[]);
  if (failed) return <p role="alert">Outreach history unavailable.</p>;
  if (!data) return <p>Loading outreach…</p>;
  const {jobs,activity}=data;
  if (calendar) {
    const reminders=activity.filter(a=>a.remind_on).sort((a,b)=>a.remind_on.localeCompare(b.remind_on));
    return <section className="panel"><h2>Networking reminders</h2>
      {!reminders.length && <p>No reminders scheduled.</p>}
      {reminders.map(a=>{
        const job=jobs.find(j=>String(j.id)===a.application_id);
        return job && <p key={a.application_id+"/"+a.contact_id}>
          <Link className="tool" to={"/networking?application="+encodeURIComponent(job.id)}>{a.remind_on} · {job.company} · {job.role} · Edit reminder</Link>
        </p>;
      })}
    </section>;
  }
  const groups=responseGroups(cohort(jobs).rows,activity);
  return <section className="panel">
    <h1>Insights</h1>
    <h2>Recorded responses</h2>
    {groups.map(g=><p key={String(g.outreach)}>{g.outreach?"With confirmed outreach":"Without confirmed outreach"} · {g.responses} of {g.total} ({g.percent===null?"No sample":g.percent+"%"})</p>)}
    <p>Each submitted application counts once. A recorded reply or a current assessment, interview, offer or rejection counts as a response. These groups may differ for many reasons. The comparison cannot show whether outreach caused a response.</p>
  </section>;
}
