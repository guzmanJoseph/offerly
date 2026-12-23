const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {JSDOM}=require("jsdom");
const source=file=>fs.readFileSync("src/offerly-extension/"+file,"utf8");
test("composer links only open drafts and contact requires explicit confirmation",async()=>{
 const {window:w}=new JSDOM("<section></section>",{runScripts:"outside-only"});
 const panel=w.document.querySelector("section");
 w.eval(source("connectPanel.js").replaceAll("export function","function")+";window.mount=mountConnect;");
 const actions=[];
 const dispose=w.mount(panel,async body=>{
   actions.push(body);
   return {matches:[{position:1,contact_id:"c",person_key:"p",previous:true,person:{name:"<b>Test</b>",role:"Recruiter",email:"sam@example.org",reasons:["Employer"]},drafts:{subject:"Test & review",Introduction:"Hi Sam"}}]};
 },()=>"2026-12-28");
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(panel.querySelector("b"),null);
 assert.match(panel.textContent,/Already contacted/);
 assert.equal(panel.querySelectorAll("a").length,3);
 for(const a of panel.querySelectorAll("a")){
   a.addEventListener("click",event=>event.preventDefault());
   a.click();
   assert.match(a.href,/Hi%20Sam/);
 }
 const mark=Array.from(panel.querySelectorAll("button")).find(b=>b.textContent==="Mark as contacted");
 w.confirm=()=>false;
 await mark.onclick();
 assert.equal(actions.length,1);
 w.confirm=()=>true;
 await mark.onclick();
 assert.equal(actions[1].action,"contacted");
 assert.equal(actions[1].date,"2026-12-28");
 dispose();
 w.close();
});
test("posting snapshot excludes application answers",()=>{
 const {window:w}=new JSDOM('<form><div id="job-description">private<textarea>private</textarea></div></form><script type="application/ld+json">'+JSON.stringify({"@type":"JobPosting",description:"Public posting",hiringOrganization:{sameAs:"https://www.example.org"}})+'</script>',{runScripts:"outside-only"});
 w.eval(source("submission.js"));
 const data=w.offerlySubmission.metadata(w.document);
 assert.equal(data.domain,"example.org");
 assert.equal(data.description,"Public posting");
 w.close();
});
test("manual search and draft use the job and supplied facts without sending",async()=>{
 const {window:w}=new JSDOM("<main></main>",{runScripts:"outside-only"});
 const code=["recruiters.js","connectPanel.js","manualConnect.js"].map(file=>source(file).replace(/^import .*$/gm,"").replaceAll("export function","function")).join("\n");
 w.eval(code+';mountManual(document.querySelector("main"),{company:"Example",role:"Junior Software Engineer",status:"Applied"});');
 const doc=w.document;
 assert.match(doc.body.textContent,/Technical Recruiter/);
 const fields=doc.querySelectorAll("input,textarea");
 fields[0].value="Alex";fields[1].value="demo@example.invalid";fields[3].value="I built a scheduling app.";
 doc.querySelector("button").click();
 assert.match(fields[6].value,/Hi Alex,[\s\S]*applied for[\s\S]*scheduling app/);
 assert.equal(doc.querySelectorAll("a").length,4);
 w.close();
});
test("one FullEnrich action prepares an editable introduction and Gmail link",async()=>{
 const {window:w}=new JSDOM("<section></section>",{runScripts:"outside-only"});
 w.eval(source("connectPanel.js").replaceAll("export function","function")+";window.mount=mountConnect;");
 const panel=w.document.querySelector("section"),calls=[];
 const dispose=w.mount(panel,async({action})=>{
   calls.push(action);
   return {source:"FullEnrich",readyForLookup:true,ai:true,matches:action==="run"?[]:[{
     position:1,person_key:"p",person:{name:"Alex",company:"Example",source:"FullEnrich",role:"Recruiter",email:"alex@example.org",reasons:["Employer match"]},
     drafts:{subject:"Engineering",Introduction:"Hello Alex"}
   }]};
 });
 await new Promise(resolve=>setImmediate(resolve));
 const button=panel.querySelector("button");
 assert.match(button.textContent,/1 lookup \+ 1 AI draft/);
 button.click();
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(calls,["run","prepare"]);
 const message=panel.querySelector("textarea");
 assert.equal(message.value,"Hello Alex");
 message.value="Edited";
 message.dispatchEvent(new w.Event("input"));
 const url=new URL(panel.querySelector('a[href^="https://mail.google.com"]').href);
 assert.equal(url.searchParams.get("to"),"alex@example.org");
 assert.equal(url.searchParams.get("body"),"Edited");
 assert.deepEqual(calls,["run","prepare"]);
 panel.querySelector('input[type=date]').value="2030-02-12";
 const sent=[...panel.querySelectorAll("button")].find(b=>b.textContent.startsWith("I sent it"));
 w.confirm=()=>false;
 await sent.onclick();
 assert.deepEqual(calls,["run","prepare"]);
 w.confirm=()=>true;
 await sent.onclick();
 assert.deepEqual(calls,["run","prepare","contacted"]);
 dispose();
});

test("unavailable recruiter lookup explains the outcome and keeps LinkedIn accessible",async()=>{
 const {window:w}=new JSDOM("<section></section>",{runScripts:"outside-only"});
 w.eval(source("connectPanel.js").replaceAll("export function","function")+";window.mount=mountConnect;");
 const actions=[];
 const dispose=w.mount(w.document.querySelector("section"),async body=>{
  actions.push(body.action);
  return {matches:[],source:"FullEnrich",readyForLookup:true,ai:true,state:"empty",
    notice:"Limit reached or request already reserved. No additional call made.",search:"Salesforce technical recruiter"};
 });
 try{
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(w.document.body.textContent,/Search unavailable/);
  assert.match(w.document.body.textContent,/No additional call was made/);
  assert.ok(w.document.querySelector('a[href^="https://www.linkedin.com/search/"]'));
  assert.deepEqual(actions,["run"]);
 }finally{dispose();w.close();}
});
