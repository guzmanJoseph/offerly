import {useState,useEffect} from "react";
import {supabase} from "../lib/supabaseClient";

const clientId=import.meta.env.VITE_EXTENSION_CLIENT_ID;
const callback="https://fphkldkkmkhefaknadkfekeappojnoji.chromiumapp.org/offerly";
function approvedUrl(value){
  const url=new URL(value);
  if(url.origin+url.pathname!==callback || url.username || url.password || url.hash) throw new Error();
  return url.href;
}

export default function ExtensionConsent({user}){
  const request=new URLSearchParams(location.search).get("authorization_id");
  const [details,setDetails]=useState(null);
  const [error,setError]=useState(false);
  const [busy,setBusy]=useState(false);
  const enabled=!!clientId && !!request && location.origin==="https://offerlyjob.com" && window.top===window.self;
  useEffect(()=>{
    if(!enabled || !user)return;
    let active=true;
    supabase.auth.oauth.getAuthorizationDetails(request).then(({data,error})=>{
      if(error || !data) throw new Error();
      if(data.redirect_url) approvedUrl(data.redirect_url);
      else if(data.client?.id!==clientId || data.redirect_uri!==callback || data.user?.id!==user.id ||
        data.scope.split(" ").some(s=>!["openid","email","profile"].includes(s))) throw new Error();
      if(active)setDetails(data);
    }).catch(()=>{if(active)setError(true);});
    return ()=>{active=false;};
  },[user,request,enabled]);
  async function decide(approve){
    setBusy(true);
    try {
      const {data:{user:current}}=await supabase.auth.getUser();
      if(current?.id!==user.id)throw new Error();
      if(details.redirect_url){
        if(!approve){window.close();setError(true);return;}
        location.replace(approvedUrl(details.redirect_url));return;
      }
      const method=approve?"approveAuthorization":"denyAuthorization";
      const {data,error}=await supabase.auth.oauth[method](request,{skipBrowserRedirect:true});
      if(error)throw error;
      location.replace(approvedUrl(data.redirect_url));
    } catch {setError(true);}
  }
  return <main className="app-shell"><section className="setup">
    <h1>Connect to Offerly</h1>
    {!enabled||error?<p role="alert">This connection is unavailable. Close this window and retry from the extension.</p>:
      !user?<p>Sign in to Offerly in your main browser window, then retry from the extension.</p>:
      !details?<p role="status">Checking connection…</p>:<>
        <p>Connect the Offerly Chrome extension as <strong>{user.email}</strong>? It can access your account, including your profile, résumés, applications and contacts.</p>
        <button disabled={busy} onClick={()=>decide(false)}>Cancel</button>
        <button disabled={busy} className="setup-primary" onClick={()=>decide(true)}>Connect this account</button>
      </>}
  </section></main>;
}
