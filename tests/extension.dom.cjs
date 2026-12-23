// Run separately with jsdom available to Node. No network or browser profile.
const {JSDOM}=require("jsdom");
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const source=file=>fs.readFileSync("src/offerly-extension/"+file,"utf8");

for (const url of ["https://demo.wd5.myworkdayjobs.com/en-US/Careers/job/Boston/Developer_R-1",
  "https://boards.greenhouse.io/demo/jobs/123","https://example.org/form"]) {
  test("manual multi-step application on "+new URL(url).hostname,async()=>{
    const options={url,runScripts:"outside-only"};
    const {window:panel}=new JSDOM(source("sidepanel.html"),options);
    const {window:site}=new JSDOM("",options);
    const doc=site.document;
    const status=panel.document.getElementById("status");
    const button=panel.document.getElementById("autofillBtn");
    const prototype=site.HTMLElement.prototype;
    prototype.getClientRects=()=>[{}];
    prototype.checkVisibility=()=>true;
    prototype.scrollIntoView=()=>{};
    Object.defineProperty(prototype,"innerText",{get(){return this.textContent;}});
    let profileReads=0,clicks=0;
    doc.addEventListener("click",()=>clicks++);
    panel.getValidSession=async()=>({user:{id:"demo"},access_token:"synthetic"});
    panel.fetch=async()=>{
      profileReads++;
      return Response.json([{profile_data:{firstName:"Ada",lastName:"Example",country:"Canada"}}]);
    };
    panel.chrome={tabs:{query:async()=>[{id:1,url}]},scripting:{executeScript:async({files,func,args=[]})=>{
      if(files) {files.forEach(file=>site.eval(source(file))); return [{documentId:"fixture"}];}
      if(args.includes(undefined))throw Error("Unserializable Chrome argument");
      return [{result:await site.eval("("+func.toString()+")")(...args)}];
    }}};
    panel.document.getElementById("replaceWorkday").checked=false;
    panel.eval(source("profileAutofill.js"));
    async function step(markup) {
      doc.body.innerHTML=markup;
      button.click();
      for (let i=0;button.disabled && i<150;i++) await new Promise(resolve=>setTimeout(resolve,20));
      assert.equal(button.disabled,false);
    }
    await step("<h1>Sign in</h1><input type=password>");
    assert.match(status.textContent,/Finish signing in/);
    await step("<input autocomplete=one-time-code>");
    assert.equal(profileReads,0);
    await step("<h2>Import resume</h2><input type=file>");
    assert.equal(doc.querySelector("input").value,"");
    await step('<label>First name<input></label><label>Last name<input value="Edited"></label><label>Country</label><select aria-label="Country" required><option value="">Choose</option><option>France</option><option>Canada</option></select>');
    assert.equal(doc.querySelector("input").value,"Ada");
    assert.equal(doc.querySelectorAll("input")[1].value,"Edited");
    assert.equal(doc.querySelector("select").value,"Canada");
    assert.equal(panel.document.getElementById("fillResults").hidden,false);
    assert.match(panel.document.getElementById("fillCount").textContent,/filled.*need review.*unanswered required/);
    assert.ok([...panel.document.querySelectorAll("#filledFields .review-group-heading")].some(node=>node.textContent.startsWith("Filled (")));
    assert.equal(site.offerlyFieldActions(0,true),true);
    assert.equal(doc.querySelector("input").value,"");
    if(url.includes("myworkdayjobs")){
      panel.document.getElementById("replaceWorkday").checked=true;
      await step('<label>First name<input value="Parsed"></label>');
      assert.equal(doc.querySelector("input").value,"Ada");
      assert.equal(site.offerlyFieldActions(0,true),true);
      assert.equal(doc.querySelector("input").value,"Parsed");
    }
    await step('<label>Please enter your name:<textarea></textarea></label><label>Please enter today\'s date:<input type="date"></label><label>Agreement<select><option value="">Choose</option><option>Agree</option></select></label>');
    assert.equal(doc.querySelector("textarea").value,"Ada Example");
    assert.match(doc.querySelector("input").value,/^\d{4}-\d{2}-\d{2}$/);
    assert.equal(doc.querySelector("select").value,"");
    await step('<fieldset><legend>Work authorization</legend><input required type=radio name=yesno><input type=radio name=yesno></fieldset><textarea required aria-label="Why this role?"></textarea><button>Next</button>');
    assert.equal(doc.querySelector(":checked"),null);
    assert.equal(doc.querySelector("textarea").value,"");
    assert.match(panel.document.getElementById("fillCount").textContent,/3 need review/);
    assert.ok([...panel.document.querySelectorAll("#filledFields .review-group-heading")].some(node=>node.textContent.startsWith("Needs your review (")));
    await step("<h2>Review</h2><button>Submit</button>");
    assert.equal(site.offerlySubmission.confirmed(doc),false);
    doc.body.innerHTML="<h1>Application submitted</h1>";
    assert.equal(site.offerlySubmission.confirmed(doc),true);
    doc.body.innerHTML="<div>You've already applied for this job.</div>";
    assert.equal(site.offerlySubmission.confirmation(doc),url.includes("myworkdayjobs")?"previous":false);
    doc.body.innerHTML="<button>Submit application</button>";
    assert.equal(site.offerlySubmission.confirmed(doc),false);
    assert.equal(clicks,0);
    panel.close();site.close();
  });
}

