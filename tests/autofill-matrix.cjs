// Synthetic only. Execute the real panel listener and injected scripts in separate DOMs.
const {JSDOM}=require("jsdom");
const fs=require("node:fs");
const path=require("node:path");
const source=name=>fs.readFileSync(path.join(__dirname,"../src/offerly-extension",name),"utf8");
const platforms=[
  ["Greenhouse","job-boards.greenhouse.io/demo/jobs/123",["First Name","Last Name","Phone","LinkedIn Profile"]],
  ["Workday","demo.wd5.myworkdayjobs.com/en-US/Careers/job/Boston/Developer_R-1/apply",["Given Name","Family Name","Phone Number","LinkedIn URL"]],
  ["Oracle","demo.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/123/apply/section/3",["First Name","Last Name","Mobile Phone Number","LinkedIn"]],
  ["Avature","demo.avature.net/careers/Register?jobId=123",["First Name","Last Name","Mobile phone number","LinkedIn profile URL"]],
  ["Lever","jobs.lever.co/demo/example/apply",["First name","Last name","Phone","LinkedIn URL"]],
  ["Ashby","jobs.ashbyhq.com/demo/example/application",["First Name","Last Name","Mobile Number","LinkedIn"]],
  ["Custom","example.test/apply",["Legal First Name","Surname","Telephone Number","LinkedIn Profile"]]
];
const profile={firstName:"Avery",lastName:"Example",email:"avery@example.test",phone:"2025550111",
  addressLine1:"123 Example Road",addressLine2:"Unit 2",city:"Boston",state:"Massachusetts",postalCode:"02110",
  linkedin:"https://example.test/network",github:"https://example.test/code",website:"https://example.test/site",
  skills:"Illustration, analytics",experience:[{company:"Older",jobTitle:"Earlier",endDate:"05/2023"},{company:"Example",jobTitle:"Associate",endDate:"Present"}],
  education:[{school:"Example University",degree:"Statistics",degreeType:"Bachelor"}]};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function scenario([platform,url,names],variant){
 const options={url:"https://"+url,runScripts:"outside-only"};
 const {window:panel}=new JSDOM(source("sidepanel.html"),options);
 const {window:site}=new JSDOM("<form></form>",options);
 const doc=site.document;
 const failures=[];
 const checks=[];
 const form=doc.querySelector("form");
 function add(label,name,expected,protect=false,type="text",initial=""){
   const id="f"+checks.length;
   const labelTag=variant==="linked"?'<label for="'+id+'">'+label+' *</label>':'<span id="label'+id+'">'+label+'</span>';
   const aria=variant==="linked"?"":' aria-labelledby="label'+id+'"';
   form.insertAdjacentHTML("beforeend",labelTag+'<input type="'+type+'" id="'+id+'"'+aria+'>');
   doc.getElementById(id).value=initial;
   checks.push({id,name,expected,protect});
 }
 const fields={firstName:names[0],lastName:names[1],phone:names[2],linkedin:names[3],email:"Email",
  addressLine1:platform==="Avature"?"Home Address":"Address Line 1",addressLine2:"Address Line 2",
  city:"City",state:"State",postalCode:"Postal Code",github:"GitHub URL",website:"Website",
  skills:"Skills",recentCompany:"Most Recent Employer",recentTitle:"Most Recent Position Title",
  school:"School",major:"Field of Study",degreeType:"Degree"};
 for(const [key,label] of Object.entries(fields)){
   const employment={recentCompany:"Example",recentTitle:"Associate"};
   const expected=key==="major"?profile.education[0].degree:employment[key]??profile[key]??profile.education[0][key];
   add(label,key,expected,false,key==="email"?"email":key==="phone"?"tel":"text");
 }
 add("Email","existing email","edited@example.test",true,"email","edited@example.test");
 add("Citizenship","citizenship","",true);
 add("Disability","demographics","",true);
 add("Home phone number","home phone","",true,"tel");
 add("Reference email","reference","",true);
 add("Home Address","hidden address","",true,"hidden");
 form.insertAdjacentHTML("beforeend",'<button type="submit">Submit</button>');
 form.onsubmit=e=>{e.preventDefault();failures.push("unexpected submission");};
 try{
   site.HTMLElement.prototype.getClientRects=function(){return this.type==="hidden"?[]:[{}];};
   site.HTMLElement.prototype.checkVisibility=()=>true;
   panel.getValidSession=async()=>({user:{id:"fixture"},access_token:"fixture"});
   panel.fetch=async url=>{
     if(!new URL(url).pathname.endsWith("/autofill_profiles"))throw Error("Unexpected service request");
     return Response.json([{profile_data:profile}]);
   };
   panel.chrome={tabs:{query:async()=>[{id:1,url:options.url}]},scripting:{executeScript:async({files,func,args=[]})=>{
     if(files){files.forEach(file=>site.eval(source(file)));return [{documentId:"fixture"}];}
     return [{result:await site.eval("("+func.toString()+")")(...args)}];
   }}};
   panel.document.getElementById("replaceWorkday").checked=false;
   panel.eval(source("profileAutofill.js"));
   const button=panel.document.getElementById("autofillBtn");
   button.click();
   for(let i=0;button.disabled&&i<400;i++)await sleep(25);
   if(button.disabled)failures.push("timeout");
   await sleep(100);
   let filled=0,kept=0;
   for(const check of checks){
     if(doc.getElementById(check.id)?.value!==check.expected)failures.push(check.name);
     else if(check.protect)kept++;
     else filled++;
   }
   const total=Object.keys(fields).length;
   return {platform,variant,filled,total,kept,protected:checks.length-total,failures};
 } finally {panel.close();site.close();}
}
async function run(){
 const rows=await Promise.all(platforms.map(async config=>{
   const results=await Promise.all(["linked","aria"].map(v=>scenario(config,v)));
   const sum=key=>results.reduce((n,r)=>n+r[key],0);
   return {platform:config[0],filled:sum("filled"),expected:sum("total"),preserved:sum("kept"),protected:sum("protected"),
     failures:results.flatMap(r=>r.failures.map(f=>r.variant+" / "+f))};
 }));
 console.log("Synthetic contact and education fields · no live site access");
 console.table(rows.map(r=>({Platform:r.platform,"Correct fills":r.filled+"/"+r.expected,"Left untouched":r.preserved+"/"+r.protected,Failures:r.failures.length})));
 const dir=path.join(__dirname,"../coverage");
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,"autofill.json"),JSON.stringify({synthetic:true,rows},null,2)+"\n");
 for(const row of rows)if(row.failures.length){
   console.error(row.platform,row.failures.join(", "));
   process.exitCode=1;
 }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
