
const SUPABASE_URL =
  "https://cezdzqaayzlalspukapl.supabase.co";

const SUPABASE_ANON_KEY =
  "sb_publishable_IT1rTAKqu7oUP9oILUIyaQ_fm_DOAir";

const EXTRACT_JOB_URL =
  `${SUPABASE_URL}/functions/v1/extract-job`;

// Enable only in a build pointed at a migrated Connect project.
const connectEnabled=chrome.runtime.getManifest?.().version_name?.endsWith("-connect")===true;
let unmountConnect;
let scrapedData = null;
let savedJobId = null;

const el = (id) => document.getElementById(id);

function setStatus(message) {
  el("status").textContent = message;
}

function setBadge(message) {
  el("saveBadge").textContent = message;
}

async function getCurrentTab() {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });
  return tab;
}

async function getStoredSession() {
  const data = await chrome.storage.local.get(
    "offerlySession"
  );
  return data.offerlySession || null;
}

async function setStoredSession(session) {
  const previous = await getStoredSession();
  if (previous && previous.user?.id !== session.user?.id) await clearStoredSession();
  await chrome.storage.local.set({
    offerlySession: session,
  });
}

async function clearStoredSession() {
  window.offerlyClearCareer();
  savedJobId = null;
  scrapedData = null;
  for (const id of ["company","role","location","passwordInput"]) el(id).value="";
  el("jobLink").classList.add("hidden");
  updateAppliedButton();
  el("fillResults").hidden=true;
  el("filledFields").replaceChildren();
  el("recruiterResult").textContent="";
  setStatus("");
  await chrome.storage.local.remove("offerlySession");
  const keys = Object.keys(await chrome.storage.session.get(null));
  await chrome.storage.session.remove(keys.filter(key => (key.startsWith("offerlySubmissionTab_") || key.startsWith("offerlyCareer_"))));
}

function showLoginView() {
  el("loginView").classList.remove("hidden");
  el("saveView").classList.add("hidden");
}

function showSaveView() {
  el("loginView").classList.add("hidden");
  el("saveView").classList.remove("hidden");
}

async function loginWithEmailPassword(email, password) {
  const response = await fetch(
    `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
    {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error_description ||
      data.msg ||
      "Login failed."
    );
  }

  return data;
}

async function getValidSession(){
  const result=await chrome.runtime.sendMessage({type:"OFFERLY_SESSION"});
  if(!result?.access_token) throw new Error("Session expired. Please sign in again.");
  return result;
}

const webConnect=el("webConnect");
const link=globalThis.offerlyLink;
webConnect.hidden=!(link.clientId && chrome.runtime.id===link.extensionId);
webConnect.onclick=async()=>{
  webConnect.disabled=true;
  try {
    if(!await chrome.permissions.request({permissions:["identity"]})) return;
    const session=await link.connect(SUPABASE_URL,SUPABASE_ANON_KEY);
    await setStoredSession(session);
    await initializePopup();
  } catch {el("loginStatus").textContent="Couldn’t connect. Check your Offerly sign-in or use email below.";}
  finally {webConnect.disabled=false;}
};

async function authenticatedRequest(path, options = {}) {
  const session = await getValidSession();

  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/${path}`,
    {
      ...options,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    }
  );

  if (!response.ok) {
    throw new Error("Request failed ("+response.status+").");
  }

  if (response.status === 204) return null;

  const content = await response.text();
  return content ? JSON.parse(content) : null;
}

async function scrapeJobPage(tabId) {
  const [frame] = await chrome.scripting.executeScript({target:{tabId},files:["submission.js"]});
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId,documentIds:[frame.documentId] },
    func: () => globalThis.offerlySubmission.signingIn(document) ? null : ({
      url: window.location.href,
      title: document.title,
      h1: document.querySelector("h1")?.innerText || "",
      confirmed:globalThis.offerlySubmission.confirmed(document),
      posting: globalThis.offerlySubmission.posting(document),
      metadata:globalThis.offerlySubmission.metadata(document),
      pageText: document.querySelector("form input:not([type=hidden]),textarea,[contenteditable=true]") ? "" : document.body.innerText.slice(0,12000),
    }),
  });

  if(result&&chrome.storage.session&&new URL(result.url).hostname.endsWith(".myworkdayjobs.com")){
    const key="offerlyPosting_"+tabId;
    const cached=(await chrome.storage.session.get(key).catch(()=>({})))[key];
    if(cached?.id&&cached.id===globalThis.offerlySubmission.identity(result.url)&&Date.now()-cached.time<3600000){
      result.posting ||= cached.posting;
      result.metadata={...cached.metadata,...Object.fromEntries(Object.entries(result.metadata||{}).filter(([,v])=>v))};
      result.metadata.description ||= cached.text.slice(0,12000);
    }
  }
  return result;
}