test("draft stays editable until insertion, preserves later edits and handles refusal",async()=>{
  const {window}=new JSDOM(`<div id="job-description">Build dashboards with accessible keyboard navigation and validated form inputs for analytics.</div>
    <textarea aria-label="Why this role?" maxlength="25"></textarea>
    <textarea aria-label="Do you have relatives at this company?"></textarea>`,
    {url:"https://boards.greenhouse.io/demo/jobs/123",runScripts:"outside-only"});
  const roots=[];
  const attach=window.Element.prototype.attachShadow;
  window.Element.prototype.attachShadow=function(options){
    const root=attach.call(this,options);
    roots.push(root);
    return root;
  };
  window.HTMLElement.prototype.getClientRects=()=>[{}];
  let calls=0;
  window.chrome={runtime:{sendMessage:async()=>{
    calls++;
    return calls===1 ? {action:"draft",draft:"My project",facts:["project"]} : {error:"Unavailable"};
  }}};
  window.confirm=()=>true;
  try {
    window.eval(source("submission.js"));
    window.eval(source("questionDrafts.js"));
    const field=window.document.querySelector("textarea");
    const get=id=>roots[0].getElementById(id);
    await roots[1].getElementById("generate").onclick();
    assert.equal(calls,0);
    await get("generate").onclick();
    assert.equal(field.value,"");
    const editor=roots[0].querySelector("textarea");
    editor.value="a".repeat(26);
    editor.oninput();
    assert.ok(get("insert").disabled);
    editor.value="My edited project";
    editor.oninput();
    await get("insert").onclick();
    assert.equal(field.value,editor.value);
    await get("undo").onclick();
    assert.equal(field.value,"");
    await get("insert").onclick();
    field.value="User change";
    await get("undo").onclick();
    assert.equal(field.value,"User change");
    await get("generate").onclick();
    assert.equal(get("status").textContent,"Unavailable");
    assert.equal(editor.value,"My edited project");
  } finally {window.close();}
});

