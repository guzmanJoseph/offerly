export {recommend,recruiterMatches} from "../offerly-extension/recruiters.js";

export function searches(job, school = "") {
  if (!job?.company?.trim()) return [];
  const people = "https://www.linkedin.com/search/results/people/?keywords=";
  const web = "https://www.google.com/search?q=";
  return [
    ["Recruiters",people,job.role,"recruiter"],
    ["Talent acquisition",people,"talent acquisition",job.location],
    ["Early careers",people,"university recruiter"],
    ["Employees",people,job.role,job.location],
    ...(school.trim() ? [["Alumni",people,school.trim(),"alumni"]] : []),
    ["Careers page",web,"official careers"],
    ["Campus programs",web,"campus recruiting programs"],
    ["Events",web,"recruiting events",job.location],
  ].map(([label,base,...terms]) => ({label,href:base+encodeURIComponent([job.company,...terms].filter(Boolean).join(" "))}));
}

export const prompts = {
  "LinkedIn request":"Would you be open to connecting here?",
  "Direct message":"Could you share what your team looks for in applicants?",
  "Recruiter introduction":"Could you point me toward the right recruiting channel?",
  "Alumni introduction":"Would you be open to sharing your path into the field?",
  "Informational interview":"Would you have fifteen minutes to talk about your work?",
  "Referral request":"If you feel comfortable, could we discuss whether a referral would make sense?",
  "Career fair follow-up":"Could you share any next steps for career fair applicants?",
  "After applying":"Is there any additional information that would help with my application?",
  "Interview thanks":"Thank you for taking the time to interview me.",
  "Follow-up":"Is there any news on the timeline?",
  "Reconnect":"Would you be open to catching up?"
};

export function introduction(job,contact,type,tone,detail) {
  const greeting = {Professional:"Hello",Friendly:"Hi",Casual:"Hey",Confident:"Hello",Concise:"Hi"}[tone];
  const action = type==="After applying" && job.status==="Applied" ? "I recently applied for" : "I’m interested in";
  const intro = action+" the "+job.role+" position at "+job.company+".";
  const context=detail.trim();
  return [greeting+" "+contact.name+",", intro,context,prompts[type]].filter(Boolean).join(type==="LinkedIn request"?" ":"\n\n");
}

export function followUpDate(start = new Date()) {
  const date = new Date(start);
  for (let remaining=5;remaining;) {
    date.setDate(date.getDate()+1);
    if (date.getDay()%6) remaining--;
  }
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
}
