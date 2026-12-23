(()=>{
  const select=document.getElementById("careerChoice");
  const resume=document.getElementById("resumeChoice");
  const note=document.getElementById("careerNote");
  let generation=0;
  let owner=null;
  const display=name=>name.split("__").slice(1).join("__")||name;
  window.offerlyCareerChoice=()=>({id:select.value,resume:resume.value,owner});
  window.offerlyClearCareer=()=>{
    document.getElementById("phoneOverride").value="";
    generation++;owner=null;select.onchange=null;resume.onchange=null;
    select.replaceChildren(new Option("Shared profile",""));
    resume.replaceChildren(new Option("Do not attach","none"));
    note.textContent="";
  };
  window.offerlyLoadCareers=async(job)=>{
    window.offerlyClearCareer();
    const version=generation;
    try {
      const session=await getValidSession();
      const filter=new URLSearchParams({user_id:"eq."+session.user.id,limit:"1"});
      const [data,defaults,{recommendCareer}]=await Promise.all([
        authenticatedRequest("autofill_profiles?select=profile_data&"+filter),
        authenticatedRequest("resume_preferences?select=default_resume_name&"+filter),
        import("./careers.js")
      ]);
      const key="offerlyCareer_"+job.tabId;
      const identity=globalThis.offerlySubmission.identity(job.url) || job.url;
      const saved=(await chrome.storage.session.get(key))[key];
      if(version!==generation)return;
      owner=session.user.id;
      const profiles=data[0]?.profile_data?.careerProfiles||[];
      const match=recommendCareer(profiles,job);
      const names=new Set();
      const defaultName=defaults[0]?.default_resume_name;
      if(defaultName)names.add(defaultName);
      for(const profile of profiles){
        select.add(new Option(profile.name||"Career profile",profile.id));
        if(profile.resume)names.add(profile.resume);
      }
      for(const name of names)resume.add(new Option(display(name),name));
      if(defaultName)resume.value=defaultName;
      if(saved?.owner===owner && saved.identity===identity){
        if(profiles.some(p=>p.id===saved.id)) select.value=saved.id;
        resume.value=names.has(saved.resume)?saved.resume:"none";
      }
      function remember(){
        if(version===generation)void chrome.storage.session.set({[key]:{...window.offerlyCareerChoice(),identity}});
      }
      function explain(){
        const selected=profiles.find(p=>p.id===select.value);
        note.textContent=selected ? "Using "+selected.name+" for drafts. "+(selected.resume?"Associated file: "+display(selected.resume)+". Choose it separately below.":"Check the résumé below.") :
          match?"Suggested: "+match.profile.name+". "+match.reason+".":"Choose a career profile for tailored drafts.";
      }
      select.onchange=()=>{explain();remember();};
      resume.onchange=remember;
      explain();remember();
    } catch {if(version===generation)note.textContent="Profiles unavailable. Reopen Offerly to retry.";}
  };
})();