test("delayed portaled Workday list, dependent native select, ambiguous and sensitive fields",async()=>{
  const {window}=new JSDOM(`<input role="combobox" aria-label="Country" aria-controls="portal">
    <select aria-label="State"><option value="">Choose</option></select>
    <select aria-label="School"><option value="">Choose</option><option>Demo</option><option>Demo</option></select>
    <fieldset><legend>Citizenship</legend><select aria-label="Country"><option value="">Choose</option><option>Canada</option></select></fieldset>`,
    {url:"https://demo.wd5.myworkdayjobs.com",runScripts:"outside-only"});
  const doc=window.document;
  window.HTMLElement.prototype.getClientRects=()=>[{}];
  window.eval(source("controls.js"));
  const country=doc.querySelector("input");
  country.onclick=()=>setTimeout(()=>{
    doc.body.insertAdjacentHTML("beforeend",'<div role="listbox" id="portal"><div role="option">France</div><div role="option">Canada</div></div>');
    doc.querySelector("#portal").onclick=e=>{
      country.value=e.target.textContent;
      doc.querySelector("select").add(new window.Option("Ontario","ON"));
    };
  },30);
  try{
    const result=await window.offerlyControls.fill({country:"Canada",state:"Ontario",school:"Demo"},
      n=>n.getAttribute("aria-label").toLowerCase(),()=>false);
    assert.equal(country.value,"Canada");
    assert.deepEqual([...doc.querySelectorAll("select")].map(n=>n.value),["ON","",""]);
    assert.equal(result.changed.length,2);
  }finally{window.close();}
});

test("Greenhouse React menu distinguishes shared +1 codes and applies only individually reviewed answers",async()=>{
  const options={url:"https://job-boards.greenhouse.io/example/jobs/123",runScripts:"outside-only"};
  const {window:panel}=new JSDOM(source("sidepanel.html"),options);
  const {window:site}=new JSDOM(`<form>
    <label for="country">Country*</label><div class="select__control"><input id="country" role="combobox" aria-expanded="false"></div>
    <label>Phone*<input type="tel"></label>
    <label for="work">Are you authorized to work in the United States?*</label>
    <div class="select__control"><input id="work" role="combobox" aria-required="true"></div>
    <label for="visa">Will you now or in the future require sponsorship for employment visa status (e.g., H-1B)?*</label>
    <select id="visa" required><option value="">Select...</option><option>Yes</option><option>No</option></select>
    <button>Submit</button></form>`,options);
  const doc=site.document;
  site.HTMLElement.prototype.getClientRects=()=>[{}];
  site.HTMLElement.prototype.checkVisibility=()=>true;
  let submitted=false;
  doc.onsubmit=e=>{e.preventDefault();submitted=true;};
  for(const input of doc.querySelectorAll("[role=combobox]")){
    input.onmousedown=()=>{
      input.setAttribute("aria-expanded","true");
      input.setAttribute("aria-controls","menu");
      site.setTimeout(()=>{
        const menu=doc.createElement("div");
        menu.id="menu";
        menu.setAttribute("role","listbox");
        for(const value of input.id==="country"?["Canada (+1)","United States (+1)"]:["No","Yes"]){
          const option=doc.createElement("div");
          option.setAttribute("role","option");
          option.textContent=value;
          option.onclick=()=>{
            input.setAttribute("aria-expanded","false");
            input.parentElement.insertAdjacentHTML("beforeend",'<span class="select__single-value">'+value+'</span>');
            menu.remove();
          };
          menu.append(option);
        }
        doc.body.append(menu);
      },30);
    };
  }
  panel.getValidSession=async()=>({user:{id:"demo"},access_token:"synthetic"});
  panel.fetch=async()=>Response.json([{profile_data:{phone:"2025550111",phoneCountry:"US",country:"Canada"}}]);
  panel.chrome={tabs:{query:async()=>[{id:1,url:options.url}]},scripting:{executeScript:async({files,func,args=[]})=>{
    if(files){files.forEach(file=>site.eval(source(file)));return [{documentId:"fixture"}];}
    return [{result:await site.eval("("+func.toString()+")")(...args)}];
  }}};
  try{
    panel.eval(source("profileAutofill.js"));
    const button=panel.document.getElementById("autofillBtn");
    button.click();
    for(let i=0;button.disabled&&i<200;i++)await new Promise(resolve=>setTimeout(resolve,20));
    assert.equal(doc.querySelector(".select__single-value")?.textContent,"United States (+1)");
    assert.equal(doc.querySelector("#visa").value,"");
    assert.equal(doc.querySelector("#work").parentElement.textContent,"");
    const answer=async text=>[...panel.document.querySelectorAll("#filledFields button")].find(b=>b.textContent===text).onclick();
    await answer("Apply Yes");
    assert.equal(doc.querySelector("#work").parentElement.textContent,"Yes");
    assert.equal(doc.querySelector("#visa").value,"");
    await answer("Apply No");
    assert.equal(doc.querySelector("#visa").value,"No");
    assert.equal(submitted,false);
  }finally{panel.close();site.close();}
});

