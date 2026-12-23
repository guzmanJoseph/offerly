import test from "node:test";
import assert from "node:assert/strict";
import {makeHandler} from "../supabase/functions/offerly-connect/handler.ts";
import {employerDomain,apollo,context,rank,generate,kinds} from "../supabase/functions/offerly-connect/core.js";

const app={id:"one",user_id:"a",status:"Applied",company:"Example",role:"Product Manager Intern",connect_posting:{description:"Build tools",domain:"example.org"}};
const domains={example:"example.org"};
const job=context(app,{preferredJobTitles:"Software Engineering"},domains);
const org={primary_domain:"example.org",name:"Example"};
const person={id:"abc",first_name:"Sam",last_name_obfuscated:"S***",title:"Campus Product Recruiter",organization:org};
const enriched={...person,name:"Sam Sample",email:"sam@example.org",email_status:"unverified"};
const message="Product Manager Intern "+ "example ".repeat(80);
test("posting wins, domain conflict fails closed, top three require employer and recruiter",()=>{
 assert.equal(job.focus,"Product");
 assert.equal(job.level,"Early career");
 assert.equal(context(app,{}, {example:"other.org"}).domain,"");
 const rows=["Recruiter","Campus Product Recruiter","Engineering Recruiter","Talent partner","Developer"].map((role,i)=>({key:String(i),name:"Name "+i,role,company:"Example"}));
 assert.deepEqual(rank([...rows,{...rows[1],company:"Other",key:"wrong"},rows[1]],job).map(r=>r.key),["1","0","3"]);
});
test("official API filters withhold personal and mismatched addresses",async()=>{
 let response={people:[person,{...person,id:"other",organization:{name:"Other"}}]};
 const api=apollo("synthetic",async(url,opts)=>{
   const u=new URL(url);
   assert.equal(u.host,"api.apollo.io");
   assert.equal(opts.headers["x-api-key"],"synthetic");
   assert.equal(opts.method,"POST");
   if(response.people)assert.equal(u.searchParams.get("q_organization_domains_list[]"),job.domain);
   else for(const k of ["reveal_personal_emails","reveal_phone_number"])assert.equal(u.searchParams.get(k),"false");
   return Response.json(response);
 });
 const results=await api.search(job);
 assert.equal(results.length,1);
 const [hit]=results;
 assert.equal(hit.masked,true);
 response={person:{...enriched,email:"private@example.net"}};
 assert.equal((await api.reveal(job,hit)).person.email,"");
 response={person:{...enriched,organization:{...org,primary_domain:"other.org"}}};
 assert.equal((await api.reveal(job,hit)).person,null);
 response={person:enriched,credits_used:1};
 const revealed=await api.reveal(job,hit);
 assert.equal(revealed.actual,1);
 assert.equal(revealed.person.verification,"unverified");
});
test("all draft types and invalid lengths",async()=>{
 const values={subject:"Product Manager Intern",...Object.fromEntries(kinds.map(k=>[k,k==="LinkedIn"?"Hello":message.trim()]))};
 assert.deepEqual(await generate(async()=>values,job,enriched,{},kinds),values);
 await assert.rejects(generate(async()=>({...values,LinkedIn:"x".repeat(201)}),job,enriched,{},kinds));
 await assert.rejects(generate(async()=>({...values,Introduction:"too short"}),job,enriched,{},kinds));
});

