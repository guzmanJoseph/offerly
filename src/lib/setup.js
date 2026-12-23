export const stages = ["College student","Recent graduate","Entry-level professional","Experienced professional","Career changer","Returning to the workforce","Other"];
export const opportunities = ["Internships","Co-ops","New graduate positions","Full-time positions","Part-time positions","Contract positions","Rotational programs","Apprenticeships"];
export const services = ["Autofill job applications","Automatically track submitted applications","Find relevant recruiters","Generate recruiter outreach","Generate cover letters","Answer application questions","Import application email updates","Remind me to follow up","Prepare me for interviews","Provide personalized career coaching"];
export const styles = ["Professional and polished","Friendly and conversational","Confident and direct","Concise and straightforward","Match my writing style"];
export const categories = {
  "Software Engineering":["Software Engineer","Frontend Engineer","Backend Engineer","Mobile Developer"],
  "Information Technology":["IT Analyst","Systems Administrator"],
  Cybersecurity:["Security Engineer","Security Analyst"],
  "Data Science":["Data Scientist","Data Analyst"],
  "Artificial Intelligence":["Machine Learning Engineer","AI Researcher"],
  "Product Management":["Product Manager","Associate Product Manager"],
  Finance:["Financial Analyst","FP&A Analyst"],
  "Investment Banking":["Investment Banking Analyst","Investment Banking Associate"],
  Accounting:["Accountant","Auditor"],
  Marketing:["Marketing Specialist","Growth Marketer"],
  "Social Media":["Social Media Manager","Content Creator"],
  "Public Relations":["Publicist","PR Coordinator"],
  Communications:["Communications Specialist","Copywriter"],
  Journalism:["Reporter","Editor"],
  Sales:["Account Executive","Sales Development Representative"],
  Consulting:["Management Consultant","Technology Consultant"],
  "Business Operations":["Operations Analyst","Business Analyst"],
  Healthcare:["Registered Nurse","Clinical Coordinator"],
  "Mechanical Engineering":["Mechanical Engineer","Manufacturing Engineer"],
  "Electrical Engineering":["Electrical Engineer","Hardware Engineer"],
  "Civil Engineering":["Civil Engineer","Structural Engineer"],
  "Human Resources":["HR Generalist","Recruiter"],
  Design:["Product Designer","UX Researcher"],
  Legal:["Paralegal","Attorney"],
  Education:["Teacher","Instructional Designer"],Other:[]
};
export const normalize = value=>String(value??"").trim().toLowerCase().replace(/\s+/g," ");
export function rolesOf(value) {
  const roles=new Map();
  for(const item of String(value||"").split(/[,;\n]/)) {
    const key=normalize(item);
    if(!key || roles.has(key)) continue;
    for(const [category,titles] of Object.entries(categories)) {
      const title=[category,...titles].find(t=>normalize(t)===key);
      if(title){roles.set(key,{key,title,category});break;}
    }
    if(!roles.has(key)) roles.set(key,{key,title:item.trim(),category:"Other"});
  }
  return [...roles.values()];
}
const keys={education:["school","degree","degreeType","startDate","endDate"],experience:["company","jobTitle","startDate","endDate"],projects:["name","description"]};
export function mergeResume(current,incoming) {
  const next={...current};
  for(const [key,value] of Object.entries(incoming)){
    if(Object.hasOwn(keys,key) && Array.isArray(value)){
      const entries=[...(current[key]||[])];
      const signature=row=>keys[key].map(k=>normalize(row[k])).join("|");
      for(const row of value){
        if(!row || !keys[key].some(k=>normalize(row[k]))) continue;
        if(!entries.some(old=>signature(old)===signature(row))) entries.push(row);
      }
      next[key]=entries;
    } else if(typeof value==="string" && value.trim() && !normalize(current[key])) next[key]=value.trim();
  }
  return next;
}
export function finishProfile(profile) {
  const roles=rolesOf(profile.preferredJobTitles);
  return {...profile,targetRoles:roles,preferredJobTitles:roles.map(r=>r.title).join(", "),setupComplete:true};
}

// Save only changed sections. A later edit outside setup wins on conflict.
export function setupDraft(base, values, step) {
  const changes = {};
  const original = {};
  for (const [key, value] of Object.entries(values)) {
    if (key === "setupDraft" || JSON.stringify(value) === JSON.stringify(base[key])) continue;
    changes[key] = value;
    original[key] = base[key] ?? null;
  }
  return {step, changes, original};
}

export function resumeSetup(base) {
  const draft = base.setupDraft;
  const result = {...base, setupDraft: undefined};
  for (const [key, value] of Object.entries(draft?.changes || {})) {
    if (JSON.stringify(base[key] ?? null) === JSON.stringify(draft.original?.[key])) result[key] = value;
  }
  return result;
}