test("Workday upload-only step attaches the chosen file and preserves existing uploads",async()=>{
  const options={url:"https://demo.wd5.myworkdayjobs.com/jobs/apply",runScripts:"outside-only"};
  const {window:panel}=new JSDOM(source("sidepanel.html"),options);
  const {window:site}=new JSDOM('<h1>Autofill with Resume</h1><form><div><input type="file" hidden data-automation-id="file-upload-input-ref" accept=".pdf"></div><button>Continue</button></form>',options);
  const input=site.document.querySelector("input");
  site.HTMLElement.prototype.getClientRects=function(){return this.hidden?[]:[{}];};
  site.HTMLElement.prototype.checkVisibility=function(){return !this.hidden;};
  site.DataTransfer=class {files=[];items={add:f=>this.files.push(f)};};
  Object.defineProperty(input,"files",{writable:true,value:[]});
  let changes=0;
  input.onchange=()=>changes++;
  panel.getValidSession=async()=>({user:{id:"demo"},access_token:"synthetic"});
  panel.offerlyCareerChoice=()=>({owner:"demo",resume:"example__2.pdf"});
  panel.fetch=async url=>url.includes("/storage/")?new Response("synthetic file"):Response.json([{profile_data:{firstName:"Demo"}}]);
  panel.chrome={tabs:{query:async()=>[{id:1,url:options.url}]},scripting:{executeScript:async({files,func,args=[]})=>{
    if(files){files.forEach(file=>site.eval(source(file)));return [{documentId:"fixture"}];}
    return [{result:await site.eval("("+func.toString()+")")(...args)}];
  }}};
  try{
    panel.eval(source("profileAutofill.js"));
    panel.eval(source("draftControls.js"));
    const button=panel.document.getElementById("autofillBtn");
    for(let pass=0;pass<2;pass++){
      button.click();
      for(let i=0;button.disabled&&i<200;i++)await new Promise(resolve=>setTimeout(resolve,20));
      assert.equal(changes,1,panel.document.getElementById("status").textContent);
      assert.equal(input.files[0].name,"example__2.pdf");
    }
  }finally{panel.close();site.close();}
});

test("Workday review requires explicit choices and verifies the delayed menu",async()=>{
 const {window:w}=new JSDOM("<body></body>",{url:"https://demo.wd5.myworkdayjobs.com/jobs",runScripts:"outside-only"});
 try{
  w.HTMLElement.prototype.getClientRects=()=>[{}];
  w.eval(source("controls.js"));
  const titles=["Are you a citizen of the United States?","Did you previously work for Example (including its predecessors or any of its businesses) in any capacity?",
   ...["CURRENT","FORMER"].map(t=>"Are you a "+t+" U.S. federal government civilian or military (active duty or reserves) employee?"),
   "Are you a CURRENT or FORMER employee of Example’s Independent Auditor, Example Audit (EA)?","Are you currently enrolled in a degree seeking program?"];
  w.document.body.innerHTML=titles.map(t=>'<div data-automation-id="formField-question"><label>'+t+' *</label><button type="button" aria-haspopup="listbox">Select One</button></div>').join("");
  const buttons=[...w.document.querySelectorAll("button")];
  const controls=w.offerlyControls;
  assert.deepEqual(buttons.map(controls.question),titles);
  const btn=buttons[2];
  btn.onclick=()=>{
   btn.setAttribute("aria-expanded","true");
   w.setTimeout(()=>{
    w.document.body.insertAdjacentHTML("beforeend",'<ul role="listbox"><li role="option">Yes</li><li role="option">No</li></ul>');
    w.document.querySelector("ul").onclick=e=>{
     btn.textContent=e.target.textContent;
     btn.setAttribute("aria-expanded","false");
     e.currentTarget.remove();
    };
   },20);
  };
  await controls.fill({country:"US"},()=>null,()=>false);
  assert.ok(buttons.every(b=>b.textContent==="Select One"));
  assert.equal(await controls.choose(btn,"No",()=>false),btn);
  assert.equal(btn.textContent,"No");
  assert.equal(buttons[3].textContent,"Select One");
  assert.equal(await controls.choose(btn,"Yes",()=>false),false);
 }finally{w.close();}
});

