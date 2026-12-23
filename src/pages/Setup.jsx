import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {readResume,parseAutofillResume} from "../lib/autofillParser";
import {profileWriter} from "../lib/autofillStorage";
import {initialContact} from "../lib/onboarding";
import {resumeSetup,setupDraft,categories,rolesOf,mergeResume,finishProfile,stages,opportunities,services,styles} from "../lib/setup";
import "../styles/setup.css";

const headings=["Let's make your job search personal.","Where are you in your career?","What opportunities are you looking for?","What roles are you interested in?","Where and when can you work?","Review your professional profile","How would you like Offerly to help?","You're all set"];
const school={school:"University",degreeType:"Degree",degree:"Major",minor:"Minor",startDate:"Start · MM/YYYY",endDate:"Graduation · MM/YYYY",gpa:"GPA (optional)",academicYear:"Academic year"};
const work={company:"Company",jobTitle:"Job title",startDate:"Start · MM/YYYY",endDate:"End · MM/YYYY or Present",description:"Contributions"};
const project={name:"Project",description:"Your contribution"};
const contact={firstName:"First name",lastName:"Last name",preferredName:"Preferred name",email:"Email",phone:"Phone",phoneCountry:"Phone country (if different from address)",location:"Location",addressLine1:"Address",addressLine2:"Apartment or unit",city:"City",state:"State or region",postalCode:"Postal code",country:"Country",linkedin:"LinkedIn",github:"GitHub",website:"Portfolio"};
const background={skills:"Skills",technicalSkills:"Technical skills",professionalSkills:"Professional skills",certificationNotes:"Certifications",awards:"Awards",leadership:"Leadership",volunteering:"Volunteer work",languages:"Languages",professionalSummary:"Professional summary"};
const questions={keyAchievements:"What professional accomplishment are you most proud of?",differentiator:"What makes you different from other applicants?",careerMotivation:"What are your long-term career goals?",additionalBackground:"Is there anything important that isn't on your résumé?"};
const listed=value=>Array.isArray(value)?value.join(", "):value;

function Choices({options,value,onChange,multiple=false}) {
  const selected=multiple && Array.isArray(value)?value:[];
  return <div className="setup-options">{options.map(option=>{
    const active=multiple?selected.includes(option):value===option;
    return <button key={option} type="button" aria-pressed={active} onClick={()=>onChange(multiple?
      active?selected.filter(v=>v!==option):[...selected,option]:active?"":option)}>
      {option}<span aria-hidden="true">{active?"✓":"+"}</span>
    </button>;
  })}</div>;
}

function Targets({value,change}) {
  const [query,setQuery]=useState("");
  const [group,setGroup]=useState("");
  const roles=rolesOf(value);
  const titles=group?[group,...categories[group]]:Object.entries(categories).flatMap(([name,items])=>[name,...items]);
  function add(title){
    change(rolesOf([value,title].filter(Boolean).join(",")).map(r=>r.title).join(", "));
    setQuery("");
  }
  return <>
    <div className="setup-grid">
      <label>Category<select value={group} onChange={e=>setGroup(e.target.value)}><option value="">All categories</option>
        {Object.keys(categories).map(c=><option key={c}>{c}</option>)}</select></label>
      <label>Search or enter a title<input list="job-titles" value={query} onChange={e=>setQuery(e.target.value)}
        onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();add(query);}}}/>
        <datalist id="job-titles">{titles.map(t=><option key={t} value={t}/>)}</datalist>
      </label>
    </div>
    <button disabled={!query.trim()} onClick={()=>add(query)}>Add role</button>
    {group && titles.slice(1).map(t=><button key={t} onClick={()=>add(t)}>+ {t}</button>)}
    {roles.map((r,i)=><div className="setup-row" key={r.key}>
      <strong>{r.title}</strong>
      {i===0?"Primary":<button onClick={()=>change([r,...roles.filter(t=>t!==r)].map(t=>t.title).join(", "))}>Make primary</button>}
      <button aria-label={"Remove "+r.title} onClick={()=>change(roles.filter(t=>t!==r).map(t=>t.title).join(", "))}>Remove</button>
    </div>)}
  </>;
}

