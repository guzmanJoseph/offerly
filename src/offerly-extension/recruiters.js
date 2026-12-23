const normalize = value => String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");

export function recommend(contacts, job) {
  if (!normalize(job?.company)) return [];
  return contacts.flatMap(contact => {
    if (contact.status === "Archived" || normalize(contact.company) !== normalize(job.company)) return [];
    const reasons = ["Same company in your contacts"];
    let rank = 0;
    if (contact.last_contacted) {
      reasons.push("Last contacted " + contact.last_contacted);
      rank += 4;
    }
    if (["Connected","Referred"].includes(contact.status)) rank += 4;
    if (/recruit|talent acquisition/i.test([contact.role,contact.relationship_type].join(" "))) {
      reasons.push("Possible recruiting contact");
      rank += 2;
    }
    const words = normalize(contact.role).split(/\W+/);
    if (normalize(job.role).split(/\W+/).some(w => w.length > 4 && words.includes(w))) {
      reasons.push("Similar role wording");
      rank++;
    }
    return [{contact, reasons, rank}];
  }).sort((a,b) => b.rank - a.rank || String(b.contact.last_contacted || "").localeCompare(a.contact.last_contacted || ""));
}

/** @type {Array<[string, RegExp]>} */
const specialties = [
  ["security",/\b(cybersecurity|security|infosec)\b/i],
  ["product",/\bproduct (management|manager|design|recruiting|recruiter)\b/i],
  ["engineering",/\b(software|technical|technology|engineering|developer|devops|data science|machine learning)\b/i],
  ["media",/\b(editorial|journalism|media|newsroom|reporter)\b/i],
  ["marketing",/\b(marketing|creative|brand|advertising|communications)\b/i],
  ["finance",/\b(banking|investment|finance|financial|accounting)\b/i],
  ["healthcare",/\b(healthcare|medical|clinical|nursing)\b/i]
];

export function recruiterMatches(contacts, job) {
  const title=normalize(job?.role);
  const early=/\b(intern(ship)?|new grad(uate)?|entry.level|co.op|junior)\b/i.test(title);
  const senior=/\b(staff|principal|lead|senior|experienced)\b/i.test(title);
  const focus=specialties.find(([,pattern])=>pattern.test(title));
  const seen = new Set();
  return recommend(contacts,job).filter(({contact:c}) =>
    !c.opt_out && !c.suppressed && !/opted out|do not contact/i.test(c.status)
  ).map(({contact:c,reasons,rank}) => {
    const recruiter = /recruit|talent acquisition/i.test([c.role,c.relationship_type].join(" "));
    rank+=30;
    if(recruiter && focus && focus[1].test(c.role)){
      reasons.push("Recruits in "+focus[0]);
      rank+=25;
    }
    if(senior && /experienced|senior hiring|executive search/i.test(c.role)){
      reasons.push("Experienced hiring");
      rank+=20;
    }
    if (early && /campus|university|early.career|graduate recruiting/i.test(c.role)) {
      reasons.push("Early-career focus");
      rank += 20;
    }
    if (normalize(c.location) && normalize(c.location) === normalize(job.location)) {
      reasons.push("Same location");
      rank += 10;
    }
    return {contact:c,reasons,recruiter,rank:rank+(recruiter?100:0)};
  }).sort((a,b)=>b.rank-a.rank).filter(({contact:c})=>{
    const key = normalize(c.email) || normalize(c.linkedin_url) || c.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0,3);
}


export function recruiterFilters(job){
  const title=normalize(job.role);
  const focus=specialties.find(([,pattern])=>pattern.test(title))||
    specialties.find(([,pattern])=>pattern.test(job.connect_posting?.description||""));
  const specialty=focus?.[0]==="engineering"?"Technical":focus?.[0];
  return [
    ...(/\b(intern(ship)?|new grad(uate)?|entry.level|co.op|junior)\b/i.test(title)?["University Recruiter","Early Careers Recruiter"]:[]),
    ...(specialty?[specialty[0].toUpperCase()+specialty.slice(1)+" Recruiter"]:[]),
    "Talent Acquisition Partner"
  ];
}