test("Workday drafts reuse the matching posting without prompting or drafting credit hours",async()=>{
 const path="/en-US/Careers/job/Boston/Engineer_R-1";
 const description="Design accessible software for students and develop robust application features with the platform team.";
 const {window:w}=new JSDOM('<div data-automation-id="jobPostingDescription">'+description+'</div>',{url:"https://demo.wd5.myworkdayjobs.com"+path,runScripts:"outside-only"});
 try{
  const roots=[],requests=[];
  const attach=w.Element.prototype.attachShadow;
  w.Element.prototype.attachShadow=function(opts){const root=attach.call(this,opts);roots.push(root);return root;};
  w.HTMLElement.prototype.getClientRects=()=>[{}];
  w.chrome={runtime:{sendMessage:async msg=>{requests.push(msg);return msg.payload?{action:"draft",draft:"Example",facts:[]}:"";}}};
  w.prompt=()=>assert.fail();
  w.eval(source("submission.js"));
  w.eval(source("questionDrafts.js"));
  assert.equal(requests[0].description,description);
  w.history.pushState({},"",path+"/apply");
  w.document.body.innerHTML='<textarea aria-label="How many credit hours towards your degree?"></textarea><textarea aria-label="Why this role?"></textarea>';
  w.offerlyQuestionDrafts.scan();
  assert.equal(roots.length,1);
  await roots[0].getElementById("generate").onclick();
  assert.equal(requests.at(-1).payload.jobDescription,description);
  w.history.pushState({},"",path.replace("R-1","R-2")+"/apply");
  w.document.body.innerHTML='<textarea aria-label="Why this role?"></textarea>';
  w.offerlyQuestionDrafts.scan();
  await roots[1].getElementById("generate").onclick();
  assert.equal(requests.filter(m=>m.payload).length,1);
 }finally{w.close();}
});

