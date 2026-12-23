import {useEffect,useState} from "react";
import {listResumes} from "../lib/resumeStorage";
import {styles} from "../lib/setup";

export default function CareerProfiles({profiles=[],onChange}){
  const [files,setFiles]=useState([]);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    listResumes().then(rows=>{if(active)setFiles(rows.filter(r=>/\.(pdf|docx)$/i.test(r.name)));})
      .catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[]);
  return <section className="op-card">
    <h2>Career profiles</h2>
    <p className="op-note">Your contact details stay shared. Create a profile for each career path, then save this page. The extension suggests a match and lets you choose a file.</p>
    {failed && <p role="alert">Couldn’t list your résumés. Reload to retry.</p>}
    {profiles.map((item,index)=>{
      const set=(key,value)=>onChange(profiles.map(p=>p.id===item.id?{...p,[key]:value}:p));
      return <details key={item.id} className="op-details">
        <summary>{item.name||"Profile "+(index+1)}</summary>
        <div className="op-grid">
          {Object.entries({name:"Profile name",roles:"Target job titles, comma separated",skills:"Relevant skills",industries:"Industries",projects:"Projects and contributions",summary:"Professional summary",recruiterFocus:"Recruiter preferences"}).map(([key,label])=>
            <label className="op-field" key={key}>{label}<textarea rows={2} value={item[key]||""} onChange={e=>set(key,e.target.value)}/></label>)}
          <label className="op-field">Résumé<select value={item.resume||""} onChange={e=>set("resume",e.target.value)}>
            <option value="">No associated résumé</option>
            {item.resume&&!files.some(f=>f.name===item.resume)&&<option value={item.resume}>File unavailable</option>}
            {files.map(file=><option key={file.name} value={file.name}>{file.displayName}</option>)}
          </select></label>
          <label className="op-field">Writing style<select value={item.writingStyle||""} onChange={e=>set("writingStyle",e.target.value)}>
            <option value="">Use shared preference</option>{styles.map(s=><option key={s}>{s}</option>)}
          </select></label>
        </div>
        <button type="button" className="op-remove" onClick={()=>{if(window.confirm("Remove this career profile? Your résumé file will remain."))onChange(profiles.filter(p=>p.id!==item.id));}}>Remove profile</button>
      </details>;
    })}
    <button className="op-add" type="button" onClick={()=>onChange([...profiles,{id:crypto.randomUUID(),name:"Profile "+(profiles.length+1)}])}>+ Add career profile</button>
  </section>;
}
