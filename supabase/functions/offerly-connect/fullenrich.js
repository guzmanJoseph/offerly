import {employerDomain} from "./core.js";
const normalize = value => typeof value === "string" ? value.trim().toLowerCase().replace(/\s+/g," ") : "";
const domain = value => normalize(value).replace(/^www\./,"");
const nameOf = p => p?.full_name || [p?.first_name,p?.last_name].filter(Boolean).join(" ");
const recruiter = (profile,job) => {
  const role = profile?.employment?.current;
  return role && role.is_current !== false && domain(role.company?.domain) === job.domain &&
    /\b(recruiter|recruiting|recruitment|talent acquisition)\b/i.test(role.title) ? role.title : "";
};
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export function fullenrich(key,send=fetch,pause=()=>new Promise(resolve=>setTimeout(resolve,2000))){
  async function request(path,body){
    if(!key)throw Error("Missing key");
    const response=await send("https://app.fullenrich.com/api/v2/"+path,{
      method:body?"POST":"GET",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
      body:JSON.stringify(body),signal:AbortSignal.timeout(12000),redirect:"error"
    });
    if(!response.ok)throw Object.assign(Error("FullEnrich unavailable"),{status:response.status});
    return response.json();
  }
  const endpoint="contact/enrich/bulk";
  return {
    async search(job){
      if(!job.domain&&!job.company)throw Error("Missing employer");
      const specialized={
        Technical:["Technical Recruiter","Engineering Recruiter","Technology Recruiter","Software Recruiter","Engineering Talent Acquisition"],
        Product:["Product Recruiter","Product Talent Acquisition"],
        Cybersecurity:["Cybersecurity Recruiter","Security Recruiter"],
        Marketing:["Marketing Recruiter","Creative Recruiter"],
        Finance:["Finance Recruiter","Accounting Recruiter"],
        Healthcare:["Healthcare Recruiter","Clinical Recruiter"],
        Editorial:["Editorial Recruiter","Media Recruiter"]
      };
      const titles=specialized[job.focus]||["Recruiter","Talent Acquisition Partner","Talent Acquisition Specialist"];
      const filter=job.domain?{current_company_domains:[{value:job.domain,exact_match:true}]}:
        {current_company_names:[{value:job.company,exact_match:true}]};
      const result=await request("people/search",{limit:1,...filter,
        current_position_titles:titles.map(value=>({value}))});
      if(!Array.isArray(result.people))throw Error("Missing people");
      const p=result.people[0];
      const employer=p?.employment?.current?.company;
      if(!job.domain){
        if(normalize(employer?.name)!==normalize(job.company))return [];
        const resolved=employerDomain(employer.domain,job.company,true);
        if(!resolved)return [];
        job={...job,domain:resolved};
      }
      const role=recruiter(p,job);
      const name=String(nameOf(p)).trim();
      if(!role||!name.includes(" ")||name.includes("*"))return [];
      const linkedin=p.linkedin_url||p.social_profiles?.professional_network?.url||"";
      return [{key:"fullenrich:"+job.domain+":"+normalize(name),name,role,company:job.company,domain:job.domain,
        source:"FullEnrich",masked:false,canReveal:true,email:"",verification:"Work email unchecked",
        linkedin:/^https:\/\/(www\.)?linkedin\.com\/in\/[\w%-]+\/?$/i.test(linkedin)?linkedin:""}];
    },
    async start(job,p){
      const [first_name,...rest]=p.name.split(/\s+/);
      const result=await request(endpoint,{name:"Offerly Connect",data:[{first_name,last_name:rest.join(" "),
        company_name:job.company,domain:job.domain,...(p.linkedin?{linkedin_url:p.linkedin}:{}),enrich_fields:["contact.work_emails"]}]});
      if(!uuid.test(result.enrichment_id))throw Error("Invalid lookup");
      return result.enrichment_id;
    },
    async resume(job,p,id,attempts=6){
      if(!uuid.test(id))throw Error("Invalid lookup");
      for(let i=0;i<attempts;i++){
        if(i)await pause();
        const result=await request(endpoint+"/"+id);
        if(["FAILED","CANCELED","CANCELLED"].includes(result.status))return null;
        if(result.status!=="FINISHED")continue;
        const row=result.data?.length===1?result.data[0]:null;
        const role=recruiter(row?.profile,job);
        if(!role||normalize(nameOf(row.profile))!==normalize(p.name)||normalize(nameOf(row.input))!==normalize(p.name))return null;
        const info=row.contact_info;
        const options=[info?.most_probable_work_email,...(info?.work_emails||[])].filter(x=>
          x?.status==="DELIVERABLE"&&/^[\w.+-]+@[a-z0-9.-]+$/i.test(x.email));
        const match=options.find(x=>x.email.split("@")[1].toLowerCase()===job.domain)||
          (job.domain==="rtx.com"&&options.find(x=>/@raytheon\.com$/i.test(x.email)));
        return match?{...p,role,email:match.email,verification:"Deliverable",canReveal:false}:null;
      }
      return undefined;
    }
  };
}