test("Avature home address survives country rerender and preserves edits",async()=>{
  const options={url:"https://example.avature.net/careers/Register?jobId=1",runScripts:"outside-only"};
  const {window:panel}=new JSDOM(source("sidepanel.html"),options);
  const {window:site}=new JSDOM(`<select aria-label="Country"><option value="">Choose</option><option>Canada</option></select>
    <label>Home Address *<input id="home" required></label>
    <label>Home Address Line 2<input value="Existing unit"></label>
    <label>Employer address<input autocomplete="street-address"></label>
    <textarea aria-label="Description"></textarea>`,options);
  const doc=site.document;
  site.HTMLElement.prototype.getClientRects=()=>[{}];
  site.HTMLElement.prototype.checkVisibility=()=>true;
  doc.querySelector("select").onchange=()=>site.setTimeout(()=>{
    doc.querySelector("#home").outerHTML='<input id="replacement" required>';
  },30);
  panel.getValidSession=async()=>({user:{id:"demo"},access_token:"synthetic"});
  panel.fetch=async()=>Response.json([{profile_data:{country:"Canada",addressLine1:"123 Example Road",addressLine2:"Unit A"}}]);
  panel.chrome={tabs:{query:async()=>[{id:1,url:options.url}]},scripting:{executeScript:async({files,func,args=[]})=>{
    if(files){files.forEach(file=>site.eval(source(file)));return [{documentId:"fixture"}];}
    return [{result:await site.eval("("+func.toString()+")")(...args)}];
  }}};
  async function fill(){
    const button=panel.document.getElementById("autofillBtn");
    button.click();
    for(let i=0;button.disabled&&i<150;i++)await new Promise(resolve=>setTimeout(resolve,20));
  }
  try{
    panel.eval(source("profileAutofill.js"));
    await fill();
    assert.deepEqual([...doc.querySelectorAll("input,textarea")].map(n=>n.value),["123 Example Road","Existing unit","",""]);
    assert.match(panel.document.getElementById("fillCount").textContent,/0 unanswered required/);
    doc.querySelector("#replacement").value="User edit";
    doc.body.insertAdjacentHTML("beforeend",'<textarea autocomplete="street-address" aria-label="Enter your street address"></textarea>');
    await fill();
    assert.equal(doc.querySelector("#replacement").value,"User edit");
    assert.equal(doc.querySelector("textarea:last-child").value,"123 Example Road");
  }finally{site.close();panel.close();}
});

test("two panel instances save one posting, register both tabs and keep theme selection",async()=>{
 const panels=[],rows=[],registered=[],locks=new Map();
 const session={user:{id:"owner",email:"demo@example.test"},access_token:"synthetic"};
 const base="https://jobs.lever.co/demo/11111111-2222-3333-4444-555555555555";
 for(const id of [1,2]){
   const {window:w}=new JSDOM(source("sidepanel.html"),{url:"https://extension.example.test/",runScripts:"outside-only"});
   panels.push(w);
   const url=base+(id===1?"/apply?ref=test":"");
   const page={url,posting:{company:"Sample",role:"Developer",location:"Remote"}};
   w.navigator.locks={request(key,fn){
     const current=(locks.get(key)||Promise.resolve()).then(fn);
     locks.set(key,current);return current;
   }};
   w.offerlyLoadCareers=()=>{};
   w.chrome={
     storage:{local:{get:async()=>({offerlySession:session,panelTheme:"dark"})},onChanged:{addListener(fn){(w.listeners??=[]).push(fn);}}},
     tabs:{query:async()=>[{id,url}]},
     runtime:{getManifest:()=>({version_name:"test-connect"}),sendMessage:async msg=>{
       if(msg.type==="OFFERLY_SESSION")return session;
       registered.push(msg);
       return {ok:true};
     }},
     scripting:{executeScript:async({files,func})=>files?[{documentId:"fixture"}]:
       [{result:String(func).includes("function formStep")?"":page}]}
   };
   w.fetch=async(url,options)=>{
     const path=new URL(url).pathname;
     if(path.endsWith("autofill_profiles"))return Response.json([{user_id:"owner",preferences:["Automatically track submitted applications"]}]);
     if(!path.endsWith("applications"))throw Error("Unexpected endpoint");
     if(options.method==="POST"){
       await new Promise(r=>setTimeout(r,20));
       rows.push({...JSON.parse(options.body),id:"saved"});
     }
     return Response.json(rows);
   };
   for(const name of ["submission.js","link.js","popup.js","sidepanel.js"])w.eval(source(name));
 }
 try{
   for(let i=0;i<100&&registered.length<2;i++)await new Promise(r=>setTimeout(r,10));
   assert.equal(rows.length,1);
   assert.equal(rows[0].job_url,base);
   assert.equal(rows[0].status,"Saved");
   assert.deepEqual(registered.map(m=>m.tabId).sort(),[1,2]);
   for(const w of panels){
     assert.equal(w.document.documentElement.dataset.appearance,"dark");
     assert.equal(w.document.getElementById("markAppliedBtn").disabled,false);
   }
   const [w]=panels;
   assert.equal(w.eval('displayText("AI, Automation &amp; Data")'),"AI, Automation & Data");
   const view=w.document.getElementById("saveView");
   assert.equal(w.document.getElementById("submissionAction").hidden,false);
   assert.equal(w.document.querySelector(".autofill-settings").open,false);
   assert.equal(w.document.getElementById("autoRecruiter").checked,false);
   assert.equal(w.document.getElementById("replaceWorkday").checked,true);
   await w.document.getElementById("guidedStart").onclick();
   assert.equal(registered.at(-1).guided,true);
   assert.equal(view.dataset.stage,"fill");
   const submit=tab=>w.listeners.forEach(fn=>fn({["offerlySubmissionTab_"+tab]:{newValue:{jobId:"saved",applied:true}}},"session"));
   submit(2);
   assert.equal(view.dataset.stage,"fill");
   submit(1);
   assert.equal(view.dataset.stage,"connect");
   assert.equal(w.document.getElementById("submissionAction").hidden,true);
   w.document.getElementById("flowBack").click();
   assert.equal(view.dataset.stage,"details");
   assert.match(w.document.getElementById("flowBack").textContent,/Back to Connect/);
   w.document.getElementById("flowBack").click();
   assert.equal(view.dataset.stage,"connect");
 }finally{panels.forEach(w=>w.close());}
});