function setup(failure=0,fullFactory=undefined){
 const scope={application_id:"one",user_id:"a"};
 const rows={applications:[app],autofill_profiles:[{user_id:"a",profile_data:{skills:"Design",phone:"private"}}],
 connect_preferences:[{user_id:"a",discovery:true,auto_reveal:true,auto_draft:true}],
 connect_jobs:[{...scope,state:"pending"}],connect_people:[],connect_meter:[],contacts:[],offerly_outreach:[],connect_history:[]};
 const calls=[];
 const env={ENABLE_OFFERLY_CONNECT:"true",CONNECT_APOLLO_ENABLED:"true",CONNECT_COMMERCIAL_RIGHTS:"confirmed",APOLLO_API_KEY:"fake",
 CONNECT_GLOBAL_CREDITS:"5",CONNECT_USER_CREDITS:"1",CONNECT_SEARCH_LIMIT:"5",ENABLE_NETWORK_DRAFTS:"true",OPENAI_API_KEY:"fake",
 CONNECT_DRAFT_LIMIT:"2",CONNECT_DOMAINS:JSON.stringify(domains),CONNECT_WORKER_SECRET:"x".repeat(32)};
 const db={
  auth:{getUser:async id=>({data:{user:id?{id}:null}})},
  from(table){
   let selected=rows[table].slice(),change;
   const apply=()=>{if(change)selected.forEach(r=>Object.assign(r,change));};
   return {
    select(){return this;},order(){return this;},range(start,end){selected=selected.slice(start,end+1);return this;},gt(){return this;},limit(){return this;},upsert(){return this;},
    eq(k,v){selected=selected.filter(r=>k.startsWith("person->>")?r.person[k.slice(9)]===v:r[k]===v||k==="drafts"&&JSON.stringify(r[k])===v);return this;},
    in(k,values){selected=selected.filter(r=>values.includes(r[k]));return this;},
    match(filters){for(const [k,v] of Object.entries(filters))this.eq(k,v);return this;},
    insert(items){rows[table].push(...items.map(i=>({...i,drafts:{},updated_at:"first"})));return this;},
    update(fields){change=fields;return this;},
    maybeSingle(){apply();return {data:selected[0]};},single(){return this.maybeSingle();},
    then(resolve){apply();resolve({data:selected});}
   };
  },
  rpc(name,args){
   if(name==="connect_balance")return {data:{remaining:10-rows.connect_meter.filter(r=>r.kind==="reveal"&&["reserved","delivered"].includes(r.state)&&r.user_id===args.owner_id).length}};
   if(name==="connect_claim")return {data:rows.connect_jobs.filter(j=>j.state==="pending")};
   if(["connect_save","connect_log"].includes(name)){
     calls.push(name);
     return {data:true};
   }
   assert.equal(name,"connect_reserve");
   if(rows.connect_meter.some(r=>r.kind===args.operation))return {data:null};
   const id=String(rows.connect_meter.length);
   rows.connect_meter.push({id,user_id:"a",kind:args.operation});
   return {data:id};
  }
 };
 const handler=()=>makeHandler(()=>db,k=>env[k]||"",key=>apollo(key,async url=>{
   calls.push(url);
   if(failure&&url.includes("/match?"))return new Response(null,{status:failure});
   return Response.json(url.includes("/match?")?{person:enriched,credits_used:1}:{people:[person,{...person,id:"def"}]});
 }),async input=>{
   assert.equal(input.background.phone,undefined);
   assert.equal(input.background.skills,"Design");
   calls.push("model");
   return {subject:"Product",Introduction:message,LinkedIn:"Hello"};
 },fullFactory);
 const invoke=async(action,user="a",extra={})=>{
   const res=await handler()(new Request("http://localhost",{method:"POST",headers:{authorization:"Bearer "+user},
    body:JSON.stringify({action,application:"one",...extra})}));
   return {status:res.status,...await res.json()};
 };
 return {invoke,rows,env,calls};
}
test("worker, replay, exhausted reveal, concurrency, confirmation and owner isolation",async()=>{
 const {invoke,rows,calls,env}=setup();
 assert.equal((await invoke("run","b")).status,404);
 assert.equal((await invoke("run","")).status,401);
 assert.equal((await invoke("run",env.CONNECT_WORKER_SECRET)).processed,true);
 assert.equal((await invoke("run",env.CONNECT_WORKER_SECRET)).idle,true);
 const data=await invoke("run");
 assert.equal(data.balance.remaining,9);
 assert.equal(data.matches[0].person.email,enriched.email);
 assert.equal(data.matches[0].drafts.LinkedIn,"Hello");
 assert.equal(rows.connect_meter[1].actual,1);
 for(const person of ["apollo:abc","apollo:def"])assert.equal((await invoke("reveal","a",{person})).status,400);
 const details={person:"apollo:abc",version:data.matches[0].updated_at,kind:"Introduction",subject:"Hello",message:"Edited"};
 assert.equal((await invoke("saveDraft","a",details)).matches[0].drafts.Introduction,"Edited");
 assert.equal((await invoke("saveDraft","a",details)).status,400);
 assert.equal((await invoke("contacted","a",details)).status,400);
 env.CONNECT_COMMERCIAL_RIGHTS="";
 assert.equal((await invoke("read")).matches.length,0);
 assert.equal(calls.length,3);
});
test("unlicensed workflow uses user-owned contacts only and honors suppression",async()=>{
 const {invoke,rows,env,calls}=setup();
 env.CONNECT_COMMERCIAL_RIGHTS="";
 env.ENABLE_NETWORK_DRAFTS="";
 rows.contacts.push(...["a","b"].map(user_id=>({id:user_id,user_id,name:"Recruiter",company:"Example",role:"Recruiter"})));
 assert.equal((await invoke("run")).matches.length,1);
 rows.contacts[0].status="Archived";
 assert.equal((await invoke("read")).matches.length,0);
 assert.deepEqual(calls,[]);
});
test("a provider credit error holds the reservation and a replay makes no new paid call",async()=>{
 const {invoke,rows,calls}=setup(402);
 const data=await invoke("run");
 assert.equal(data.balance.remaining,10);
 assert.match(data.notice,/Enrichment unavailable/);
 assert.equal(rows.connect_meter.find(r=>r.kind==="reveal").state,"blocked");
 assert.equal(data.matches[0].person.email,undefined);
 await invoke("run");
 assert.equal(calls.filter(url=>url.includes("/match?")).length,1);
});

