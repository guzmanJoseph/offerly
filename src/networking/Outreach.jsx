import {useEffect,useState} from "react";
import {supabase} from "../lib/supabaseClient";
import {followUpDate} from "../lib/connect";

export default function Outreach({job,contact}) {
  const [records,setRecords]=useState(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [date,setDate]=useState(()=>followUpDate());
  const application_id=String(job.id),contact_id=String(contact.id);
  useEffect(()=>{
    let active=true;
    supabase.from("offerly_outreach").select("*").eq("contact_id",contact_id).then(({data,error})=>{
      if (!active) return;
      if (error) {setError("Outreach history unavailable.");return;}
      setRecords(data);
      const current=data.find(r=>r.application_id===application_id);
      if (current?.remind_on) setDate(current.remind_on);
    });
    return ()=>{active=false;};
  },[application_id,contact_id]);
  const current=records?.find(r=>r.application_id===application_id);
  const duplicate=records?.some(r=>r.application_id!==application_id && r.contacted_at);
  const stopped=current?.stopped || current?.replied_at || ["Rejected","Withdrawn"].includes(job.status);
  async function save(fields) {
    setBusy(true);setError("");
    try {
      const {data,error}=await supabase.from("offerly_outreach")
        .upsert({application_id,contact_id,...fields},{onConflict:"user_id,application_id,contact_id"})
        .select("*").single();
      if (error) throw error;
      setRecords(previous=>[...previous.filter(r=>r.application_id!==application_id),data]);
    } catch {setError("Could not save. Refresh and try again.");}
    finally {setBusy(false);}
  }
  return <fieldset disabled={busy || !records}>
    <legend>Outreach for this role</legend>
    {error && <p role="alert">{error}</p>}
    {duplicate && <p>You already contacted this person about another role.</p>}
    {records && <div className="choices">
      {!current && <button className="tool" onClick={()=>save({})}>Link contact</button>}
      {!stopped && <>
        <label>Follow up <input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
        {!current?.contacted_at && <button className="tool" onClick={()=>{
          if(window.confirm("Have you already sent this person a message about this role?")) save({contacted_at:new Date().toISOString(),remind_on:date||null});
        }}>Mark contacted</button>}
        <button className="tool" onClick={()=>save({remind_on:date||null})}>Save reminder</button>
        <button className="tool" onClick={()=>save({stopped:true,remind_on:null})}>Stop reminders</button>
      </>}
      {current?.contacted_at && <span>Contacted {new Date(current.contacted_at).toLocaleDateString()}</span>}
      {current?.replied_at ? <span>Reply recorded</span> : current?.contacted_at &&
        <button className="tool" onClick={()=>save({replied_at:new Date().toISOString(),remind_on:null})}>Record reply</button>}
      {current?.interviewed_at ? <span>Interview recorded</span> : current &&
        <button className="tool" onClick={()=>save({interviewed_at:new Date().toISOString()})}>Record interview</button>}
      {current?.remind_on && <span>Reminder saved for {current.remind_on}</span>}
    </div>}
  </fieldset>;
}
