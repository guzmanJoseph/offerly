// Local diagnostic. No addresses, API keys or results written to disk.
import {createInterface} from "node:readline/promises";
import {setTimeout as wait} from "node:timers/promises";
const key=process.env.FULLENRICH_API_KEY?.trim();
delete process.env.FULLENRICH_API_KEY;
const rl=createInterface({input:process.stdin,output:process.stdout});
async function request(path,body){
 const res=await fetch("https://app.fullenrich.com/api/v2/contact/enrich/bulk"+path,{
  redirect:"error",signal:AbortSignal.timeout(15000),headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
  method:body?"POST":"GET",body:body?JSON.stringify(body):undefined});
 if(!res.ok){console.log("FullEnrich HTTP",res.status);throw Error();}
 return res.json();
}
async function main(){
 if(!key)return console.log("Missing key.");
 let id=process.argv[2];
 if(id==="--resume")id=(await rl.question("Paste the previous request ID: ")).trim();
 else if(!id){
  const name=(await rl.question("Full name from RTX search: ")).trim().split(/\s+/);
  if(name.length!==2)return console.log("Expected first and last name. No request.");
  const url=(await rl.question("Matching LinkedIn profile URL (optional, Enter to skip): ")).trim();
  if(url&&!/^https:\/\/(www\.)?linkedin\.com\/in\/[\w%-]+\/?$/i.test(url))return console.log("Invalid profile link. No request.");
  if((await rl.question("Look up one RTX work email (~1 credit)? Type yes: ")).trim().toLowerCase()!=="yes")return;
  const [first_name,last_name]=name;
  const result=await request("",{name:"Offerly RTX test",data:[{first_name,last_name,domain:"rtx.com",company_name:"RTX",...(url?{linkedin_url:url}:{}),enrich_fields:["contact.work_emails"]}]});
  id=result.enrichment_id;
 }
 if(!/^[a-f0-9-]{36}$/i.test(id||""))return console.log("Check FullEnrich before retrying.");
 console.log("Resume without a new lookup using request ID",id);
 for(let i=0;i<12;i++){
  if(i)await wait(5000);
  const response=await request("/"+id);
  if(response.status!=="FINISHED"){
   if(["FAILED","CANCELED","CANCELLED"].includes(response.status))return console.log("Lookup stopped.");
   continue;
  }
  const row=response.data?.[0],current=row?.profile?.employment?.current;
  if(!Array.isArray(response.data)||response.data.length!==1||!row)return console.log("Unexpected result count. Address withheld.");
  const info=row.contact_info;
  if(!info||!("most_probable_work_email" in info||"work_emails" in info))return console.log("Work email fields missing from response. Check the FullEnrich result.");
  const entries=[info.most_probable_work_email,...(Array.isArray(info.work_emails)?info.work_emails:[])].filter(Boolean);
  if(!entries.length)return console.log("FullEnrich returned no work email.");
  const valid=entries.filter(x=>typeof x.email==="string"&&/^[-\w.+]+@[\w.-]+$/i.test(x.email));
  if(!valid.length)return console.log("Unrecognized work email format. Address withheld.");
  const work=valid.find(x=>/@rtx\.com$/i.test(x.email))
    ?? valid.find(x=>/@raytheon\.com$/i.test(x.email)&&x.status==="DELIVERABLE");
  if(!work){
   const summaries=new Set(valid.map(x=>x.email.split("@")[1].toLowerCase()+" · "+String(x.status||"Unknown").replace(/[^a-z_ -]/gi,"").slice(0,40)));
   for(const summary of summaries)console.log("Work domain · provider status",summary);
   const employer=current?.company?.domain;
   console.log("Current employer domain",typeof employer==="string"&&/^[a-z0-9.-]+$/i.test(employer)?employer:"unavailable");
   console.log("Recruiting title",current?.title?(/recruit|talent acquisition/i.test(current.title)?"yes":"unconfirmed"):"unavailable");
   return console.log("No RTX domain or deliverable Raytheon address. Address withheld.");
  }
  if(!current)return console.log("RTX address found, but current recruiter role unavailable. Address withheld.");
  if(current&&(!/^(www\.)?rtx\.com$/i.test(current.company?.domain)||current.is_current===false||!/recruit|talent acquisition/i.test(current.title)))return console.log("Employer or recruiting role unconfirmed. Address withheld.");
  const normalize=value=>typeof value==="string"?value.trim().replace(/\s+/g," ").toLowerCase():"";
  const fullName=person=>normalize(person?.first_name)&&normalize(person?.last_name)
    ? normalize(person.first_name)+" "+normalize(person.last_name) : "";
  const expected=fullName(row.input);
  const actual=normalize(row.profile.full_name)||fullName(row.profile);
  if(!expected||expected!==actual)return console.log("Profile name missing or mismatched. Address withheld.");
  console.log(current?String(current.title).replace(/[^\w ,.-]/g,""):"Role unavailable. Verify identity and role independently before use.");
  console.log("Work email",work.email,"· Provider status",String(work.status||"Unknown").replace(/[^a-z_ -]/gi,""));
  return;
 }
 console.log("Pending. Resume using the request ID.");
}
try{await main();}catch{console.log("Request interrupted. Check FullEnrich before retrying.");process.exitCode=1;}finally{rl.close();}
