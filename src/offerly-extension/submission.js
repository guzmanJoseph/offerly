// Shared by the MV3 worker and its isolated content script.
globalThis.offerlySubmission = {
  async enabled(request,owner,feature="Automatically track submitted applications") {
    if (!owner) return false;
    try {
      const query=new URLSearchParams({
        user_id:"eq."+owner,select:"user_id,preferences:profile_data->assistantPreferences",limit:"1"
      });
      const [row]=await request("autofill_profiles?"+query);
      return row?.user_id===owner && Array.isArray(row.preferences) && row.preferences.includes(feature);
    } catch { return false; }
  },
  identity(value) {
    try {
      const url = new URL(value);
      if (url.username || url.password || url.protocol !== "https:" || url.port) return null;
      if (/^[\w-]+\.wd\d+\.myworkdayjobs\.com$/.test(url.hostname)) {
        const job = url.pathname.match(/^\/(?:[a-z]{2}-[A-Z]{2}\/)?([\w-]+)\/job\/(?:[^/]+\/)?[^/]+_([\w-]+)(?:\/apply(?:\/.*)?|\/)?$/);
        return job ? [url.hostname,job[1],job[2]].join("/") : null;
      }
      if(["jobs.lever.co","jobs.eu.lever.co"].includes(url.hostname)){
        const lever=url.pathname.match(/^\/([\w-]+)\/([a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12})(?:\/(?:apply|thanks|confirmation))?\/?$/i);
        return lever ? [url.hostname,lever[1],lever[2]].join("/") : null;
      }
      if(url.hostname.endsWith(".oraclecloud.com")){
        const oracle=url.pathname.match(/^\/hcmUI\/CandidateExperience\/[\w-]+\/sites\/([\w-]+)\/job\/(\d+)(?:\/apply(?:\/.*)?|\/)?$/i);
        return oracle ? [url.hostname,oracle[1],oracle[2]].join("/") : null;
      }
      const greenhouse = /^(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io$/.test(url.hostname);
      const match = greenhouse
        ? url.pathname.match(/^\/([\w-]+)\/jobs\/(\d+)(?:\/|$)/)
        : url.hostname === "jobs.ashbyhq.com" &&
          url.pathname.match(/^\/([\w-]+)\/([a-f0-9-]{36})(?:\/|$)/i);
      return match ? [url.hostname,match[1],match[2]].join("/") : null;
    } catch { return null; }
  },
  candidateHome(value, identity) {
    try {
      const url=new URL(value);
      const [host,site]=String(identity||"").split("/");
      const path=url.pathname.match(/^\/(?:[a-z]{2}-[A-Z]{2}\/)?([\w-]+)\/userHome\/?$/i);
      return url.protocol==="https:" && !url.username && !url.password && !url.port &&
        /^[\w-]+\.wd\d+\.myworkdayjobs\.com$/.test(host) && url.hostname===host && path?.[1]===site;
    } catch { return false; }
  },
  canonical(value) {
    const url=new URL(value);
    url.hash="";
    if (globalThis.offerlySubmission.identity(value)) {
      url.search="";
      if(url.hostname.endsWith(".oraclecloud.com"))url.pathname=url.pathname.replace(/\/apply(?:\/.*)?$/,"");
      if(url.hostname.endsWith(".greenhouse.io"))url.pathname=url.pathname.replace(/(\/jobs\/\d+)\/.*$/,"$1");
      const base=url.hostname.endsWith(".myworkdayjobs.com") ? /(_[\w-]+)\/apply(?:\/.*)?$/ : /(\/[a-f0-9-]+)\/(?:application|apply|thanks|confirmation)(?:\/.*)?$/i;
      url.pathname=url.pathname.replace(base,"$1").replace(/\/$/,"");
    } else {
      for (const key of [...url.searchParams.keys()]) {
        if (/^(utm_|gclid$|fbclid$)/i.test(key)) url.searchParams.delete(key);
      }
    }
    return url.href;
  },
  companyName(value, pageUrl) {
    const name=typeof value==="string"?value.trim():"";
    try {
      const url=new URL(pageUrl);
      const tenant=url.hostname.match(/^([a-z0-9-]+)\.wd\d+\.myworkdayjobs\.com$/i)?.[1];
      const match=name.match(/^\d{2,}\s+(.+)$/);
      if(tenant&&match){
        const first=match[1].match(/^[a-z][a-z0-9-]*/i)?.[0]?.toLowerCase();
        if(first&&first.replace(/-/g,"")===tenant.toLowerCase().replace(/-/g,""))return match[1];
      }
    } catch { /* preserve the source name */ }
    return name;
  },
  metadata(root){
    const text=(node)=>node?.textContent?.replace(/\s+/g," ").trim().slice(0,12000)||"";
    const section=root.querySelector('[data-automation-id="jobPostingDescription"],[itemprop="description"],#job-description,.job-description,.posting-description');
    const description=section&&!section.closest("form")&&!section.querySelector("input,textarea,select,[contenteditable]")?text(section):"";
    const jobs=[];
    for(const script of root.querySelectorAll('script[type="application/ld+json"]')){
      if(script.textContent.length>150000)continue;
      try{
        const parsed=JSON.parse(script.textContent);
        jobs.push(...[].concat(parsed?.["@graph"]||parsed).filter(j=>j?.["@type"]==="JobPosting"));
      }catch{continue;}
    }
    if(jobs.length!==1){
      const website=root.querySelector('a[itemprop="sameAs"],a[data-automation-id="companyWebsite"]');
      if(!jobs.length&&website?.hostname)return {description,domain:website.hostname.replace(/^www\./,"")};
      return {description};
    }
    const job=jobs[0];
    let domain="";
    try{domain=new URL(job.hiringOrganization.sameAs||job.hiringOrganization.url).hostname.replace(/^www\./,"");}catch{ /* require approved mapping */ }
    const field=v=>typeof v==="string"?v.slice(0,180):"";
    return {domain,requisition:field(job.identifier?.value),employmentType:field([].concat(job.employmentType||[]).join(", ")),
      posted:field(job.datePosted),expires:field(job.validThrough),workplace:field(job.jobLocationType),
      salary:field([job.baseSalary?.currency,job.baseSalary?.value?.minValue,job.baseSalary?.value?.maxValue,job.baseSalary?.value?.unitText].filter(Boolean).join(" ")),
      department:field(job.department?.name||job.occupationalCategory),level:field(job.experienceRequirements),
      description:description||String(job.description||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().slice(0,12000)};
  },
  locationFromPage(root){
    const text=node=>node&&!node.closest?.("form")?(node.innerText||node.textContent||"").replace(/\s+/g," ").trim().slice(0,180):"";
    for(const selector of ['[itemprop="addressLocality"]','[itemprop="jobLocation"] address','[data-automation-id="locations"]',
      '[data-testid*="location" i]','[aria-label*="location" i]','address']){
      const values=[...(root.querySelectorAll?.(selector)||[])].map(text).filter(Boolean);
      if(values.length===1)return values[0];
    }
    // Job boards often render the location beside the title without structured markup.
    // Restrict the fallback to the top of the page, before the long description/body.
    const body=(root.body?.innerText||root.body?.textContent||"").replace(/\s+/g," ").slice(0,5000);
    const end=body.search(/\b(?:job description|description|about this role|responsibilities)\b/i);
    const header=end>0?body.slice(0,end):body.slice(0,1800);
    const us=header.match(/\b([A-Z][A-Za-z.'’ -]{1,45},\s*[A-Z]{2}(?:,\s*(?:USA|United States))?)\b/);
    return us?.[1]?.trim()||"";
  },
  posting(root) {
    const textHeading=node=>node&&!node.closest?.("form")?(node.innerText||node.textContent||"").replace(/\s+/g," ").trim().slice(0,180):"";
    for (const script of [...root.querySelectorAll('script[type="application/ld+json"]')].slice(0,12)) {
      if (script.textContent.length>150000) continue;
      try {
        const value=JSON.parse(script.textContent);
        const jobs=[].concat(value?.["@graph"] || value).filter(item=>item?.["@type"]==="JobPosting");
        if (jobs.length!==1) continue;
        const job=jobs[0],company=globalThis.offerlySubmission.companyName(job.hiringOrganization?.name,root.location?.href),role=job.title;
        if (![role,company].every(v=>typeof v==="string" && v.trim() && v.length<200)) continue;
        const place=Array.isArray(job.jobLocation)?job.jobLocation[0]:job.jobLocation;
        const address=place?.address||{};
        const city=address.addressLocality;
        const structured=[city,address.addressRegion,address.addressCountry?.name||address.addressCountry]
          .filter(v=>typeof v==="string"&&v.trim()).join(", ");
        return {role,company,location:structured||globalThis.offerlySubmission.locationFromPage(root)};
      } catch { /* Skip malformed structured data. */ }
    }
    const publicText=selector=>{
      const node=root.querySelector?.(selector);
      if(!node||node.closest("form")||node.querySelector("input,textarea,select,[contenteditable]"))return "";
      return node.textContent.trim().slice(0,180);
    };
    const role=publicText('[data-automation-id="jobPostingHeader"],[data-automation-id="jobPostingTitle"],[itemprop="title"]')||textHeading(root.querySelector?.("main h1,h1"));
    const domain=root.location?.hostname||"";
    const brand=domain==="atoz.amazon"||/(^|\.)amazon\.(?:com|jobs|ca|co\.uk|de|fr|it|es|co\.jp|in|com\.au)$/i.test(domain)?"Amazon":"";
    const company=globalThis.offerlySubmission.companyName(publicText('[data-automation-id="companyName"],[itemprop="hiringOrganization"] [itemprop="name"],[data-testid="company-name"]')||brand,root.location?.href);
    const location=publicText('[data-automation-id="locations"],[itemprop="addressLocality"],[data-testid*="location" i],address')||globalThis.offerlySubmission.locationFromPage(root);
    if(role&&company)return {role,company,location};
    return null;
  },
  signingIn(root) {
    const visible = node => node.getClientRects().length > 0;
    return [...root.querySelectorAll('input[type=password],input[autocomplete=username],input[autocomplete=one-time-code],input[name*=otp i]')].some(visible) ||
      [...root.querySelectorAll('h1,h2,h3,[role=heading],legend')].some(node =>
        visible(node) && /sign in|log in|verify your|verification code|one.time (code|password)|create (an )?account|two.factor/i.test(node.innerText));
  },
  confirmation(root) {
    if (globalThis.offerlySubmission.signingIn(root)) return false;
    const workday=root.location?.hostname?.endsWith(".myworkdayjobs.com");
    const selector="h1,h2,h3,[role=alert],[role=status],[data-automation-id=applicationSubmitted],[data-automation-id=confirmationMessage]"+
      (workday?",p,span,div":"");
    for(const node of root.querySelectorAll(selector)){
      if(node.childElementCount>0&&node.matches("div,span")&&!node.hasAttribute("data-automation-id")&&!node.hasAttribute("role"))continue;
      if(!/application|applied|applying/i.test(node.textContent??node.innerText))continue;
      if(!node.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))continue;
      const text=(node.innerText||"").trim().replace(/\s+/g," ");
      if(workday&&/^you(?: have|'ve|’ve) already applied (?:for|to) this (?:job|position)[.!]?$/i.test(text))return "previous";
      if(/^(?:your application (?:has been|was) (?:successfully )?(?:submitted|received)(?: successfully)?|application (?:has been submitted|successfully submitted|submitted successfully|submitted|received)|thank you for applying|thank you for your application|we(?: have|’ve|'ve)? received your application)[!.]?$/i
        .test(text))return "submitted";
    }
    return false;
  },
  confirmed(root){
    return !!globalThis.offerlySubmission.confirmation(root);
  }
};

void 0;
