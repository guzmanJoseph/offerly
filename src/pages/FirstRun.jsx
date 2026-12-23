import {useEffect,useState} from "react";
import {needsSetupCheck} from "../lib/onboarding";
import {loadAutofillProfile} from "../lib/autofillStorage";
import Setup from "./Setup";
import {Navigate} from "react-router-dom";

export default function FirstRun({user,children,manual=false}) {
  const [record,setRecord]=useState(null);
  const key="offerly.setup.dismissed."+user.id;
  const [state,setState]=useState(()=>manual || !sessionStorage.getItem(key) ? "checking" : "done");
  function finish() {
    sessionStorage.setItem(key,"1");
    setState("done");
  }
  useEffect(()=>{
    if(state!=="checking") return;
    let active=true;
    loadAutofillProfile().then(record=>{
      if (!active) return;
      setRecord(record);
      const resume=record?.profile_data?.setupDraft;
      setState(manual || resume || (!record && needsSetupCheck(user)) ? "setup" : "done");
    }).catch(()=>{if(active) setState("failed");});
    return ()=>{active=false;};
  },[state,user,manual]);

  if(state==="done") return manual ? <Navigate to="/dashboard" replace/> : children;
  if(state==="checking") return <p role="status">Checking your profile…</p>;
  if(state==="failed") return <div className="op-page">
    <p role="alert">We couldn’t check your profile. Your saved information is unchanged.</p>
    <button className="op-button" onClick={()=>setState("checking")}>Retry</button>
    <button className="op-button" onClick={()=>setState("done")}>Continue to dashboard</button>
  </div>;
  return <Setup record={record} user={user} onFinish={finish}/>;
}
