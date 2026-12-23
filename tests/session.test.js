import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const source=readFileSync("src/offerly-extension/background.js","utf8");
function fixture(){
 const event={addListener(){}};
 let stored={user:{id:"one"},access_token:"old",refresh_token:"first",expires_at:1};
 let calls=0;
 const listeners=[];
 const chrome={
  storage:{local:{setAccessLevel(){},get:async()=>({offerlySession:stored}),set:async row=>{stored=row.offerlySession;}}},
  sidePanel:{setPanelBehavior:async()=>{}},
  tabs:{query:async()=>[],onCreated:event,onActivated:event,onRemoved:event,onUpdated:event},
  runtime:{id:"extension",getURL:file=>"chrome-extension://extension/"+file,onMessage:{addListener:f=>listeners.push(f)},onMessageExternal:event,onInstalled:event,onStartup:event}
 };
 const context={chrome,importScripts(){},AbortSignal,fetch:async()=>{
   calls++;
   return Response.json({user:{id:"one"},access_token:"new",refresh_token:"second",expires_at:9999999999});
 }};
 vm.runInNewContext(source,context);
 return {context,listeners,calls:()=>calls,replace:()=>{stored={user:{id:"two"},refresh_token:"other"};}};
}
test("one refresh across panel and worker, no credential relay to a page",async()=>{
 const f=fixture();
 const sessions=await Promise.all([f.context.getSubmissionSession(),f.context.getSubmissionSession()]);
 assert.equal(sessions[0].access_token,"new");
 assert.equal(f.calls(),1);
 for(const listener of f.listeners) assert.notEqual(listener({type:"OFFERLY_SESSION"},{id:"extension",url:"https://example.test"},()=>assert.fail()),true);
});
test("account changes invalidate a pending refresh",async()=>{
 const f=fixture();
 const pending=f.context.getSubmissionSession();
 f.replace();
 await assert.rejects(pending,/Account changed/);
});
test("worker requires confirmation and opt-in, retries a failed update and ignores repeat signals",async()=>{
 const {context}=fixture();
 const tabId=9;
 const url="https://jobs.lever.co/demo/11111111-2222-3333-4444-555555555555";
 const record={id:"example",status:"Saved",job_url:url};
 let enabled=true,confirmed=false,fail=true,writes=0;
 const stored={};
 Object.assign(context,{URL,URLSearchParams,Response});
 vm.runInNewContext(readFileSync("src/offerly-extension/submission.js","utf8"),context);
 context.chrome.storage.session={get:async()=>stored,set:async data=>Object.assign(stored,data)};
 context.chrome.tabs.get=async()=>({url});
 context.chrome.scripting={executeScript:async()=>[{result:confirmed}]};
 context.fetch=async(path,options)=>{
   if(path.includes("/auth/"))return Response.json({user:{id:"one"},access_token:"new",refresh_token:"second",expires_at:9999999999});
   if(path.includes("autofill_profiles"))return Response.json([{user_id:"one",preferences:enabled?["Automatically track submitted applications"]:[]}]);
   assert.ok(path.includes("applications?"));
   if(options.method==="PATCH"){
     assert.equal(new URL(path).searchParams.get("status"),"eq.Saved");
     assert.equal(new URL(path).searchParams.get("user_id"),"eq.one");
     if(fail)return new Response("",{status:503});
     writes++;
     Object.assign(record,JSON.parse(options.body));
   }
   return Response.json([record]);
 };
 assert.ok((await context.registerSubmissionTab(tabId,record.id)).ok);
 const confirm=()=>context.markConfirmedSubmission(tabId);
 assert.equal((await confirm()).ok,false);
 confirmed=true;
 enabled=false;
 assert.equal((await confirm()).ok,false);
 enabled=true;
 await assert.rejects(confirm(),/503/);
 assert.equal(record.status,"Saved");
 fail=false;
 await Promise.all([confirm(),confirm()]);
 assert.equal(record.status,"Applied");
 await confirm();
 assert.equal(writes,1);
});
