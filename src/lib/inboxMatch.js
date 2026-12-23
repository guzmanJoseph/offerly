function words(value) {
  return (value || "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu," ").trim();
}

export function matchApplication(mail, jobs) {
  const current = mail.preview.split(/\n(?:On .+wrote:|From:|>|-+Original Message)/i)[0];
  const fields = [mail.subject,current].map(value=>" "+words(value)+" ");
  const mentions = phrase => phrase.length >= 2 && fields.some(f=>f.includes(" "+phrase+" "));
  const candidates = jobs.filter(job=>{
    const company = words(job.company).replace(/(?: (?:inc|llc|ltd|corporation|corp|limited))+$/,"");
    const role = words(job.role);
    return mentions(company) && mentions(role) && company !== role;
  });
  return candidates.length === 1 ? candidates[0] : null;
}

export function gmailFilter(sender) {
  const email = sender.trim();
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)
    ? 'from:('+email+') subject:{"application" "interview" "assessment" "offer" "next steps" "candidate"}'
    : "";
}
