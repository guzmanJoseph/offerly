import {createPortal} from "react-dom";
import {useEffect, useRef, useState} from "react";
import {supabase} from "../lib/supabaseClient";
import {gmailFilter} from "../lib/inboxMatch";
import {useVisiblePoll} from "../lib/useVisiblePoll";
import {forwardingAddress} from "../../workers/inbox/address.js";
import {isConfirmation} from "../../supabase/functions/_shared/inbox.js";
import "../styles/inboxSetup.css";

const domain=import.meta.env.VITE_INBOX_DOMAIN || "inbox.offerlyjob.com";
const settings="https://mail.google.com/mail/u/0/#settings/fwdandpop";
const titles=["Get job updates in Offerly","Add your address in Gmail","Verify your address","Choose which emails to forward","Forward your first email"];

export default function InboxSetup({userId,completed=false,onChange}) {
  const [open,setOpen]=useState(!completed);
  const [finished,setFinished]=useState(completed);
  if(!open) return onChange || !finished ? <button className="setup-resume" onClick={()=>setOpen(true)}>
    {finished?"Set up forwarding again":"Finish email setup"}
  </button> : null;
  return createPortal(<Guide userId={userId} onChange={onChange} close={done=>{
    if(done) setFinished(true);
    setOpen(false);
  }}/>,document.body);
}