test("Workday watcher reports a visible confirmation once and ignores the submit control",async()=>{
 const {window:w}=new JSDOM('<button>Submit application</button><p hidden>You’ve already applied for this job.</p>',{
   url:"https://demo.wd5.myworkdayjobs.com/en-US/Careers/job/Dublin/Engineer_JR-1/apply/autofillWithResume",runScripts:"outside-only"});
 try{
   const calls=[];
   Object.defineProperty(w.HTMLElement.prototype,"innerText",{get(){return this.textContent;}});
   w.HTMLElement.prototype.checkVisibility=function(){return !this.hidden;};
   w.chrome={runtime:{sendMessage:async m=>{calls.push(m.type);return {ok:true};}}};
   w.eval(source("submission.js"));
   w.eval(source("submissionWatch.js"));
   assert.equal(calls.length,0);
   w.document.querySelector("p").hidden=false;
   await new Promise(r=>setTimeout(r,180));
   w.document.body.append(" ");
   await new Promise(r=>setTimeout(r,140));
   assert.deepEqual(calls,["OFFERLY_SUBMISSION_CONFIRMED"]);
 }finally{w.close();}
});

test("Workday country fills the US choice and verifies the closed selector",async()=>{
 const {window:w}=new JSDOM('<select aria-label="Country"><option value="">Choose</option><option value="US">United States of America</option><option value="UM">United States Minor Outlying Islands</option></select>',{url:"https://demo.wd5.myworkdayjobs.com",runScripts:"outside-only"});
 try{
  w.HTMLElement.prototype.getClientRects=()=>[{}];
  w.eval(source("controls.js"));
  const select=w.document.querySelector("select");
  let changes=0;
  select.addEventListener("change",()=>changes++);
  const result=await w.offerlyControls.fill({country:"USA"},n=>n.getAttribute("aria-label").toLowerCase(),()=>false);
  assert.equal(select.value,"US");
  assert.equal(select.selectedOptions[0].textContent,"United States of America");
  assert.equal(changes,1);
  assert.equal(result.changed.length,1);
 }finally{w.close();}
});