import {fullenrich} from "../supabase/functions/offerly-connect/fullenrich.js";
test("FullEnrich prepares a recruiter and draft once, with GET-only lookup recovery",async()=>{
 const requests=[];
 const profile={first_name:"Sam",last_name:"Sample",employment:{current:{title:"Campus Recruiter",company:{domain:"example.org"}}}};
 const lookup="00000000-0000-0000-0000-000000000001";
 let pending=true;
 const {invoke,rows,env}=setup(0,key=>fullenrich(key,async(url,options)=>{
   requests.push(options.method);
   assert.equal(options.headers.Authorization,"Bearer fixture");
   if(url.endsWith("/people/search")){
     assert.equal(JSON.parse(options.body).current_company_domains[0].value,"example.org");
     return Response.json({people:[profile]});
   }
   if(options.method==="POST"){
     assert.deepEqual(JSON.parse(options.body).data[0].enrich_fields,["contact.work_emails"]);
     return Response.json({enrichment_id:lookup});
   }
   return Response.json(pending?{status:"PENDING"}:{status:"FINISHED",data:[{profile,input:profile,
     contact_info:{work_emails:[{email:"sam@example.org",status:"DELIVERABLE"}]}}]});
 },async()=>{}));
 Object.assign(env,{CONNECT_FULLENRICH_ENABLED:"true",FULLENRICH_API_KEY:"fixture",CONNECT_USER_CREDITS:"3"});
 rows.connect_preferences=[];
 assert.equal((await invoke("run")).state,"skipped");
 assert.deepEqual(requests,[]);
 const first=await invoke("prepare");
 assert.equal(first.matches[0].pendingLookup,true);
 assert.equal(first.matches[0].lookup_id,undefined);
 assert.equal(first.matches[0].drafts.Introduction,message.trim());
 pending=false;
 const result=await invoke("resume","a",{person:first.matches[0].person_key});
 assert.doesNotMatch(result.notice||"",/pending/i);
 assert.equal(result.matches[0].person.email,"sam@example.org");
 assert.equal(requests.filter(x=>x==="POST").length,2);
 assert.deepEqual(rows.connect_meter.map(x=>x.actual),[0.25,1,0]);
});

