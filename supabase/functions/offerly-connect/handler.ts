import {fullenrich} from "./fullenrich.js";
import type {createClient as factory} from "npm:@supabase/supabase-js@2.110.0";
import {professionalBackground,requestModel} from "../_shared/model.ts";
import {currentNotice,employerDomain,apollo,context,generate,kinds,localContacts,rank,suppressed} from "./core.js";

export function makeHandler(createClient:typeof factory,env:(key:string)=>string,provider=apollo,model=requestModel,createFull=fullenrich){
const blocked=(e:unknown)=>e instanceof Error&&[402,403,429].includes(Number(Reflect.get(e,"status")));
const cap=(key:string)=>/^\d{1,8}$/.test(env(key))?Number(env(key)):0;
const full=env("CONNECT_FULLENRICH_ENABLED")==="true";
const source=full?"FullEnrich":"Apollo";
const apiKey=env(full?"FULLENRICH_API_KEY":"APOLLO_API_KEY");
const external=(full||env("CONNECT_APOLLO_ENABLED")==="true")&&env("CONNECT_COMMERCIAL_RIGHTS")==="confirmed"&&
  !!apiKey&&cap("CONNECT_GLOBAL_CREDITS")>0&&cap("CONNECT_USER_CREDITS")>0&&cap("CONNECT_SEARCH_LIMIT")>0;
const ai=env("ENABLE_NETWORK_DRAFTS")==="true"&&!!env("OPENAI_API_KEY")&&cap("CONNECT_DRAFT_LIMIT")>0;
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info",
 "Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers});
class Issue extends Error {}
function checked<T>(result:{data:T,error:unknown}): NonNullable<T>{
 if(result.error)throw new Issue("Connect storage unavailable. Refresh and retry.");
 return result.data as NonNullable<T>;
}

return async (req:Request)=>{
 let worker=false;
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST"||env("ENABLE_OFFERLY_CONNECT")!=="true")return reply({error:"Connect disabled"},503);
 const db=createClient(env("SUPABASE_URL"),env("SUPABASE_SERVICE_ROLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const token=req.headers.get("authorization")||"";
  worker=env("CONNECT_WORKER_SECRET").length>=32&&token==="Bearer "+env("CONNECT_WORKER_SECRET");
  const auth=worker?null:await db.auth.getUser(token.replace(/^Bearer /,""));
  if(!worker&&(!token.startsWith("Bearer ")||!auth?.data.user))return reply({error:"Sign in again"},401);
  const raw=await req.text();
  if(raw.length>12000)return reply({},413);
  const body=worker?{}:JSON.parse(raw);
  if(!body||typeof body!=="object")return reply({},400);
  const action=worker?"run":body.action;
  let user_id=auth?.data.user?.id||"";
  let application_id=String(body.application||"");
  if(!worker&&action==="preferences"){
    const {discovery,auto_reveal,auto_draft}=body;
    if(![discovery,auto_reveal,auto_draft].every(x=>typeof x==="boolean")||auto_reveal&&!external||auto_draft&&!ai)
      throw new Issue("Preference unavailable.");
    checked(await db.from("connect_preferences").upsert({user_id,discovery,auto_reveal,auto_draft}));
    return reply({ok:true});
  }
  if(!worker&&action==="stats"){
    const prefs=checked(await db.from("connect_preferences").select("*").eq("user_id",user_id).maybeSingle());
    const defaults=checked(await db.from("autofill_profiles").select("profile_data").eq("user_id",user_id).maybeSingle())?.profile_data?.assistantPreferences;
    const settings=prefs||{discovery:Array.isArray(defaults)&&defaults.includes("Find relevant recruiters")};
    const totals=checked(await db.rpc("connect_stats",{owner_id:user_id}));
    return reply({...totals,settings,external,source,ai});
  }
  if(!worker&&action==="export"){
    const result:Record<string,unknown>={};
    for(const table of ["connect_preferences","connect_people","connect_history","offerly_outreach"]){
      const columns=table==="connect_people"?"application_id,contact_id,drafts,updated_at":table==="connect_history"?"event,application_id,occurred_at":"*";
      result[table]=checked(await db.from(table).select(columns).eq("user_id",user_id));
    }
    return reply(result);
  }
  if(!worker&&!/^[\w-]{1,100}$/.test(application_id))return reply({},400);
  if(worker){
    const [task]=checked(await db.rpc("connect_claim",{owner_id:null,job_id:null}));
    if(!task)return reply({idle:true});
    ({user_id,application_id}=task);
  }
  const scope={user_id,application_id};
  const app=checked(await db.from("applications").select("*").eq("id",application_id).eq("user_id",user_id).maybeSingle());
  if(!app||!["Applied","Assessment","Interview","Offer"].includes(app.status)){
    if(worker)checked(await db.from("connect_jobs").update({state:"stopped"}).match(scope));
    return reply({error:"No active submitted application"},404);
  }
  const [profileRow,savedPrefs]=await Promise.all([
    Promise.resolve(db.from("autofill_profiles").select("profile_data").eq("user_id",user_id).maybeSingle()).then(checked),
    Promise.resolve(db.from("connect_preferences").select("*").eq("user_id",user_id).maybeSingle()).then(checked)
  ]);
  const profile=profileRow?.profile_data||{};
  const prefs=savedPrefs||
    {discovery:Array.isArray(profile.assistantPreferences)&&profile.assistantPreferences.includes("Find relevant recruiters"),auto_reveal:false,auto_draft:false};
  const domains=JSON.parse(env("CONNECT_DOMAINS")||"{}");
  const job=context(app,profile,domains);
  const dynamic=full&&external&&env("CONNECT_DYNAMIC_DOMAINS")==="true";
  const mapped=Object.hasOwn(domains,job.company.toLowerCase().replace(/\s+/g," "));
  if(dynamic&&!mapped&&job.company){
    const previous=checked(await db.from("connect_jobs").select("context").match(scope).maybeSingle())?.context;
    const trusted=previous?.company===job.company?employerDomain(previous.domain,job.company,true):"";
    job.domain=trusted||employerDomain(app.connect_posting?.domain,job.company);
    if(!job.domain&&/^workday(?: limited|,? inc\.?)?$/i.test(job.company))job.domain="workday.com";
  }
  const searchable=!!job.domain||(dynamic&&!mapped&&job.company.length>=2);
  const vendor=provider(full?"":apiKey);
  const directory=createFull(full?apiKey:"");
  const prepare=(action==="prepare"||action==="run"&&body.guided===true)&&full&&external&&searchable;
  if(action==="prepare"&&!prepare)throw new Issue("FullEnrich unavailable for this employer.");
  const notices:string[]=[];
  async function reserve(operation:string,dedup:string){
    const id=checked(await db.rpc("connect_reserve",{owner_id:user_id,operation,dedup,
      search_cap:cap("CONNECT_SEARCH_LIMIT"),global_cap:cap("CONNECT_GLOBAL_CREDITS"),
      user_cap:cap("CONNECT_USER_CREDITS"),draft_cap:cap("CONNECT_DRAFT_LIMIT")}));
    if(!id)throw new Issue("Limit reached or request already reserved. No additional call made.");
    return id;
  }
  async function settle(id:string,actual:number|null,state="complete"){
    checked(await db.from("connect_meter").update({actual,state}).eq("user_id",user_id).eq("id",id));
  }
  const people=async()=>checked(await db.from("connect_people").select("*").match(scope).order("position"));
  // Load every suppression record before exposing any matched address.
  const contacts:Record<string,any>[]=[];
  for(let offset=0;;offset+=500){
    const page=checked(await db.from("contacts").select("*").eq("user_id",user_id).order("id").range(offset,offset+499));
    contacts.push(...page);
    if(page.length<500)break;
  }
  const local=new Map<string,Record<string,unknown>>(localContacts(contacts).map((p:Record<string,unknown>)=>[String(p.key),p]));
  const allowed=(p:any)=>(p.source!=="Networking"||local.get(p.key)?.company===p.company)&&!contacts.some(c=>suppressed(c)&&(String(c.id)===p.contactId||
    (p.email&&c.email?.toLowerCase()===p.email.toLowerCase())||(p.linkedin&&c.linkedin_url===p.linkedin)||
    (p.company===c.company&&p.name===c.name)));
  const eligible=(p:any)=>allowed(p)&&p.company.toLowerCase()===job.company.toLowerCase()&&
    (p.source==="Networking"||(p.source===source&&external&&job.domain&&job.domain===p.domain));
  const patch=async(key:string,fields:object)=>checked(await db.from("connect_people").update({...fields,updated_at:new Date().toISOString()})
    .match({...scope,person_key:key}).select().single());
  async function reveal(row:any){
    const p=row.person;
    if(!external||!job.domain||job.domain!==p.domain||!p.canReveal||p.source!==source||p.company!==job.company)throw new Issue("No eligible reveal.");
    const cached=!row.lookup_id&&env("CONNECT_CACHE_ENABLED")==="true"?checked(await db.from("connect_people").select("person,created_at").eq("user_id",user_id)
      .eq("person_key",p.key).eq("person->>company",job.company).eq("person->>canReveal","false")
      .gt("created_at",new Date(Date.now()-86400000).toISOString()).limit(1)):[];
    if(cached[0]?.person.email&&(cached[0].person.verifiedAt||cached[0].created_at)>new Date(Date.now()-86400000).toISOString()&&cached[0].person.source===source&&allowed(cached[0].person)&&cached[0].person.domain===job.domain){
      return patch(p.key,{person:{...cached[0].person,verifiedAt:cached[0].person.verifiedAt||cached[0].created_at,reasons:p.reasons,score:p.score}});
    }
    if(full){
      let lookup=row.lookup_id, meter=row.lookup_meter;
      if(!lookup){
        meter=await reserve("reveal",p.key);
        try{
          lookup=await directory.start(job,p);
          await patch(p.key,{lookup_id:lookup,lookup_meter:meter});
        }catch(e){
          await settle(meter,null,blocked(e)?"blocked":"unknown");
          throw new Issue("Lookup interrupted. Check FullEnrich before retrying.");
        }
      }
      const match=await directory.resume(job,p,lookup,action==="resume"?1:3).catch(()=>{throw new Issue("Lookup interrupted. Check the result again.");});
      if(match===undefined)throw new Issue("Lookup pending. Check the result without spending another credit.");
      const found=match?.email&&allowed(match);
      const person=found?{...match,verifiedAt:new Date().toISOString()}:{...p,canReveal:false,verification:"No confirmed work address"};
      const saved=await patch(p.key,{person,lookup_id:null,lookup_meter:null});
      await settle(meter,1,found?"delivered":"miss");
      return saved;
    }
    const id=await reserve("reveal",p.key);
    try{
      const result=await vendor.reveal(job,p);
      if(!result.person?.email||!allowed(result.person)){
        await settle(id,result.actual,"miss");
        await patch(p.key,{person:{...p,canReveal:false,verification:"No confirmed match"}});
        throw new Issue("No matching professional contact returned.");
      }
      const saved=await patch(p.key,{person:{...result.person,domain:job.domain}});
      await settle(id,result.actual,"delivered");
      return saved;
    }catch(e){
      if(e instanceof Issue)throw e;
      await settle(id,null,blocked(e)?"blocked":"unknown");
      throw new Issue("Enrichment unavailable. Reservation retained to avoid a duplicate charge.");
    }
  }
  async function draft(row:any,types:string[]){
    if(!ai)throw new Issue("AI is disabled. You can still write and save a draft.");
    const background=professionalBackground(profile);
    if(!background.technicalSkills&&!background.professionalSkills&&!background.experience&&!background.education&&!background.projects&&!background.skills&&!background.professionalSummary)
      throw new Issue("Add verified résumé details to your profile first.");
    const id=await reserve("draft",crypto.randomUUID());
    try{
      const result=await generate(model,job,row.person,{...background,writingStyle:String(profile.writingStyle||"").slice(0,100)},types);
      await settle(id,0);
      return result;
    }catch{
      await settle(id,0,"failed");
      throw new Issue("AI draft unavailable. Check your profile or edit manually.");
    }
  }
  if(!worker&&(prepare||["run","discover"].includes(action))){
    checked(await db.from("connect_jobs").upsert(scope,{onConflict:"user_id,application_id",ignoreDuplicates:true}));
    if(prepare||action==="discover")checked(await db.from("connect_jobs").update({state:"pending",attempts:0})
       .match(scope).in("state",["skipped","empty","stopped"]));
  }
  if(prepare||worker||action==="run"||action==="discover"){
    const claimed=worker||checked(await db.rpc("connect_claim",{owner_id:user_id,job_id:application_id})).length;
    if(claimed){
      const finish=async(state:string)=>checked(await db.from("connect_jobs").update({state,context:job,notice:notices.join(" "),lease_until:null}).match(scope));
      if(!prepare&&(!prefs.discovery||(full&&!savedPrefs))&&action!=="discover")await finish("skipped");
      else{
        let rows=await people();
        if(!rows.length){
          const pool=localContacts(contacts);
          let reuse=false;
          if(full&&external&&searchable&&env("CONNECT_CACHE_ENABLED")==="true"){
            const since=new Date(Date.now()-86400000).toISOString();
            const recent=checked(await db.from("connect_people").select("person,created_at")
              .eq("user_id",user_id).eq("person->>company",job.company).eq("person->>source",source)
              .gt("created_at",since).order("created_at",{ascending:false}).limit(20));
            for(const {person,created_at} of recent){
              const verifiedAt=person.verifiedAt||created_at;
              const cachedDomain=employerDomain(person.domain,job.company,true);
              if(!cachedDomain||(job.domain&&job.domain!==cachedDomain))continue;
              if(verifiedAt>since&&person.company===job.company&&person.email&&person.verification==="Deliverable"&&allowed(person)&&
                 (job.focus==="General"||rank([person],job)[0]?.reasons.includes(job.focus+" recruiting"))){
                job.domain=cachedDomain;
                pool.unshift({...person,verifiedAt});
                reuse=true;
                break;
              }
            }
            if(!reuse&&job.domain)reuse=rank(pool.filter(allowed),job).some((p:any)=>p.email?.toLowerCase().endsWith("@"+job.domain)&&
              (job.focus==="General"||p.reasons.includes(job.focus+" recruiting")));
          }
          if(reuse)notices.push("Using a saved recruiter. No new lookup.");
          else if(external&&searchable&&(!full||prepare||prefs.discovery)){
            try{
              const id=await reserve(full?"fullsearch":"search",application_id);
              try{
                const found=await (full?directory:vendor).search(job);
                if(full&&!job.domain&&found.length)job.domain=found[0].domain;
                pool.push(...found);
                await settle(id,full?0.25:0);
              }
              catch(e){await settle(id,full?null:0,blocked(e)?"blocked":"failed");notices.push(source+" search unavailable.");}
            }catch(e){notices.push(e instanceof Issue?e.message:"Search unavailable.");}
          }else notices.push(external?"Could not verify this employer.":"Using saved contacts only.");
          const top=rank(pool.filter(allowed),job,profile.education?.[0]?.school);
          if(top.length)checked(await db.from("connect_people").insert(top.map((person:any,i:number)=>({
            ...scope,person_key:person.key,person,position:i+1,contact_id:person.contactId||null
          }))));
          rows=await people();
        }
        let first=rows.find(r=>eligible(r.person));
        const candidate=first;
        const lookup=async()=>{
          if(first&&(prepare||prefs.auto_reveal)&&external&&first.person.canReveal){
            try{first=await reveal(first);}catch(e){notices.push(e instanceof Issue?e.message:"Reveal unavailable.");}
          }
        };
        const compose=async()=>{
          const first=candidate;
          if(first&&(prepare||prefs.auto_draft)&&ai&&!Object.keys(first.drafts).length&&allowed(first.person)){
            try{
              const drafts=await draft(first,["Introduction","LinkedIn"]);
              checked(await db.from("connect_people").update({drafts}).match({...scope,person_key:first.person_key}).eq("drafts","{}"));
            }catch(e){notices.push(e instanceof Issue?e.message:"Draft unavailable.");}
          }
        };
        await Promise.all([lookup(),compose()]);
        await finish(first?"ready":"empty");
      }
    }
    if(worker)return reply({processed:true});
  }else if(action!=="read"){
    const row=(await people()).find(r=>r.person_key===body.person);
    if(!row||!eligible(row.person))throw new Issue("Match unavailable.");
    if(action==="resume"){
      if(!full||!row.lookup_id||!row.lookup_meter)throw new Issue("Refresh to see the latest result.");
      try{await reveal(row);}catch(e){
        if(!(e instanceof Issue)||!e.message.startsWith("Lookup pending"))throw e;
        notices.push(e.message);
      }
    }
    else if(action==="reveal"){
      const found=await reveal(row);
      if(full&&body.introduction===true&&ai&&!Object.keys(row.drafts).length){
        try{
          const drafts=await draft(found,["Introduction"]);
          checked(await db.from("connect_people").update({drafts}).match({...scope,person_key:row.person_key}).eq("drafts","{}"));
        }catch(e){notices.push(e instanceof Issue?e.message:"Draft unavailable.");}
      }
    }
    else if(action==="saveContact")checked(await db.rpc("connect_save",{owner_id:user_id,job_id:application_id,person_id:row.person_key}));
    else if(["contacted","reply","interview","reminder"].includes(action)){
      if(action==="contacted"&&body.confirmed!==true)throw new Issue("Please confirm outreach.");
      if(action==="contacted"&&!row.contact_id){
        if(!row.person.email||row.person.masked||!body.date)throw new Issue("Confirm the recipient and follow-up date.");
        checked(await db.rpc("connect_save",{owner_id:user_id,job_id:application_id,person_id:row.person_key}));
      }
      checked(await db.rpc("connect_log",{owner_id:user_id,job_id:application_id,person_id:row.person_key,
        action_name:action,reminder:body.date||null}));
    }
    else if(action==="generate"&&kinds.includes(body.kind))return reply({draft:await draft(row,[body.kind])});
    else if(action==="saveDraft"&&kinds.includes(body.kind)&&typeof body.message==="string"&&typeof body.subject==="string"){
      if(body.message.length>5000||body.subject.length>160||/[\r\n]/.test(body.subject))throw new Issue("Check draft length and subject.");
      const saved=checked(await db.from("connect_people").update({drafts:{...row.drafts,[body.kind+"Subject"]:body.subject,[body.kind]:body.message},
        updated_at:new Date().toISOString()}).match({...scope,person_key:row.person_key}).eq("updated_at",body.version).select());
      if(!saved.length)throw new Issue("Draft changed elsewhere. Refresh before saving.");
    }else throw new Issue("Unknown action.");
  }
  const task=checked(await db.from("connect_jobs").select("state,notice,lease_until,attempts").match(scope).maybeSingle());
  if(task?.state==="working"&&task.lease_until<new Date().toISOString()){
    task.state="stopped";
    task.notice="Processing timed out. Retry discovery.";
    checked(await db.from("connect_jobs").update({state:"stopped"}).match(scope).eq("lease_until",task.lease_until));
  }
  const matches=(await people()).filter(r=>eligible(r.person)).map(r=>({...r}));
  const [outreach,events,prior]=matches.length?await Promise.all([
    Promise.resolve(db.from("offerly_outreach").select("*").eq("user_id",user_id)).then(checked),
    Promise.resolve(db.from("connect_history").select("event,occurred_at,person_key").match(scope).order("occurred_at",{ascending:false})).then(checked),
    Promise.resolve(db.from("connect_people").select("person_key,contact_id").eq("user_id",user_id)).then(checked)
  ]):[[],[],[]];
  for(const row of matches){
    row.pendingLookup=!!row.lookup_id;
    delete row.lookup_id;
    delete row.lookup_meter;
    const current=local.get(row.person_key);
    if(current)row.person={...row.person,...current};
    const ids=new Set(prior.filter(p=>p.person_key===row.person_key).map(p=>p.contact_id).filter(Boolean));
    for(const c of contacts)if(row.person.email&&c.email?.toLowerCase()===row.person.email.toLowerCase()||row.person.linkedin&&c.linkedin_url===row.person.linkedin)ids.add(String(c.id));
    const related=outreach.filter(o=>ids.has(o.contact_id));
    row.outreach=related.find(o=>o.application_id===application_id);
    row.previous=related.some(o=>o.application_id!==application_id&&o.contacted_at);
    row.history=events.filter(e=>e.person_key===row.person_key);
  }
  const {data:balance}=await db.rpc("connect_balance",{owner_id:user_id});
  return reply({balance,matches,search:[job.company,job.focus,"recruiter"].join(" "),state:task?.state,notice:currentNotice(notices.join(" ")||task?.notice,matches),focus:job.focus,level:job.level,external,source,readyForLookup:external&&searchable,ai,prefs});
 }catch(e){return worker?reply({error:"Processing unavailable"},503):reply({error:e instanceof Issue?e.message:"Connect unavailable. Please retry."},400);}
};
}
