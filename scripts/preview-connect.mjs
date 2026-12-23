// Local fixture only. No external services, credentials or persistent state.
import {readFileSync} from "node:fs";
import {writeFileSync} from "node:fs";
import {followUpDate} from "../src/lib/connect.js";
const source=file=>readFileSync(new URL("../src/"+file,import.meta.url),"utf8");
const page=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Offerly Connect · Local preview</title>
<style>:root{color-scheme:light dark}body{max-width:540px;margin:5vh auto;padding:16px;background:light-dark(#f4f6fa,#101115);font:15px system-ui}button{cursor:pointer;padding:9px;border-radius:12px} ${source("offerly-extension/connect.css")}</style>
<small>LOCAL PREVIEW · Synthetic data · Reload to reset</small>
<h2>Software Engineering Intern</h2><p>Example Labs · Boston</p>
<button id="start">Simulate confirmed application</button> <button id="theme">Switch theme</button>
<p id="log" role="status">Saved · No outreach yet</p><section id="panel"></section>
<script>
${source("offerly-extension/connectPanel.js").replaceAll("export function","function")}
${followUpDate.toString()}
const get=id=>document.getElementById(id);
get("theme").onclick=()=>document.documentElement.style.colorScheme=(getComputedStyle(document.documentElement).colorScheme==="dark"||getComputedStyle(document.documentElement).colorScheme==="light dark"&&matchMedia("(prefers-color-scheme:dark)").matches)?"light":"dark";
const matches=["Sam Example","Alex Sample","Taylor Demo"].map((name,i)=>({
 person_key:String(i),position:i+1,previous:i===2,history:[],outreach:{},drafts:i?{}:{subject:"Engineering internship at Example Labs",Introduction:"Hi Sam, I applied for the Software Engineering Intern role at Example Labs. I recently built a campus scheduling app. Could you point me to the team handling internship recruitment?",LinkedIn:"Hi Sam, I applied for the engineering internship at Example Labs and would love to connect."},
 person:{name,role:["Campus Technical Recruiter","Engineering Recruiter","Talent Partner"][i],company:"Example Labs",source:"Simulated provider",reasons:["Employer match",i?"Recruiting":"Early career"],canReveal:!!i,email:i?"":"sam@example.invalid",verification:i?"Not revealed":"Simulated status"}
}));
let generation=0;
async function call({action,person,kind,subject,message,date,confirmed}){
 const row=matches[person];
 if(action==="generate")return {draft:{subject:kind+" · Example Labs",[kind]:"Hi "+row.person.name.split(" ")[0]+", this is sample "+kind+" draft "+(++generation)+" for the Software Engineering Intern role."}};
 if(action==="saveDraft")Object.assign(row.drafts,{[kind]:message,[kind+"Subject"]:subject});
 if(action==="reveal")Object.assign(row.person,{canReveal:false,email:"demo"+person+"@example.invalid",verification:"Simulated status"});
 if(action==="saveContact")row.contact_id="test"+person;
 if(action==="contacted"&&confirmed)Object.assign(row.outreach,{contacted_at:new Date(),remind_on:date});
 if(action==="reminder")row.outreach.remind_on=date;
 if(action==="reply")Object.assign(row.outreach,{replied_at:new Date(),remind_on:null});
 if(action==="interview")row.outreach.interviewed_at=new Date();
 if(["contacted","reply","interview","reminder"].includes(action))row.history.push({event:action,occurred_at:new Date()});
 get("log").textContent="Applied · "+matches.filter(r=>r.contact_id).length+" contacts saved · "+matches.filter(r=>r.outreach.contacted_at).length+" contacted";
 return {matches,external:true,ai:true,focus:"Technical",level:"Early career",notice:"Simulated actions only. No credits used. Composer links are intercepted."};
}
document.addEventListener("click",e=>{const a=e.target.closest("a");if(a){e.preventDefault();get("log").textContent="Preview only · "+a.textContent+" · No message sent";}},true);
get("start").onclick=()=>{get("start").disabled=true;mountConnect(get("panel"),call,followUpDate);};
</script>`;
writeFileSync("offerly-preview.html",page);
