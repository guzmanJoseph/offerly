import test from "node:test";
import assert from "node:assert/strict";
import {gmailFilter,matchApplication} from "../src/lib/inboxMatch.js";
import {isConfirmation,supportedSuggestion} from "../supabase/functions/_shared/inbox.js";
const mail={subject:"Interview at Example",preview:"We invite you to interview for Software Engineer."};
const job={company:"Example, Inc.",role:"Software Engineer",id:"one"};
test("match requires a unique company and role in the current email",()=>{
  assert.equal(matchApplication(mail,[job,{...job,role:"Designer"}]),job);
  assert.equal(matchApplication(mail,[job,{...job,id:"two"}]),null);
  assert.equal(matchApplication({...mail,subject:"Examples"},[job]),null);
  assert.equal(matchApplication({...mail,preview:"Thanks\nOn Monday someone wrote:\nSoftware Engineer"},[job]),null);
  assert.equal(matchApplication(mail,[{...job,company:""}]),null);
});
test("AI output requires a permitted stage and verbatim evidence",()=>{
  const result={status:"Interview",evidence:"invite you to interview"};
  assert.deepEqual(supportedSuggestion(result,mail),result);
  assert.equal(supportedSuggestion({...result,status:"Unknown"},mail),null);
  assert.equal(supportedSuggestion({...result,evidence:"invented evidence"},mail),null);
  assert.equal(isConfirmation({subject:"Gmail Forwarding Confirmation",preview:"Test"}),true);
});
test("filter requires a specific sender and rejects injected Gmail operators",()=>{
  assert.equal(gmailFilter(""),"");
  assert.equal(gmailFilter("jobs@example.test OR is:inbox"),"");
  assert.match(gmailFilter("jobs@example.test"),/^from:\(jobs@example.test\) subject:/);
});

test("AI handler scopes reads to the signed-in account and skips codes and missing messages before quota",async t=>{
  let handler;
  const previous=globalThis.Deno;
  globalThis.Deno={env:{get:key=>key==="SUPABASE_URL"?"https://db.example.test":"synthetic"},serve:fn=>{handler=fn;}};
  t.after(()=>{globalThis.Deno=previous;});
  await import("../supabase/functions/offerly-ai-agent/index.ts");
  let records=[],quota=0,calls=0;
  const id="aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const result={status:"Interview",evidence:"invite you to interview"};
  t.mock.method(globalThis,"fetch",async (url,opts)=>{
    const target=new URL(url);
    if(target.pathname==="/auth/v1/user") return Response.json({id:"owner"});
    if(target.pathname==="/rest/v1/inbox_messages"){
      assert.equal(target.searchParams.get("user_id"),"eq.owner");
      assert.equal(target.searchParams.get("id"),"eq."+id);
      assert.equal(opts.headers.Authorization,"Bearer synthetic");
      return Response.json(records);
    }
    if(target.pathname.endsWith("offerly_reserve_generation")){
      quota++;
      return Response.json(true);
    }
    assert.equal(target.hostname,"api.openai.com");
    calls++;
    assert.deepEqual(JSON.parse(JSON.parse(opts.body).input),mail);
    return Response.json({status:"completed",output:[{content:[{type:"output_text",text:JSON.stringify(result)}]}]});
  });
  const invoke=()=>handler(new Request("https://db.example.test",{method:"POST",
    headers:{Authorization:"Bearer synthetic",apikey:"synthetic"},
    body:JSON.stringify({mode:"classifyInbox",messageId:id,preview:"ignored"})}));
  assert.equal((await invoke()).status,404);
  records=[{subject:"Forwarding confirmation",preview:"Confirmation code 123456"}];
  assert.equal((await invoke()).status,404);
  assert.equal(quota,0);
  records=[mail];
  assert.deepEqual(await (await invoke()).json(),{suggestion:result});
  assert.equal(quota,1);
  assert.equal(calls,1);
});
