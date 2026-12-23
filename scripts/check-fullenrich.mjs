// Local one-result diagnostic. No retries, enrichment, storage or messaging.
import {createInterface} from "node:readline/promises";
import {recruiterFilters} from "../src/offerly-extension/recruiters.js";
const key=process.env.FULLENRICH_API_KEY?.trim();
delete process.env.FULLENRICH_API_KEY;
const rl=createInterface({input:process.stdin,output:process.stdout});
const clean=v=>String(v||"").replace(/[\x00-\x1f\x7f]/g," ").slice(0,150);
async function run(){
 if(!key)return console.log("Missing key. Use the hidden prompt.");
 // Fixed diagnostic fixture from the supplied Workday link and application screenshot.
 const posting=new URL("https://globalhr.wd5.myworkdayjobs.com/rec_rtx_ext_gateway/job/US-MD-ANNAPOLIS-906--2551-Riva-Rd--BLDG-906/Software-Engineer-New-Grad--Onsite-_01894343");
 const job={title:"Software Engineer New Grad (Onsite)",company_name:"RTX"};
 const domain="rtx.com";
 console.log("Annapolis, MD · Requisition",posting.pathname.split("_").at(-1));
 const titles=[...new Set([...recruiterFilters({role:job.title}),"Campus Recruiter","Recruiter","Talent Acquisition Specialist"])];
 console.log(clean(job.company_name),"·",clean(job.title),"\n",titles.join(", "));
 const consent=await rl.question("Search rtx.com for one recruiter (~0.25 credit)? Type yes to search or press Enter to cancel: ");
 if(consent.trim().toLowerCase()!=="yes")return console.log("Cancelled.");
 const response=await fetch("https://app.fullenrich.com/api/v2/people/search",{
   method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),
   headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
   body:JSON.stringify({limit:1,current_company_domains:[{value:domain,exact_match:true}],current_position_titles:titles.map(value=>({value}))})
 });
 console.log("FullEnrich HTTP",response.status);
 if(!response.ok)return console.log("Search failed. No retry.");
 const data=await response.json();
 if(!Array.isArray(data.people))return console.log("Unexpected response. Check the console before retrying.");
 console.log("Results:",data.people.length);
 const person=data.people[0];
 if(person)console.log("Possible match:",clean(person.full_name||[person.first_name,person.last_name].filter(Boolean).join(" "))||"Name unavailable","— verify employer and role before outreach.");
}
try{await run();}catch{console.log("Request interrupted. Check usage before retrying.");process.exitCode=1;}finally{rl.close();}