function Guide({userId,onChange,close}){
  const dialog=useRef(null);
  const progress="offerly.forwarding.step."+userId;
  const [step,setStep]=useState(0);
  const [address,setAddress]=useState("");
  const [busy,setBusy]=useState(true);
  const [notice,setNotice]=useState("");
  const [code,setCode]=useState("");
  const [sender,setSender]=useState("");
  const [received,setReceived]=useState(false);
  const filter=gmailFilter(sender);

  useEffect(()=>{
    const node=dialog.current;
    node.showModal();
    return ()=>node.close();
  },[]);
  function go(next){
    setStep(next);
    setNotice("");
    try {window.sessionStorage.setItem(progress,String(next));} catch { /* storage blocked */ }
    dialog.current?.focus();
  }
  useEffect(()=>{
    let active=true;
    async function load(){
      const {data,error}=await supabase.from("inbox_aliases").select("token").eq("user_id",userId).maybeSingle();
      if(!active) return;
      setBusy(false);
      if(error){setNotice("Couldn’t load your address. Try again.");return;}
      if(data?.token){
        setAddress(forwardingAddress(data.token,domain));
        let saved;
        try {saved=Number(window.sessionStorage.getItem(progress));} catch { /* storage blocked */ }
        setStep([1,2,3,4].includes(saved)?saved:0);
      }
    }
    void load();
    return ()=>{active=false;};
  },[userId,progress]);

  useVisiblePoll(async()=>{
    const {data,error}=await supabase.from("inbox_messages").select("subject,preview,received_at")
      .eq("user_id",userId).order("received_at",{ascending:false}).limit(30);
    if(error) {setNotice("Couldn’t check for mail. Retrying automatically.");return;}
    const confirmation=data.find(m=>isConfirmation(m) && /^Confirmation code \d{5,12}$/.test(m.preview)
      && Date.now()-Date.parse(m.received_at)<1800000);
    setCode(confirmation?.preview.split(" ").pop() || "");
    setReceived(data.some(m=>!isConfirmation(m)));
  },step===1 || step===2 || step===4 ? 5000 : 0);

  async function getAddress(){
    if(address) return address;
    const result=await supabase.from("inbox_aliases").insert({user_id:userId});
    if(result.error && result.error.code!=="23505") throw result.error;
    const {data,error}=await supabase.from("inbox_aliases").select("token").eq("user_id",userId).maybeSingle();
    if(error || !data?.token) throw Error();
    return forwardingAddress(data.token,domain);
  }
  async function copyWhenReady(destination){
    const clipboard=window.navigator.clipboard;
    try{
      // Start the clipboard operation inside the click, before Gmail takes focus.
      if(window.ClipboardItem && clipboard?.write){
        const text=destination.then(value=>new Blob([value],{type:"text/plain"}));
        text.catch(()=>{}); // permission may be denied before the address resolves
        await clipboard.write([new window.ClipboardItem({"text/plain":text})]);
      }else{
        await clipboard.writeText(await destination);
      }
      return true;
    }catch{return false;}
  }
  async function start(gmail){
    setBusy(true);
    const destination=getAddress();
    const copied=copyWhenReady(destination);
    const tab=gmail ? window.open("about:blank","_blank") : null;
    if(tab) tab.opener=null;
    try{
      setAddress(await destination);
      if(!address) onChange?.();
      go(gmail?1:4);
      if(!await copied){
        tab?.close();
        setNotice("Copy the address above, then open your email settings.");
        return;
      }
      setNotice("Address copied.");
      if(tab && !tab.closed) tab.location.replace(settings);
    }catch{tab?.close();setNotice("Couldn’t prepare your address. Please try again.");}
    finally{setBusy(false);}
  }
  async function finish(){
    setBusy(true);
    try{
      const {error}=await supabase.auth.updateUser({data:{forwardingGuideComplete:true}});
      if(error) throw error;
      try {window.sessionStorage.removeItem(progress);} catch { /* storage blocked */ }
      onChange?.();
      close(true);
    }catch{setNotice("Couldn’t save your progress. Please try again.");setBusy(false);}
  }
  async function copy(value){
    try{await window.navigator.clipboard.writeText(value);setNotice("Copied.");}
    catch{setNotice("Select the text and copy it manually.");}
  }
  const screen=step===1 && code ? 2 : step;
  return <dialog className="inbox-guide" ref={dialog} aria-labelledby="guide-title" onCancel={e=>{e.preventDefault();if(!busy)close(false);}}>
    <div className="guide-top">
      <strong>{screen===0?"Offerly Inbox":screen===4?"Other email apps":"Gmail · Step "+screen+" of 3"}</strong>
      <button type="button" className="guide-link" disabled={busy} aria-label="Close and resume setup later" onClick={()=>close(false)}>×</button>
    </div>
    {screen>0 && screen<4 && <progress max="3" value={screen}/>}
    <h2 id="guide-title">{titles[screen]}</h2>
    {screen===0 && <>
      <p>Forward job emails to a private address. Offerly updates the status automatically when one application clearly matches.</p>
      <p>Only messages you forward reach Offerly. We keep the subject and a short preview until the update is applied or you remove it.</p>
      <button disabled={busy} onClick={()=>start(true)}>{busy?"Preparing…":"Set up with Gmail ↗"}</button>
      <small>Copies your private address and opens Gmail settings. Choose Add a forwarding address, paste it and return here.</small>
      <button disabled={busy} className="guide-link" onClick={()=>start(false)}>I use another email app</button>
    </>}
    {(screen===1 || screen===4) && <>
      <label>Your private address<input readOnly value={address} onFocus={e=>e.target.select()}/></label>
      <button onClick={()=>copy(address)}>Copy address</button>
    </>}
    {screen===1 && <>
      <p>Open <a href={settings} target="_blank" rel="noreferrer">Gmail settings ↗</a> in your account. Click <b>Add a forwarding address</b>, paste the address and confirm.</p>
      <p className="guide-note">Keep <b>Disable forwarding</b> selected. You’ll choose specific emails in step 3.</p>
      <button onClick={()=>go(2)}>I requested a code</button>
      <button className="guide-link" onClick={()=>go(4)}>I use another email app</button>
    </>}
    {screen===2 && <>
      {code ? <><p>Only use a code you requested for this address.</p><button onClick={()=>copy(code)}>Copy code · {code}</button></> :
        <p role="status">Waiting for Gmail’s code… Check the address or request another code in Gmail if it hasn’t arrived.</p>}
      <p>Enter the code in <a href={settings} target="_blank" rel="noreferrer">Gmail settings ↗</a> and click <b>Verify</b>. Leave forwarding for all mail off.</p>
      <button onClick={()=>go(3)}>I verified my address</button>
    </>}
    {screen===3 && <>
      <label>Recruiter or hiring platform email<input type="email" value={sender} placeholder="recruiter@example.com" onChange={e=>setSender(e.target.value)}/></label>
      <p>Use a sender you trust. Review the matching emails before saving the filter.</p>
      {sender && !filter && <p>Enter a full email address.</p>}
      {filter && <>
        <a href={"https://mail.google.com/mail/u/0/#search/"+encodeURIComponent(filter)} target="_blank" rel="noreferrer">Preview matches in Gmail ↗</a>
        <p>Open search options → <b>Create filter → Forward it to</b>. Choose your Offerly address and save. Only new matches will arrive.</p>
        <button disabled={busy} onClick={finish}>I saved my filter</button>
      </>}
      <button className="guide-link" onClick={()=>go(4)}>Forward one email instead</button>
    </>}
    {screen===4 && <>
      <p>Open a job email, choose <b>Forward</b>, paste your private address in the To field and send.</p>
      <p role="status">{received?"Email received. Review it in Inbox.":"Waiting for a forwarded email…"}</p>
      <button disabled={busy||!received} onClick={finish}>Finish setup</button>
    </>}
    {screen>0 && <button className="guide-link" onClick={()=>{if(screen===2)setCode("");go(screen===4 || screen===2?0:screen-1);}}>Back</button>}
    <div role="status">{notice}</div>
  </dialog>;
}
