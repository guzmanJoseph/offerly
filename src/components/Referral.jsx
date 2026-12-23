import {useState} from "react";
import {supabase} from "../lib/supabaseClient";

export default function Referral() {
  const [link,setLink]=useState("");
  const [error,setError]=useState(false);
  async function createLink() {
    const {data,error}=await supabase.rpc("offerly_invitation");
    if (error || !data) {setError(true);return;}
    setError(false);
    setLink(window.location.origin+"/auth?invite="+encodeURIComponent(data));
  }
  return <section className="settings-card">
    <h2>Invite a job seeker</h2>
    <p>Earn one week of Pro when a new email signup verifies their address and saves an Applied application. Up to four weeks.</p>
    <button type="button" onClick={createLink}>Get invitation link</button>
    {link && <input aria-label="Invitation link" readOnly value={link} onFocus={e=>e.target.select()}/>}
    {error && <p role="alert">Check your email verification or try again later.</p>}
  </section>;
}