async function extractJobWithAI(page) {
  const session = await getValidSession();

  const response = await fetch(EXTRACT_JOB_URL, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      action: "extract",
      ...page,
    }),
  });

  if (!response.ok) {
    throw new Error("Could not extract job details.");
  }

  return response.json();
}

async function extractJobOnce(page,force=false){
  const identity=globalThis.offerlySubmission.identity(page.url)||normalizeJobUrl(page.url);
  const key="offerlyJobDetails_"+identity;
  if(!force&&chrome.storage.session){
    const cached=(await chrome.storage.session.get(key).catch(()=>({})))[key];
    if(cached&&Date.now()-cached.at<6*60*60*1000)return cached.result||null;
  }
  try{
    const result=await extractJobWithAI(page);
    if(chrome.storage.session)await chrome.storage.session.set({[key]:{at:Date.now(),result}}).catch(()=>{});
    return result;
  }catch(error){
    if(chrome.storage.session)await chrome.storage.session.set({[key]:{at:Date.now(),result:null}}).catch(()=>{});
    throw error;
  }
}

function completePosting(local,ai){
  const result={...(local||{})};
  for(const field of ["company","role","location"]){
    if(!String(result[field]||"").trim()&&typeof ai?.[field]==="string")result[field]=ai[field].trim();
  }
  return result;
}

function validJobUrl(url) {
  try {
    const parsed = new URL(url);

    return (
      parsed.protocol==="https:" && !parsed.username && !parsed.password &&
      !["localhost", "127.0.0.1"].includes(parsed.hostname) &&
      !parsed.hostname.endsWith("offerlyjob.com") &&
      parsed.hostname !== "mail.google.com"
    );
  } catch {
    return false;
  }
}

function normalizeJobUrl(url) {
  return globalThis.offerlySubmission.canonical(url);
}