test("Workday unlinked country menu clicks the matching US option",async()=>{
 const {window:w}=new JSDOM('<button type="button" aria-label="Country" aria-haspopup="listbox" aria-expanded="false">Select One</button>',{url:"https://demo.wd5.myworkdayjobs.com",runScripts:"outside-only"});
 try{
  w.HTMLElement.prototype.getClientRects=()=>[{}];
  w.eval(source("controls.js"));
  const button=w.document.querySelector("button");
  let selected=0;
  button.onclick=()=>{
   button.setAttribute("aria-expanded","true");
   w.document.body.insertAdjacentHTML("beforeend",'<div role="listbox"><div role="option">United States Minor Outlying Islands</div><div role="option">United States of America</div></div>');
   w.document.querySelector('[role=listbox]').onclick=e=>{
    selected++;
    button.textContent=e.target.textContent;
    button.setAttribute("aria-expanded","false");
    e.currentTarget.remove();
   };
  };
  const result=await w.offerlyControls.fill({country:"US"},n=>n.getAttribute("aria-label").toLowerCase(),()=>false);
  assert.equal(button.textContent,"United States of America");
  assert.equal(selected,1);
  assert.equal(button.getAttribute("aria-expanded"),"false");
  assert.equal(result.changed.length,1);
 }finally{w.close();}
});

test("Workday work-history employer matches a unique saved job title",async()=>{
 const url="https://demo.wd5.myworkdayjobs.com/en-US/Careers/job/City/Engineer_R-1/apply";
 const {window:panel}=new JSDOM(source("sidepanel.html"),{url,runScripts:"outside-only"});
 const {window:site}=new JSDOM(`
 <section><h2>Work History 1</h2><label>Job Title<input value="Software Intern"></label><label>Company<input value="Existing employer"></label></section>
 <section><h2>Work History 2</h2><label>Job Title<input value="Transportation Intern"></label><label>Company<input></label></section>
 <section><h2>Work History 3</h2><label>Job Title<input value="Ambiguous"></label><label>Company<input></label></section>`,
 {url,runScripts:"outside-only"});
 try{
  site.HTMLElement.prototype.getClientRects=()=>[{}];
  site.HTMLElement.prototype.scrollIntoView=()=>{};
  Object.defineProperty(site.HTMLElement.prototype,"innerText",{get(){return this.textContent;}});
  panel.getValidSession=async()=>({user:{id:"demo"},access_token:"fake"});
  panel.fetch=async()=>Response.json([{profile_data:{experience:[
   {jobTitle:"Transportation Intern",company:"School District"},
   {jobTitle:"Software Intern",company:"Different employer"},
   {jobTitle:"Ambiguous",company:"First"}, {jobTitle:"Ambiguous",company:"Second"}
  ]}}]);
  panel.chrome={tabs:{query:async()=>[{id:1,url}]},scripting:{executeScript:async({files,func,args=[]})=>{
   if(files){files.forEach(file=>site.eval(source(file)));return [{documentId:"fixture"}];}
   return [{result:await site.eval("("+func.toString()+")")(...args)}];
  }}};
  panel.eval(source("profileAutofill.js"));
  const button=panel.document.getElementById("autofillBtn");
  button.click();
  for(let i=0;button.disabled&&i<150;i++)await new Promise(resolve=>setTimeout(resolve,20));
  const companies=[...site.document.querySelectorAll("section")].map(section=>section.querySelectorAll("input")[1].value);
  assert.deepEqual(companies,["Existing employer","School District",""]);
  assert.equal(site.offerlyFieldActions(0,true),true);
  assert.equal(site.document.querySelectorAll("section")[1].querySelectorAll("input")[1].value,"");
 }finally{panel.close();site.close();}
});

test("Amazon A to Z posting picks up the visible role, employer, and header location",async()=>{
 const {window:w}=new JSDOM('<main><h1>Software Development Engineer, Amazon Leo, Early Career - 2027 (US)</h1><p>Redmond, WA, USA</p><h2>Description</h2><p>Amazon is hiring engineers across many locations.</p></main>',{
   url:"https://atoz.amazon/jobs/job/10597803",runScripts:"outside-only"});
 w.eval(source("submission.js"));
 assert.deepEqual(JSON.parse(JSON.stringify(w.offerlySubmission.posting(w.document))),{
   role:"Software Development Engineer, Amazon Leo, Early Career - 2027 (US)",company:"Amazon",location:"Redmond, WA"
 });
});