export default function Setup({record,user,onFinish}) {
  const [base]=useState(()=>record?.profile_data||{});
  const [write]=useState(()=>profileWriter(user.id,record));
  const [profile,setProfile]=useState(()=>({...initialContact(user),...resumeSetup(base)}));
  const [step,setStep]=useState(()=>base.setupDraft?.step||0);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const title=useRef(null);
  const latest=useRef(0);
  const timer=useRef();
  const current=useRef();
  function persist(data,position,complete=false) {
    clearTimeout(timer.current);
    const version=++latest.current;
    setStatus("Saving…");
    setError("");
    const value=complete?finishProfile(data):{...base,setupDraft:setupDraft(base,data,position)};
    const pending=write(value).then(()=>{
      if(version===latest.current)setStatus(complete?"Saved":"Progress saved");
      return true;
    }).catch(err=>{
      if(version===latest.current){setStatus("");setError(err.message);}
      return false;
    });
    return pending;
  }
  useEffect(()=>{
    function flush(){current.current?.();}
    window.addEventListener("pagehide",flush);
    return ()=>{window.removeEventListener("pagehide",flush);flush();};
  },[]);
  function change(next,position=step,immediate=false){
    setProfile(next);
    setStep(position);
    clearTimeout(timer.current);
    latest.current++;
    setStatus("Saving…");
    current.current=()=>{current.current=null;return persist(next,position);};
    if(immediate) current.current();
    else timer.current=setTimeout(()=>current.current?.(),450);
  }
  function move(index){
    change(profile,index,true);
    title.current?.focus();
    title.current?.scrollIntoView?.({block:"start"});
  }
  async function leave(complete){
    setBusy(true);
    current.current=null;
    if(await persist(profile,step,complete)) onFinish();
    else setBusy(false);
  }
  const update=(key,value)=>change({...profile,[key]:value});
  const choose=(key,options,multiple=false)=><Choices options={options} value={profile[key]} multiple={multiple} onChange={v=>update(key,v)}/>;
  function fields(labels,long=false,bucket,index){
    const values=bucket ? profile[bucket]?.[index]||{} : profile;
    function set(k,v){
      if(!bucket) return update(k,v);
      const copy=[...(profile[bucket]||[])];
      copy[index]={...values,[k]:v};
      update(bucket,copy);
    }
    return <div className="setup-grid">{Object.entries(labels).map(([key,label])=>{
      const props={value:values[key]??"",onChange:e=>set(key,e.target.value)};
      return <label key={key}>{label}{long||key==="description"?<textarea rows={3} {...props}/>:<input type={key==="earliestStartDate"?"date":key==="email"?"email":"text"} {...props}/>}</label>;
    })}</div>;
  }
  function entries(key,label,schema,show=false){
    const rows=Array.isArray(profile[key])?profile[key]:[];
    return <div>
      {(show && !rows.length?[{}]:rows).map((_,i)=><div key={i} className="setup-entry">
        {fields(schema,false,key,i)}
        {rows.length>0 && <button onClick={()=>update(key,rows.filter((_,j)=>i!==j))}>Remove {label}</button>}
      </div>)}
      {(!show||rows.length>0) && <button onClick={()=>update(key,[...rows,{}])}>+ Add {label}</button>}
    </div>;
  }
  async function upload(e){
    const file=e.target.files?.[0];e.target.value="";
    if(!file)return;
    setBusy(true);setNotice("Reading your résumé…");
    try {
      if(!file.size||file.size>5242880||!/\.(pdf|docx|txt)$/i.test(file.name))throw new Error();
      const data=await parseAutofillResume(await readResume(file));
      const merged=mergeResume(profile,data);
      if(JSON.stringify(merged)===JSON.stringify(profile))throw new Error();
      change(merged,step,true);
      setNotice("Imported "+file.name+". Review the suggestions in step 6. Existing answers were kept.");
    } catch {setNotice("No new details found. Retry with a text-based PDF, DOCX or TXT under 5 MB, or enter details manually.");}
    finally{setBusy(false);}
  }
  const resume=<label className="setup-upload">Import résumé · optional
    <input type="file" accept=".pdf,.docx,.txt" onChange={upload}/>
    <small>PDF, DOCX or TXT up to 5 MB. This fills empty fields. Choose an attachment separately in Autofill Profile.</small>
  </label>;
  const student=stages.slice(0,2).includes(profile.careerStage);
  const name=profile.preferredName||profile.firstName;
  const summary=[
    ["Career stage",profile.careerStage,1],["Opportunities",listed(profile.opportunities),2],
    ["Roles",profile.preferredJobTitles,3],["Location",[profile.preferredLocations,profile.regions,profile.countries,listed(profile.arrangements)].filter(Boolean).join(" · "),4],
    ["Assistant",listed(profile.assistantPreferences),6],["Contact",profile.email,5],["Recruiter focus",student?"University and early-career recruiting":"Recruiters in the job’s field",1],["Writing style",profile.writingStyle,6]
  ];
  return <section className="setup">
    <header><img src="/offerly.svg" width="40" alt="Offerly"/><span>Step {step+1} of 8</span>
      <progress aria-label="Setup progress" value={step+1} max={8}/></header>
    <h1 ref={title} tabIndex={-1}>{headings[step]}{step===7?(name?", "+name+".":"."):""}</h1>
    <fieldset disabled={busy}>
      <div key={step} className="setup-content">
        {step===0 && <><p>Tell us what you're looking for so Offerly can help you apply smarter and connect with the right people.</p>{resume}</>}
        {step===1 && choose("careerStage",stages)}
        {step===2 && <>{choose("opportunities",opportunities,true)}{student && <><h2>Your education</h2>{entries("education","school",school,true)}</>}</>}
        {step===3 && <><Targets value={profile.preferredJobTitles} change={v=>update("preferredJobTitles",v)}/>{fields({preferredIndustries:"Preferred industries",targetCompanies:"Target companies"})}</>}
        {step===4 && <><p>Separate multiple locations with commas.</p>
          {fields({preferredLocations:"Cities",regions:"States or regions",countries:"Countries",earliestStartDate:"Available from",relocationPreferences:"Willingness to relocate"})}
          {choose("arrangements",["Remote","Hybrid","On-site"],true)}
          <details><summary>Compensation and eligibility · optional</summary><p>Review these answers yourself on each application. Leave out identity documents and numbers.</p>
            {fields({salaryExpectation:"Salary range and currency",workCountries:"Employment authorization by country",sponsorshipNotes:"Sponsorship requirements"})}</details></>}
        {step===5 && <>{resume}{fields(contact)}
          {Object.entries({education:school,experience:work,projects:project}).map(([key,schema])=><details key={key}>
            <summary>{key[0].toUpperCase()+key.slice(1)} ({profile[key]?.length||0})</summary>
            {entries(key,{education:"school",experience:"position",projects:"project"}[key],schema)}</details>)}
          <details><summary>Skills, certifications and activities</summary>{fields(background,true)}</details>
          <details><summary>Personalize your answers</summary>{fields(questions,true)}</details></>}
        {step===6 && <><p>Automatic tracking lets the extension save supported postings you open in Offerly and mark them applied after confirmation. Recruiter matching searches your contacts. Other choices record your interests.</p>
          {choose("assistantPreferences",services,true)}<h2>Writing style</h2>{choose("writingStyle",styles)}
          {fields({writingExample:"Writing sample · optional"},true)}</>}
        {step===7 && <>{summary.map(([key,value,index])=><div className="setup-row" key={key}>
          <strong>{key}</strong><span>{value||"Not specified"}</span><button onClick={()=>move(index)} aria-label={"Edit "+key}>Edit</button></div>)}
          <details><summary>Optional connections</summary><p>Save first to keep your choices. You can also do this later.</p>
            <a target="_blank" rel="noreferrer" href="https://chromewebstore.google.com/detail/fphkldkkmkhefaknadkfekeappojnoji">Install Chrome extension</a>

            <Link to="/autofill-profile">Complete your profile</Link></details></>}
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error} <button onClick={()=>persist(profile,step)}>Retry</button></p>}
      <footer>
        {step>0 && <button onClick={()=>move(step-1)}>Back</button>}
        <button onClick={()=>leave(false)}>Save and exit</button>
        {step<7 && <button onClick={()=>move(step+1)}>Skip</button>}
        <button className="setup-primary" onClick={()=>step===7?leave(true):move(step+1)}>{step===7?"Continue to Offerly":"Continue"}</button>
      </footer>
    </fieldset>
    <small role="status">{status}</small>
  </section>;
}