function displayText(value){
  return String(value||"").replace(/&(?:amp|#38|#x26);/gi,"&")
    .replace(/&(?:quot|#34|#x22);/gi,'"')
    .replace(/&(?:apos|#39|#x27);/gi,"'");
}

function displayJob(page, extracted) {
  void window.offerlyLoadCareers({url:page.url,tabId:page.tabId,role:extracted.role||page.h1,description:page.pageText});
  el("company").value = displayText(extracted.company);
  el("role").value =
    displayText(extracted.role || page.h1 || page.title);
  el("location").value = displayText(extracted.location);

  if (validJobUrl(page.url)) {
    el("jobLink").href = normalizeJobUrl(page.url);
    el("jobLink").classList.remove("hidden");
  }
}

async function findExistingJob(url) {
  const session = await getValidSession();

  const query = new URLSearchParams({
    select: "id,status,company,role,location",
    user_id: `eq.${session.user.id}`,
    job_url: `eq.${url}`,
    limit: "1",
  });

  const rows = await authenticatedRequest(
    `applications?${query.toString()}`
  );

  return rows?.[0] || null;
}

async function saveDetectedJob(page, automatic=false) {
  const session=await getValidSession();
  const url=normalizeJobUrl(page.url);
  const posting=globalThis.offerlySubmission.identity(url);
  // Every extension panel shares this origin. Recheck inside the lock after another tab finishes.
  return navigator.locks.request("offerly-save-"+session.user.id+"-"+(posting||url),async()=>{
    const active=await getCurrentTab();
    if(active?.id!==page.tabId || active.url!==page.url)return;
    if(page!==scrapedData || (await getValidSession()).user.id!==session.user.id)return;
    const existing=await findExistingJob(url);
    if(page!==scrapedData)return;
    if(existing){
      const cleaned=globalThis.offerlySubmission.companyName(existing.company,page.url);
      if(existing.status==="Saved" && cleaned!==existing.company && cleaned===page.posting?.company){
        const filter=new URLSearchParams({id:"eq."+existing.id,user_id:"eq."+session.user.id,status:"eq.Saved",company:"eq."+existing.company});
        const changed=await authenticatedRequest("applications?"+filter,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({company:cleaned})});
        if(changed?.length===1)existing.company=cleaned;
      }
      if(connectEnabled&&existing.status==="Saved"&&page.metadata?.description&&page.posting?.company===existing.company&&page.posting?.role===existing.role){
        const filter=new URLSearchParams({id:"eq."+existing.id,user_id:"eq."+session.user.id,status:"eq.Saved",connect_posting:"is.null"});
        await authenticatedRequest("applications?"+filter,{method:"PATCH",body:JSON.stringify({connect_posting:page.metadata})})
          .catch(()=>setStatus("Could not add posting details."));
        if(page!==scrapedData)return;
      }
      savedJobId=existing.id;
      displayJob(page,existing);
      setBadge(existing.status||"Already saved");
      setStatus("This job is already in your Offerly dashboard.");
      updateAppliedButton(existing.status||"Saved");
      return;
    }
    if(automatic && (!posting || !await globalThis.offerlySubmission.enabled(authenticatedRequest,session.user.id))){
      setBadge("Not saved");
      setStatus(posting?"Choose Save job or enable automatic tracking in Offerly setup.":"Check the details and choose Save job.");
      return;
    }
    if(page!==scrapedData)return;
    const company=el("company").value.trim();
    const role=el("role").value.trim();
    const location=el("location").value.trim();
    if(!company||!role){
      setBadge("Review needed");
      setStatus("Check the company and role before saving.");
      return;
    }
    setBadge("Saving…");
    const rows=await authenticatedRequest("applications",{
      method:"POST",
      headers:{Prefer:"return=representation"},
      body:JSON.stringify({
        user_id:session.user.id,company,role,location,job_url:url,
        ...(connectEnabled?{connect_posting:page.metadata}:{}),
        status:"Saved",date_applied:null,priority:"Medium",notes:""
      })
    });
    if(page!==scrapedData)return;
    if(!rows?.[0]?.id)throw new Error("Could not verify the saved job.");
    savedJobId=rows[0].id;
    setBadge("Saved");
    setStatus("Job saved to Offerly.");
    updateAppliedButton("Saved");
  });
}

async function analyzeAndSaveCurrentPage() {

savedJobId = null;
scrapedData=null;
manual.disabled=true;
extract.hidden=true;
for(const id of ["company","role","location"]) el(id).value="";
el("jobLink").classList.add("hidden");
updateAppliedButton("Saved");

  const tab = await getCurrentTab();

  if (!tab?.id || !validJobUrl(tab.url)) {
    setBadge("No job detected");
    setStatus("Open a job application webpage first.");
    return;
  }

  if(!globalThis.offerlySubmission.identity(tab.url)&&chrome.storage.session){
    const key="offerlySubmissionTab_"+tab.id;
    const record=(await chrome.storage.session.get(key).catch(()=>({})))[key];
    const session=await getValidSession();
    if(record?.guided&&record.userId===session.user.id&&globalThis.offerlySubmission.candidateHome(tab.url,record.identity)){
      const query=new URLSearchParams({select:"id,status,company,role,location,job_url",id:"eq."+record.jobId,user_id:"eq."+session.user.id,limit:"1"});
      const [job]=await authenticatedRequest("applications?"+query);
      if(job&&globalThis.offerlySubmission.identity(job.job_url)===record.identity&&(await getCurrentTab())?.id===tab.id){
        scrapedData={url:job.job_url,tabId:tab.id,posting:job,redirected:true};
        savedJobId=job.id;
        displayJob(scrapedData,job);
        setBadge(job.status);
        updateAppliedButton(job.status);
        if(job.status==="Saved"){
          showStage("fill");
          setStatus("If you submitted on the employer's website, confirm below.");
        }
        return;
      }
    }
  }

  setBadge("Analyzing...");
  setStatus("Detecting job details...");

  scrapedData = await scrapeJobPage(tab.id);
  if(!scrapedData&&new URL(tab.url).hostname.endsWith(".myworkdayjobs.com")){
    for(let attempt=0;attempt<6&&!scrapedData;attempt++){
      await new Promise(resolve=>setTimeout(resolve,800));
      const active=await getCurrentTab();
      if(active?.id!==tab.id||active.url!==tab.url)return;
      scrapedData=await scrapeJobPage(tab.id);
    }
  }

  if (!scrapedData) {
    setBadge("Paused");
    setStatus("Finish signing in on this site");
    return;
  }
  scrapedData.tabId=tab.id;
  offerGuided(scrapedData);
  if (!validJobUrl(scrapedData.url) || scrapedData.url!==tab.url) {
    throw new Error("This isn't a supported job page.");
  }

const looksLikeJob =
  /\/(jobs?|careers?|positions?|apply|applications?)\b/i.test(
    new URL(scrapedData.url).pathname
  ) ||
  /greenhouse\.io|lever\.co|myworkdayjobs\.com|ashbyhq\.com/i.test(
    new URL(scrapedData.url).hostname
  );

if (!looksLikeJob && !scrapedData.posting) {
  manual.disabled=false;
  displayJob(scrapedData,{});
  setBadge("Review needed");
  setStatus(
    "Job details detected, but this page wasn't auto-saved. " +
    "Open the specific job posting to save it."
  );
  return;
}

const confirmed=scrapedData.confirmed&&globalThis.offerlySubmission.identity(scrapedData.url);
const detected=scrapedData;
const existing=await findExistingJob(normalizeJobUrl(detected.url));
if (detected!==scrapedData || (await getCurrentTab())?.id!==tab.id) return;
if(confirmed && !existing){
  setBadge("Review needed");
  setStatus("Submission confirmed. No saved job matched this posting. Check Applications before adding it manually.");
  return;
}
let extracted = existing || scrapedData.posting;
if(!existing&&scrapedData.pageText&&["company","role","location"].some(field=>!String(extracted?.[field]||"").trim())){
  setStatus("Checking the posting for missing details…");
  try{
    const suggested=await extractJobOnce(scrapedData);
    if(scrapedData!==detected||(await getCurrentTab())?.id!==tab.id)return;
    extracted=completePosting(extracted,suggested);
    if(scrapedData.posting)scrapedData.posting=extracted;
  }catch{ /* Preserve page details and offer a manual retry. */ }
}
manual.disabled=false;
extract.hidden=!!existing||!["company","role","location"].some(field=>!String(extracted?.[field]||"").trim())||!scrapedData.pageText;
if (!extracted) {
  displayJob(scrapedData,{});
  setBadge("Review needed");
  setStatus("Check the company and role, then choose Save job.");
  return;
}
displayJob(scrapedData, extracted);
await saveDetectedJob(scrapedData,true);
if (savedJobId && globalThis.offerlySubmission.identity(scrapedData.url)) {
  await chrome.runtime.sendMessage({
    type:"OFFERLY_TRACK_APPLICATION", tabId:tab.id, jobId:savedJobId
  }).catch(() => setStatus("Use Mark as Applied after submission."));
}
}

async function initializePopup() {
  try {
    const session = await getStoredSession();

    if (!session?.access_token) {
      showLoginView();
      return;
    }

    const verified=await getValidSession();
    if(el("accountName"))el("accountName").textContent=verified.user.email;
    showSaveView();
    await analyzeAndSaveCurrentPage();
  } catch (error) {
    console.error("Offerly initialization:", error);

    if (error.message.includes("Session expired")) {
      await clearStoredSession();
      showLoginView();
      el("loginStatus").textContent = error.message;
      return;
    }

    showSaveView();
    setBadge("Error");
    setStatus(error.message);
  }
}

const extract=document.createElement("button");
extract.hidden=true;
extract.type="button";
extract.textContent="Suggest job details with AI";
extract.className="secondary-btn";
el("jobLink").after(extract);
extract.onclick=async()=>{
  const page=scrapedData;
  const tab=await getCurrentTab();
  if (!page?.pageText || page.tabId!==tab.id || page.url!==tab.url) return;
  const previous=["company","role","location"].map(id=>el(id).value);
  extract.disabled=true;
  try {
    const result=await extractJobOnce(page,true);
    if (page!==scrapedData) return;
    const completed=completePosting(Object.fromEntries(["company","role","location"].map((id,index)=>[id,el(id).value||previous[index]])),result);
    for(const id of ["company","role","location"]) {
      if (!el(id).value && typeof completed[id]==="string") el(id).value=completed[id];
    }
    if(scrapedData.posting)scrapedData.posting=completePosting(scrapedData.posting,result);
    setStatus("Review the detected details, then save the job.");
  } catch {setStatus("AI unavailable. Enter the details manually.");}
  finally {extract.disabled=false;}
};
const manual = document.createElement("button");
manual.type = "button";
manual.className = "secondary-btn";
manual.textContent = "Save job";
el("jobLink").after(manual);
manual.addEventListener("click", async () => {
  if (manual.disabled) return;
  manual.disabled=true;
  try {
    const tab = await getCurrentTab();
    if (!scrapedData || tab.id!==scrapedData.tabId || tab.url !== scrapedData.url || !validJobUrl(tab.url)) {
      setStatus("Reopen Offerly on the job posting to save it.");
      return;
    }
    await saveDetectedJob(scrapedData);
    if (savedJobId && globalThis.offerlySubmission.identity(tab.url)) {
      await chrome.runtime.sendMessage({type:"OFFERLY_TRACK_APPLICATION",tabId:tab.id,jobId:savedJobId});
    }
  } catch { setStatus("Could not save the job. Check your connection and retry."); }
  finally { manual.disabled=false; }
});

document.addEventListener(
  "DOMContentLoaded",
  initializePopup
);

el("loginBtn").addEventListener("click", async () => {
  const email = el("emailInput").value.trim();
  const password = el("passwordInput").value;
  const button = el("loginBtn");

  if (!email || !password) {
    el("loginStatus").textContent =
      "Enter your email and password.";
    return;
  }

  button.disabled = true;
  el("loginStatus").textContent = "Logging in...";

  try {
    const session = await loginWithEmailPassword(
      email,
      password
    );

    await setStoredSession(session);
    el("passwordInput").value="";
    el("loginStatus").textContent = "";

    await initializePopup();
  } catch (error) {
    el("loginStatus").textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

el("logoutBtn").addEventListener("click", async () => {
  await clearStoredSession();
  showLoginView();
});

el("notNowBtn")?.addEventListener("click", () => {
  setStatus(
    "No problem. Your job is saved if the badge says Saved."
  );
});

// Autofill button is handled by profileAutofill.js.


/*
 * MARK APPLICATION AS APPLIED
 *
 * Manually updates a saved application
 * in the Offerly dashboard.
 *
 * Does not submit the employer's form.
 */

let discoveryVersion = 0;
async function showRecruiters(jobId,version,output) {
  output.textContent="Checking your contacts…";
  try {
    const session=await getValidSession();
    if (!await globalThis.offerlySubmission.enabled(authenticatedRequest,session.user.id,"Find relevant recruiters")) {
      if(version===discoveryVersion) output.textContent="";
      return;
    }
    const user_id="eq."+session.user.id;
    if(version!==discoveryVersion||jobId!==savedJobId)return;
    const [job]=await authenticatedRequest("applications?"+new URLSearchParams({
      user_id,id:"eq."+jobId,select:"company,role,location"
    }));
    if (!job?.company) throw new Error();
    const contacts=await authenticatedRequest("contacts?"+new URLSearchParams({
      user_id,company:"eq."+job.company,select:"*"
    }));
    const {recruiterMatches}=await import("./recruiters.js");
    if (version!==discoveryVersion || jobId!==savedJobId) return;
    const matches=recruiterMatches(contacts,job).filter(match=>match.recruiter);
    output.textContent=matches.length?"From your contacts · Assignment unknown":"No recruiting contact found. Search in Networking.";
    for(const match of matches){
      const row=document.createElement("a");
      row.href="https://offerlyjob.com/networking?"+new URLSearchParams({application:jobId,contact:match.contact.id});
      row.target="_blank";
      row.rel="noreferrer";
      row.className="match-link";
      const reason=document.createElement("small");
      reason.textContent=match.reasons.slice(-2).join(" · ");
      row.append(match.contact.name+" · "+(match.contact.role||"Recruiting"),reason);
      output.append(row);
    }
  } catch {
    if (version===discoveryVersion) output.textContent="Check your contacts in Networking.";
  }
}

async function connectView(jobId,version,root,automatic=false){
  try{
    const {mountConnect}=await import("./connectPanel.js");
    if(version!==discoveryVersion)return;
    const owner=(await getValidSession()).user.id;
    if(version!==discoveryVersion)return;
    root.hidden=false;
    unmountConnect=mountConnect(root,async body=>{
      const session=await getValidSession();
      if(owner!==session.user.id||version!==discoveryVersion)throw Error("Reopen this application.");
      const response=await fetch(SUPABASE_URL+"/functions/v1/offerly-connect",{
        method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},
        body:JSON.stringify({...body,application:String(jobId)})
      });
      return response.json();
    },()=>{
      const date=new Date();
      for(let i=5;i;){date.setDate(date.getDate()+1);if(date.getDay()%6)i--;}
      return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
    },undefined,automatic);
  }catch{if(version===discoveryVersion){root.hidden=false;root.textContent="Connect unavailable. Open Networking to retry.";}}
}

function updateAppliedButton(status = "Saved") {
  offerGuided(scrapedData);
  const automatic=guide?.auto===true;
  const applied=connectEnabled&&savedJobId&&status==="Applied";
  if(applied||!scrapedData)stopGuided();
  showStage(applied?"connect":"");
  if(savedJobId&&status!=="Saved")el("guidedOptions").hidden=true;
  manual.hidden=Boolean(savedJobId);
  el("markAppliedBtn").hidden=!savedJobId;
  el("submissionAction").hidden=!savedJobId||status!=="Saved";
  const version=++discoveryVersion;
  unmountConnect?.();
  const panel=el("connectResults");
  if(panel)panel.hidden=true;
  if(connectEnabled&&panel&&savedJobId&&status==="Applied")void connectView(savedJobId,version,panel,automatic);
  const manualRoot=el("manualRecruiter");
  manualRoot?.replaceChildren();
  if(manualRoot&&savedJobId&&status==="Applied"){
    const job={company:el("company").value.trim(),role:el("role").value.trim(),status,connect_posting:scrapedData?.metadata};
    if(job.company&&job.role)void import("./manualConnect.js").then(({mountManual})=>{
      if(version===discoveryVersion)mountManual(manualRoot,job);
    }).catch(()=>{if(version===discoveryVersion)manualRoot.textContent="Open Networking for manual outreach.";});
  }
  const output=el("recruiterResult");
  if (output) {
    output.textContent="";
    if (!connectEnabled && savedJobId && status==="Applied") void showRecruiters(savedJobId,version,output);
  }
  const button = el("markAppliedBtn");
  const hint = el("appliedHint");
  const connect = el("findConnections");
  if (connect) {
    connect.hidden = !savedJobId;
    connect.textContent=status==="Applied"?"Find recruiters and draft outreach ↗":"Explore connections ↗";
    if (savedJobId) connect.href = "https://offerlyjob.com/networking?application=" + encodeURIComponent(savedJobId);
    else connect.removeAttribute("href");
  }

  if (!button) return;

  const isApplied = status === "Applied";

  button.disabled = !savedJobId || status !== "Saved";
  button.classList.toggle("applied", isApplied);

  button.textContent = isApplied
    ? "✓ Application Tracked"
    : "I submitted my application";

  if (hint) {
    hint.textContent = isApplied
      ? "This application is marked Applied in Offerly."
      : savedJobId
        ? "If Offerly doesn't detect your submission, use this button after submitting on the employer's website."
        : "Save this job to Offerly before marking it as applied.";
  }
}

async function markJobAsApplied() {
  const button = el("markAppliedBtn");

  if (!button || button.disabled || !savedJobId) {
    return;
  }

  button.disabled = true;
  const active=await getCurrentTab();
  const expected=globalThis.offerlySubmission.identity(scrapedData?.url);
  const redirect=expected&&globalThis.offerlySubmission.candidateHome(active?.url,expected);
  if (!scrapedData || active?.id!==scrapedData.tabId ||
      (expected ? expected!==globalThis.offerlySubmission.identity(active.url)&&!redirect : active.url!==scrapedData.url)) {
    setStatus("Reopen Offerly on the original job posting to confirm.");
    button.disabled=false;
    return;
  }
  if (!window.confirm("Did you submit the application for "+el("role").value+" at "+el("company").value+"?")) {
    button.disabled=false;
    return;
  }
  button.textContent = "Updating application...";
  setStatus("Marking application as Applied...");

  try {
    const session = await getValidSession();

    // Only update a job belonging to this user.
    // Prevent accidentally overwriting jobs
    // that are already in another status.
    const query = new URLSearchParams({
      id: `eq.${savedJobId}`,
      user_id: `eq.${session.user.id}`,
      status: "eq.Saved"
    });

    const today = new Date();
    const localDate = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0")
    ].join("-");

    const updated = await authenticatedRequest(
      `applications?${query.toString()}`,
      {
        method: "PATCH",
        headers: {
          Prefer: "return=representation"
        },
        body: JSON.stringify({
          status: "Applied",
          date_applied: localDate
        })
      }
    );

    if (!Array.isArray(updated) || updated.length !== 1) {
      throw new Error(
        "The job wasn't updated. It may already have " +
        "a different status. Refresh Offerly and try again."
      );
    }

    setBadge("Applied");
    updateAppliedButton("Applied");

    setStatus(
      "Success! This application is now marked " +
      "Applied in your Offerly dashboard."
    );


  } catch (error) {
    console.error(
      "Offerly Mark as Applied failed:",
      error
    );

    setStatus(
      error.message || "Could not update application."
    );

    button.disabled = false;
    button.textContent = "I submitted my application";
  }
}

el("markAppliedBtn")?.addEventListener(
  "click",
  markJobAsApplied
);

chrome.storage.onChanged.addListener((changes, area) => {
  if(area==="local" && changes.offerlySession?.oldValue && changes.offerlySession.newValue?.user?.id!==changes.offerlySession.oldValue.user?.id){
    location.reload();
    return;
  }
  if (area !== "session" || !savedJobId) return;
  for (const [key, change] of Object.entries(changes)) {
    if (key==="offerlySubmissionTab_"+scrapedData?.tabId && change.newValue?.applied &&
        change.newValue.jobId === savedJobId) {
      updateAppliedButton("Applied");
      setBadge("Applied");
      setStatus("Application saved.");
    }
  }
});

// A guided run belongs to one tab, account and requisition. Only read structural
// step markers, never answers. A revisit must preserve any corrections.
let guide=null;
function stopGuided(){
  clearTimeout(guide?.timer);
  guide=null;
}
function showStage(stage){
  const view=el("saveView");
  view.dataset.stage=stage;
  el("workflow").hidden=!stage;
  el("flowBack").hidden=!stage;
  el("pauseFill").hidden=stage!=="fill"||!guide;
  el("pauseFill").textContent=guide?.paused?"Resume autofill":"Pause autofill";
  el("flowStep").textContent=stage==="connect"?"Application submitted":stage==="details"?"Job details":"2 of 3 · Finish your application";
  el("flowHelp").textContent=stage==="connect"?"Saved to your applications.":stage==="details"?"Review your saved job details.":"Complete each page on the employer’s site. Review your answers and click Submit there. Offerly will track the confirmation.";
  el("flowJob").textContent=[el("role").value,el("company").value].filter(Boolean).join(" · ");
  el("flowBack").textContent=stage==="connect"?"View job details":stage==="details"?(el("markAppliedBtn").classList.contains("applied")?"Back to Connect":"Back to application"):"View job details";
  if(stage)el("workflow").scrollIntoView?.({block:"start"});
}
el("pauseFill").onclick=()=>{
  if(!guide)return;
  guide.paused=!guide.paused;
  el("pauseFill").textContent=guide.paused?"Resume autofill":"Pause autofill";
  setStatus(guide.paused?"Automatic filling paused. Submission tracking stays on.":"Watching for the next step.");
};
el("flowBack").onclick=()=>{
  const stage=el("saveView").dataset.stage;
  if(stage!=="details"){
    showStage("details");
    el("workflow").hidden=false;
    el("flowStep").textContent="Job details";
    el("flowBack").hidden=false;
    el("flowBack").textContent=stage==="connect"?"Back to Connect":"Back to autofill";
  }else showStage(el("markAppliedBtn").classList.contains("applied")?"connect":"fill");
};
function offerGuided(page){
  const supported=!!globalThis.offerlySubmission.identity(page?.url);
  el("guidedOptions").hidden=!connectEnabled||!supported;
  el("saveView").classList.toggle("guided-available",connectEnabled&&supported);
  const title=document.querySelector(".job-card h2");
  if(title)title.textContent=connectEnabled&&supported?"1 of 3 · Job details":"Job details";
  el("workdayOptions").hidden=!supported||!new URL(page.url).hostname.endsWith(".myworkdayjobs.com");
  el("guidedStart").textContent=savedJobId?"Start autofill":"Save job & start autofill";
}
function formStep(){
  const visible=node=>node.getClientRects().length>0;
  if([...document.querySelectorAll('input[type=password],input[autocomplete=one-time-code]')].some(visible))return "";
  const fields=[...document.querySelectorAll('input:not([type=hidden]):not([type=search]),textarea,select,button[aria-haspopup=listbox]')]
    .filter(n=>visible(n)&&!n.disabled&&!n.closest("header,nav,footer,[role=search]"));
  if(!fields.length)return "";
  if(location.hostname.endsWith(".myworkdayjobs.com")){
    if(!/\/apply(?:\/|$)/.test(location.pathname))return "";
    const heading=[...document.querySelectorAll('[aria-current=step],h2,h3,[data-automation-id=pageHeaderTitle]')]
      .find(n=>visible(n)&&/^(my information|my experience|application questions|voluntary disclosures|self identify|review)/i.test(n.textContent.trim()));
    if(heading)return heading.textContent.trim().slice(0,90);
  }
  return location.pathname;
}
async function watchSteps(run){
  if(guide!==run)return;
  try{
    const tab=await getCurrentTab();
    if(run.paused||tab?.id!==run.tabId||el("saveView").dataset.stage!=="fill")return;
    if(globalThis.offerlySubmission.identity(tab.url)!==run.identity){
      if(new URL(tab.url).hostname!==new URL(scrapedData.url).hostname||globalThis.offerlySubmission.identity(tab.url)){
        stopGuided();
        setStatus("Different job detected. Reopen Offerly to continue.");
      }
      return;
    }
    if(el("autofillBtn").disabled)return;
    const [frame]=await chrome.scripting.executeScript({target:{tabId:run.tabId},func:formStep});
    const step=frame?.result;
    if(!step||guide!==run||run.paused||run.seen.has(step))return;
    if(run.last!==step){run.last=step;run.settling=true;return;}
    run.seen.add(step);
    await window.offerlyFillPage({...run,documentId:frame.documentId,active:()=>guide===run&&!run.paused});
  }catch{if(guide===run)setStatus("Waiting for the application page. You can also autofill manually.");}
  finally{if(guide===run){run.timer=setTimeout(()=>watchSteps(run),run.settling?300:850);run.settling=false;}}
}
el("guidedStart").onclick=async()=>{
  const page=scrapedData;
  if(!page||guide)return;
  el("guidedStart").disabled=true;
  try{
    const tab=await getCurrentTab();
    const identity=globalThis.offerlySubmission.identity(page.url);
    if(!identity||tab?.id!==page.tabId||globalThis.offerlySubmission.identity(tab.url)!==identity)
      throw Error("Reopen Offerly on this job.");
    const owner=(await getValidSession()).user.id;
    if(!savedJobId)await saveDetectedJob(page);
    if(page!==scrapedData||!savedJobId||el("markAppliedBtn").disabled)throw Error("Check the job details and save this posting first.");
    const registration=await chrome.runtime.sendMessage({type:"OFFERLY_TRACK_APPLICATION",tabId:tab.id,jobId:savedJobId,guided:true});
    if(!registration?.ok||page!==scrapedData)throw Error("Could not start tracking. Use manual autofill.");
    if(el("markAppliedBtn").disabled)return;
    el("guidedOptions").hidden=true;
    guide={identity,owner,tabId:tab.id,seen:new Set(),auto:el("autoRecruiter").checked};
    showStage("fill");
    el("appliedHint").textContent="Watching for confirmation. Mark as Applied manually if the site redirects.";
    setStatus("Open the application. Offerly will fill supported fields as you move through the steps.");
    void watchSteps(guide);
  }catch(error){setStatus(error.message);}
  finally{el("guidedStart").disabled=false;}
};