test("guided discovery reuses a recent employer match without another paid request",async()=>{
 assert.equal(employerDomain("example.org","Other"),"");
 assert.equal(employerDomain("gmail.com","Other",true),"");
 assert.equal(employerDomain("co.uk","Other",true),"");
 assert.equal(employerDomain("example.org","Other",true),"example.org");
 const {rows,env,invoke}=setup(0,()=>({}));
 Object.assign(env,{CONNECT_FULLENRICH_ENABLED:"true",FULLENRICH_API_KEY:"fixture",CONNECT_CACHE_ENABLED:"true",CONNECT_DYNAMIC_DOMAINS:"true",CONNECT_DOMAINS:"{}"});
 rows.connect_preferences=[];
 rows.connect_people.push({application_id:"other",user_id:"a",created_at:new Date().toISOString(),person:{
   key:"fullenrich:abc",name:"Sam Example",company:"Example",domain:"example.org",source:"FullEnrich",role:"Product Recruiter",
   verification:"Deliverable",email:"sam@example.org",canReveal:false}});
 const result=await invoke("run","a",{guided:true});
 assert.equal(result.matches[0]?.person.email,"sam@example.org");
 assert.deepEqual(rows.connect_meter.map(x=>x.actual),[0]);
});

test("confirmed outreach saves the recruiter before recording contact",async()=>{
 const {invoke,calls}=setup();
 const result=await invoke("run");
 const payload={person:result.matches[0].person_key,date:"2030-02-12"};
 assert.equal((await invoke("contacted","a",payload)).status,400);
 assert.ok(!calls.includes("connect_save"));
 assert.equal((await invoke("contacted","a",{...payload,confirmed:true})).status,200);
 assert.deepEqual(calls.slice(-2),["connect_save","connect_log"]);
});

test("Workday as employer resolves automatically but other tenants cannot use its host",async()=>{
 assert.equal(employerDomain("workday.com","Elsewhere",true),"");
 const {invoke,rows,env}=setup(0,key=>fullenrich(key,async(_,options)=>{
   assert.equal(JSON.parse(options.body).current_company_domains[0].value,"workday.com");
   return Response.json({people:[]});
 }));
 rows.applications=[{...app,company:"Workday Limited",connect_posting:{}}];
 Object.assign(env,{CONNECT_DYNAMIC_DOMAINS:"true",CONNECT_FULLENRICH_ENABLED:"true",FULLENRICH_API_KEY:"fixture"});
 const result=await invoke("run","a",{guided:true});
 assert.equal(result.readyForLookup,true);
 assert.equal(rows.connect_jobs[0].context.domain,"workday.com");
 assert.equal(rows.connect_meter[0].actual,0.25);
});

test("missing website uses exact employer search and rejects unrelated results",async()=>{
 let name="Other";
 const directory=fullenrich("fixture",async(_,options)=>{
   assert.deepEqual(JSON.parse(options.body).current_company_names,[{value:"Example",exact_match:true}]);
   return Response.json({people:[{first_name:"Jo",last_name:"Example",employment:{current:{
     title:"Recruiter",company:{name,domain:"example.org"}}}}]});
 });
 const query={...job,domain:""};
 assert.deepEqual(await directory.search(query),[]);
 name="Example";
 assert.equal((await directory.search(query))[0].domain,"example.org");
});

test("technical recruiting and matching location outrank sales recruiting",()=>{
 const opening={...job,focus:"Technical",location:"Dublin, Ireland",level:"Experienced"};
 const options=[
  {key:"sales",name:"Sales Person",company:"Example",role:"Senior Talent Acquisition Partner Sales Marketing",location:"Singapore, APAC"},
  {key:"engineering",name:"Engineering Person",company:"Example",role:"Engineering Recruiter",location:"Dublin, Ireland"},
  {key:"generic",name:"Generic Person",company:"Example",role:"Recruiter",location:"Ireland"}
 ];
 assert.deepEqual(rank(options,opening).map(p=>p.key),["engineering","generic","sales"]);
});
test("FullEnrich uses focused titles while limiting returned results",async()=>{
 let body;
 const client=fullenrich("fixture",async(_,options)=>{body=JSON.parse(options.body);return Response.json({people:[]});});
 await client.search({...job,focus:"Technical"});
 assert.equal(body.limit,1);
 assert.ok(body.current_position_titles.some(x=>x.value==="Engineering Recruiter"));
 assert.ok(!body.current_position_titles.some(x=>x.value==="Talent Acquisition Partner"));
});
