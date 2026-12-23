import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { refreshGoogleAccessToken } from "../scan-gmail/google-auth.ts";
import { fetchGmailMessage } from "../scan-gmail/gmail.ts";
import { currentMessage, normalize } from "../scan-gmail/filter.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info", "Access-Control-Allow-Methods": "POST,OPTIONS" };
const json = (body: unknown, status=200) => new Response(JSON.stringify(body), {status,headers:{...cors,"Content-Type":"application/json"}});
function errorMessage(e: unknown) { return e instanceof Error ? e.message : String(e); }
function classify(email: {subject:string;body:string}) {
  const text = email.subject+" "+currentMessage(email.body);
  // Only stage explicit confirmations with both fields for user review.
  const match = text.match(/(?:received your application|thank you for applying) for (?:the )?([^.!?\n]{2,120}?) at ([^.!?\n]{2,100})(?:[.!?\n]|$)/i);
  return match ? {company:match[2],role:match[1]} : null;
}
async function listPage(token:string,query:string,pageToken:string|null) {
  const p=new URLSearchParams({q:query,maxResults:"8"});
  if(pageToken)p.set("pageToken",pageToken);
  const resp=await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages?"+p,{
    headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(15000)});
  if(!resp.ok) throw new Error(`Gmail listing failed (${resp.status})`);
  return await resp.json();
}
Deno.serve(async req=>{
  if(req.method==="OPTIONS") return new Response(null,{status:204,headers:cors});
  if(req.method!=="POST") return json({error:"Method not allowed"},405);
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!key)return json({error:"Service not configured"},500);
  const admin=createClient(url,key);
  const jwt=req.headers.get("Authorization")?.replace(/^Bearer\s+/i,"")||"";
  const {data:auth,error:authError}=await admin.auth.getUser(jwt);
  if(authError||!auth.user)return json({error:"Unauthorized"},401);
  const uid=auth.user.id;
  try {
    const input=await req.json();
    const action=String(input.action||"");
    if(!["start","continue","approve","dismiss"].includes(action))return json({error:"Unknown action"},400);
    if(action==="start"||action==="continue") {
      if(Deno.env.get("ENABLE_GMAIL_SYNC")!=="true") return json({error:"Gmail sync is disabled"},503);
      const {data:connection,error:connErr}=await admin.from("gmail_connections")
        .select("email,refresh_token").eq("user_id",uid).eq("is_connected",true).maybeSingle();
      if(connErr||!connection?.refresh_token)return json({error:"Connect Gmail before importing"},400);
      let scan:any;
      if(action==="start"){
        const months=Number(input.months||6);
        if(![1,3,6,12].includes(months))return json({error:"Invalid lookback"},400);
        const {data,error}=await admin.from("gmail_history_imports").insert({
          user_id:uid,account_email:connection.email,lookback_months:months
        }).select("*").single();
        if(error)throw error; scan=data;
      }else{
        const {data,error}=await admin.from("gmail_history_imports").select("*")
          .eq("user_id",uid).eq("id",input.importId).single();
        if(error||!data)return json({error:"Import not found"},404);
        if(data.account_email!==connection.email)return json({error:"Gmail account changed"},400);
        scan=data;
      }
      if(scan.completed)return json({success:true,importId:scan.id,completed:true,checked:scan.checked_count,found:0});
      const token=await refreshGoogleAccessToken(connection.refresh_token);
      // Fixed window anchored to import creation, not last_synced_at.
      const since=new Date(scan.created_at);since.setUTCMonth(since.getUTCMonth()-scan.lookback_months);
      const q=`after:${Math.floor(since.getTime()/1000)} before:${Math.floor(Date.parse(scan.created_at)/1000)+60} -in:trash -in:spam -in:sent -in:drafts {application applied interview assessment offer candidate}`;
      const page=await listPage(token,q,scan.next_page_token);
      let found=0;
      for(const msg of page.messages||[]){
        const {data:existing}=await admin.from("gmail_history_candidates").select("id")
          .eq("import_id",scan.id).eq("message_id",msg.id).maybeSingle();
        if(existing)continue;
        const email=await fetchGmailMessage(token,msg.id);
        const result=classify(email);
        if(!result||!result.company.trim()||!result.role.trim())continue;
        const {error}=await admin.from("gmail_history_candidates").upsert({
          import_id:scan.id,user_id:uid,message_id:msg.id,
          company:result.company.trim().slice(0,200),role:result.role.trim().slice(0,250),
          proposed_status:"Applied",
          applied_date:email.receivedAt.slice(0,10),
          subject:email.subject.slice(0,250),confidence:0,decision:"pending"
        },{onConflict:"import_id,message_id",ignoreDuplicates:true});
        if(error)throw error;found++;
      }
      const done=!page.nextPageToken;
      const {error:updateErr}=await admin.from("gmail_history_imports").update({
        checked_count:scan.checked_count+(page.messages||[]).length,
        next_page_token:page.nextPageToken||null,completed:done,updated_at:new Date().toISOString()
      }).eq("user_id",uid).eq("id",scan.id);
      if(updateErr)throw updateErr;
      return json({success:true,importId:scan.id,completed:done,checked:scan.checked_count+(page.messages||[]).length,found});
    }
    const candidateId=String(input.candidateId||"");
    const {data:candidate,error:cError}=await admin.from("gmail_history_candidates")
      .select("*").eq("id",candidateId).eq("user_id",uid).single();
    if(cError||!candidate)return json({error:"Candidate not found"},404);
    if(candidate.decision!=="pending")return json({error:"Already reviewed"},409);
    if(action==="dismiss"){
      const {error}=await admin.from("gmail_history_candidates").update({decision:"dismissed"})
        .eq("id",candidateId).eq("user_id",uid).eq("decision","pending");
      if(error)throw error;return json({success:true});
    }
    const {data:apps,error:aError}=await admin.from("applications").select("id,company,role,status")
      .eq("user_id",uid);
    if(aError)throw aError;
    const matching=(apps||[]).filter((a:any)=>normalize(a.company)===normalize(candidate.company)&&normalize(a.role)===normalize(candidate.role));
    if(matching.length){
      await admin.from("gmail_history_candidates").update({decision:"duplicate"})
        .eq("id",candidateId).eq("user_id",uid);
      return json({success:false,duplicate:true,error:"A matching company and role already exist. Review it on your dashboard."},409);
    }
    // Same standard application fields as Offerly's existing extension.
    const {error:insertError}=await admin.from("applications").insert({
      user_id:uid,company:candidate.company,role:candidate.role,
      status:candidate.proposed_status,job_url:null,location:"",
      date_applied:candidate.applied_date||null,priority:"Medium",notes:""
    });
    if(insertError)throw insertError;
    const {error:markError}=await admin.from("gmail_history_candidates").update({decision:"imported"})
      .eq("id",candidateId).eq("user_id",uid);
    if(markError)throw markError;
    return json({success:true});
  }catch(e){console.error("GMAIL_HISTORY_IMPORT_ERROR",errorMessage(e));return json({error:errorMessage(e)},500);}
});
