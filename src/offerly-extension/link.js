// Public identifiers only. Configure the registered public OAuth client before packaging.
globalThis.offerlyLink=(()=>{
  const clientId="";
  const extensionId="fphkldkkmkhefaknadkfekeappojnoji";
  const redirect="https://"+extensionId+".chromiumapp.org/offerly";
  const encode=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
  const random=()=>encode(crypto.getRandomValues(new Uint8Array(32)));
  function callback(url,state,started){
    const result=new URL(url);
    if(result.origin+result.pathname!==redirect || result.hash || result.username || result.password ||
      result.searchParams.getAll("state").length!==1 || result.searchParams.get("state")!==state ||
      Date.now()-started>300000 || result.searchParams.has("error") ||
      result.searchParams.getAll("code").length!==1 || !result.searchParams.get("code")) throw new Error("Connection declined or expired.");
    return result.searchParams.get("code");
  }
  async function exchange(base,key,body){
    if(!clientId || chrome.runtime.id!==extensionId)throw new Error("Connection unavailable.");
    const response=await fetch(base+"/auth/v1/oauth/token",{
      method:"POST",headers:{apikey:key},body:new URLSearchParams({...body,client_id:clientId}),
      redirect:"error",signal:AbortSignal.timeout(12000)
    });
    if(!response.ok) throw new Error("Session expired. Connect again.");
    const token=await response.json();
    if(!token.access_token || !token.refresh_token || !Number.isFinite(token.expires_in))throw new Error("Invalid response.");
    const identity=await fetch(base+"/auth/v1/user",{
      headers:{apikey:key,Authorization:"Bearer "+token.access_token},redirect:"error",signal:AbortSignal.timeout(10000)
    });
    if(!identity.ok) throw new Error("Could not verify the account.");
    const {id,email}=await identity.json();
    if(!id || !email)throw new Error("Missing account.");
    return {access_token:token.access_token,refresh_token:token.refresh_token,expires_at:Math.floor(Date.now()/1000)+token.expires_in,user:{id,email},oauthClient:clientId};
  }
  async function connect(base,key){
    if(!clientId || chrome.runtime.id!==extensionId || chrome.identity.getRedirectURL("offerly")!==redirect) throw new Error("Unavailable.");
    const verifier=random(),state=random(),started=Date.now();
    const challenge=encode(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier))));
    const params=new URLSearchParams({client_id:clientId,redirect_uri:redirect,response_type:"code",
      scope:"openid email profile",code_challenge:challenge,code_challenge_method:"S256",state});
    const url=await chrome.identity.launchWebAuthFlow({url:base+"/auth/v1/oauth/authorize?"+params,interactive:true});
    return exchange(base,key,{grant_type:"authorization_code",redirect_uri:redirect,code_verifier:verifier,code:callback(url,state,started)});
  }
  return {clientId,extensionId,connect,callback,exchange};
})();
