import GettingStarted from "../components/GettingStarted";
import {FiSearch, FiTrash2} from "react-icons/fi";
import InboxSetup from "../components/InboxSetup";
import {useVisiblePoll} from "../lib/useVisiblePoll";
import { useEffectEvent, useEffect, useRef, useState } from "react";
import "../styles/pipeline.css";

import { supabase } from "../lib/supabaseClient";
import ApplicationModal from "../applications/ApplicationModal";
import ImportApplications from "../applications/ImportApplications";
import { Link } from "react-router-dom";
import { cohort, journey, stages, colors, sourceOf } from "../dashboard/cohort";
const SUBMITTED_STATUSES = new Set(stages);
const color = stage => Object.hasOwn(colors,stage) ? colors[stage] : "#5984be";
function localToday() {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function formatDate(value) {
  if (!value) return "No application date";

  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00`)
    : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "No application date";
  }

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function Dashboard({userId,completed}) {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [events,setEvents] = useState(null);
  const [historical,setHistorical] = useState(false);
  const [since,setSince] = useState("");
  const [source,setSource] = useState("");
  const [search,setSearch] = useState("");
  const [selection,setSelection] = useState(null);
  const [expanded,setExpanded] = useState(()=>!window.matchMedia?.("(max-width:760px)").matches);
  const [dragOver, setDragOver] = useState("");
  const [pendingId, setPendingId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [importOpen, setImportOpen] = useState(false);

  const heading = useRef(null);
  const mutationLock = useRef(false);
  const mounted = useRef(false);
  const requestVersion = useRef(0);

  const [inboxCount,setInboxCount]=useState(null);
  const lastSync=useRef(null);
  useVisiblePoll(async ()=>{
    const [inbox,latest]=await Promise.all([
      supabase.from("inbox_messages").select("id",{count:"exact",head:true}).eq("user_id",userId),
      supabase.from("applications").select("id,updated_at",{count:"exact"}).eq("user_id",userId)
        .order("updated_at",{ascending:false,nullsFirst:false}).order("id").limit(1)
    ]);
    if(!mounted.current) return;
    if(!inbox.error) setInboxCount(inbox.count);
    if(latest.error || mutationLock.current) return;
    const signature=JSON.stringify([latest.count,latest.data]);
    if(lastSync.current && lastSync.current!==signature) await fetchApplications();
    lastSync.current=signature;
  },userId ? 20000 : 0);

  const reload = useEffectEvent(() => fetchApplications());
  useEffect(() => {
    mounted.current = true;
    reload();
    const refresh = () => { if (!mutationLock.current) reload(); };
    window.addEventListener("focus",refresh);

    return () => {
      window.removeEventListener("focus",refresh);
      mounted.current = false;
    };
  }, []);
  async function currentUser() {
    const { data, error: authError } =
      await supabase.auth.getUser();

    if (authError) throw authError;
    if (!data.user) throw new Error("Please sign in again.");

    return data.user;
  }

  async function fetchApplications() {
    const version = ++requestVersion.current;

    if (mounted.current) {
      setError("");
    }

    try {
      const user = await currentUser();
      const records = [];

      for (let offset = 0; ; offset += 500) {
        const { data, error: queryError } = await supabase
          .from("applications")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(offset, offset + 499);

        if (queryError) throw queryError;

        records.push(...(data || []));

        if (!data || data.length < 500) break;
      }

      let history = null;
      if (import.meta.env.VITE_STAGE_HISTORY === "true") {
        history = [];
        for (let offset=0; ; offset+=500) {
          const {data,error} = await supabase.from("offerly_stage_events")
            .select("application_id,stage").eq("user_id",user.id)
            .order("sequence").range(offset,offset+499);
          if (error) { history=null; break; }
          history.push(...data);
          if (data.length<500) break;
        }
      }
      if (
        mounted.current &&
        version === requestVersion.current
      ) {
        setApplications(records);
        setEvents(history);
      }
    } catch (err) {
      if (
        mounted.current &&
        version === requestVersion.current
      ) {
        setError(
          err.message || "Could not load applications."
        );
      }
    } finally {
      if (
        mounted.current &&
        version === requestVersion.current
      ) {
        setLoading(false);
      }
    }
  }
  async function deleteApplication(app) {
    if (mutationLock.current || !window.confirm(`Delete ${app.role} at ${app.company}?`)) return;
    requestVersion.current++;
    mutationLock.current = true;
    setPendingId(app.id);
    setError("");
    setNotice("");
    try {
      const user = await currentUser();
      const {data, error} = await supabase.from("applications").delete()
        .eq("id", app.id).eq("user_id", user.id).select("id").maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Could not delete this application. Refresh and try again.");
      setApplications(previous => previous.filter(item => item.id !== app.id));
      setNotice(`${app.company} application deleted.`);
    } catch (err) {
      setError(err.message || "Could not delete this application.");
    } finally {
      mutationLock.current = false;
      setPendingId(null);
    }
  }
  async function changeStatus(id, newStatus) {
    if (
      mutationLock.current ||
      !SUBMITTED_STATUSES.has(newStatus)
    ) {
      return;
    }

    const app = applications.find(
      item => String(item.id) === String(id)
    );

    if (!app || app.status === newStatus) return;

    requestVersion.current++;
    mutationLock.current = true;
    setPendingId(app.id);
    setError("");
    setNotice("");

    try {
      const user = await currentUser();

      const dateApplied =
        app.status === "Saved"
          ? app.date_applied || localToday()
          : app.date_applied || null;

      let query = supabase
        .from("applications")
        .update({
          status: newStatus,
          date_applied: dateApplied,
          updated_at: new Date().toISOString(),
        })
        .eq("id", app.id)
        .eq("user_id", user.id);

      query =
        app.status == null
          ? query.is("status", null)
          : query.eq("status", app.status);

      const { data, error: updateError } =
        await query.select("*").maybeSingle();

      if (updateError) throw updateError;

      if (!data) {
        await fetchApplications();

        throw new Error(
          "This application changed elsewhere. The board was refreshed."
        );
      }

      setApplications(previous =>
        previous.map(item =>
          item.id === data.id ? data : item
        )
      );

      if (events) await fetchApplications();
      setNotice(`${app.company} moved to ${newStatus}.`);
    } catch (err) {
      setError(
        err.message || "Could not update the application."
      );
    } finally {
      mutationLock.current = false;
      setPendingId(null);
    }
  }

  function openApplication(app) {
    if (mutationLock.current) return;

    setError("");
    setEditing({
      ...app,
      date_applied: app.date_applied ?? "",
    });
  }

  function addApplication(status = "Saved") {
    if (mutationLock.current) return;

    setError("");
    setEditing({
      isNew: true,
      company: "",
      role: "",
      status,
      dateApplied: status === "Saved" ? "" : localToday(),
      priority: "Medium",
    });
  }

  async function saveApplication(form) {
    if (mutationLock.current || !editing) return;

    requestVersion.current++;
    mutationLock.current = true;
    setPendingId(editing.id || "new");
    setError("");

    try {
      const user = await currentUser();

      const payload = {
        company: form.company.trim(),
        role: form.role.trim(),
        status: form.status,
        date_applied:
          form.status === "Saved"
            ? null
            : form.dateApplied || null,
        location: form.location,
        priority: form.priority,
        notes: form.notes,
        job_url: form.job_url,
        updated_at: new Date().toISOString(),
      };

      const query = editing.isNew
        ? supabase
            .from("applications")
            .insert({
              ...payload,
              user_id: user.id,
            })
        : supabase
            .from("applications")
            .update(payload)
            .eq("id", editing.id)
            .eq("user_id", user.id);

      const { data, error: saveError } =
        await query.select("*").single();

      if (saveError) throw saveError;

      setApplications(previous =>
        editing.isNew
          ? [data, ...previous]
          : previous.map(item =>
              item.id === data.id ? data : item
            )
      );

      setEditing(null);
      if (events) await fetchApplications();
      setNotice("Application saved.");
    } catch (err) {
      const message =
        err.message || "Could not save the application.";

      setError(message);
      window.alert(message);
    } finally {
      mutationLock.current = false;
      setPendingId(null);
    }
  }

  function dropApplication(event, stage) {
    event.preventDefault();
    setDragOver("");

    const id = event.dataTransfer.getData(
      "application/offerly-id"
    );

    if (id) {
      changeStatus(id, stage);
    }
  }

  const {rows,columns} = cohort(applications,since,source);
  const query = search.trim().toLocaleLowerCase();
  const visibleColumns = columns.map(column => ({...column, items: column.items.filter(app =>
    !query || [app.company,app.role,app.location].some(value => String(value || "").toLocaleLowerCase().includes(query)))}));
  const graph = journey(rows,historical ? events : null);
  const selected = graph.nodes.find(n=>n.stage===selection?.stage && n.step===selection.step);
  const sources = new Set(cohort(applications).rows.map(sourceOf));
  return (<div>
    <>
    {!loading && !error && <GettingStarted onAdd={()=>addApplication()} hasJobs={applications.length > 0}/>}
    <InboxSetup userId={userId} completed={completed}/>
    <div className="pipeline">
      <header>
        <h1 ref={heading} tabIndex={-1}>Applications <small>{rows.length}</small></h1>
        <label>From <input type="date" value={since} onChange={e=>setSince(e.target.value)}/></label>
        {since && <button onClick={()=>setSince("")}>All time</button>}
        { (sources.size>1 || source) && <select aria-label="Source" value={source} onChange={e=>setSource(e.target.value)}>
          <option value="">All sources</option>
          {[...sources].map(s=><option key={s}>{s}</option>)}
        </select>}
        <button onClick={()=>setImportOpen(true)}>Import CSV</button>
        <button className="primary" onClick={()=>addApplication()}>+ Add application</button>
        {!loading && !error && <Link className="dashboard-plan-note" to="/settings#plans"><span>10 free recruiter contacts included</span><span className="dashboard-plan-link">Plans →</span></Link>}
      </header>
      {inboxCount>0 && <div className="inbox-alert" role="status">
        <strong>{inboxCount} forwarded {inboxCount===1?"email":"emails"} in Inbox</strong>
        <Link to="/inbox">Open inbox →</Link>
      </div>}
      {error && <p role="alert">{error}</p>}
      <p role="status">{loading ? "Loading applications…" : notice}</p>
      <details open={expanded} onToggle={e=>setExpanded(e.currentTarget.open)} className="flow">
        <summary>Application journey <span>{rows.length} submitted · {columns[3].items.length} offers</span></summary>
        {events && <button onClick={()=>{setHistorical(!historical);setSelection(null);}}>
          {historical?"Show current stages":"Show recorded history"}
        </button>}
        <p>{historical && events ? "Recorded steps only. Earlier or intermediate steps may be missing." : "Current stages · Earlier steps unknown"}</p>
        {rows.length>0 && <div className="ribbons">
          <svg aria-hidden="true" style={{minWidth:graph.width*.72}} viewBox={"0 0 "+graph.width+" "+graph.height}>
            {graph.edges.map((e,i)=><path key={i} d={e.d} fill="none" stroke={color(e.stage)} strokeOpacity=".34" strokeWidth={e.width}/>)}
            {graph.nodes.map((n,i)=><g key={i} onClick={()=>setSelection({stage:n.stage,step:n.step})} style={{cursor:"pointer"}}>
              <rect x={n.x-5} y={n.y} width="10" height={n.h} rx="3" fill={color(n.stage)}/>
              <text x={n.x+12} y={n.y+n.h/2+5}>{n.stage} · {n.count}</text>
            </g>)}
          </svg>
        </div>}
        <details>
          <summary>View data</summary>
          <table><thead><tr><th>Step</th><th>Stage</th><th>Applications</th></tr></thead>
            <tbody>{graph.nodes.map((n,i)=><tr key={i}><td>{n.step}</td><td><button onClick={()=>setSelection({stage:n.stage,step:n.step})}>{n.stage}</button></td><td>{n.count}</td></tr>)}</tbody>
          </table>
        </details>
        {selected && <div className="drill">
          <button onClick={()=>setSelection(null)}>Close list</button>
          {rows.filter(r=>selected.ids.includes(r.id)).map(r=><button key={r.id} onClick={()=>openApplication(r)}>{r.company} · {r.role}</button>)}
        </div>}
      </details>
      <label className="board-search"><FiSearch aria-hidden="true"/><input type="search" aria-label="Search applications" placeholder="Search company, role, or location" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      {query && <p role="status">{visibleColumns.reduce((total,column)=>total+column.items.length,0)} matching applications</p>}
      <div className="board-viewport"><div className="lanes">
        {visibleColumns.map(({name,items,percent})=><section key={name}
          data-over={dragOver===name} onDragOver={e=>{if(stages.includes(name)){e.preventDefault();setDragOver(name);}}}
          onDrop={e=>dropApplication(e,name)}>
          <header>
            <h2><i style={{background:color(name)}}/>{name}</h2>
            <strong>{columns.find(column=>column.name===name).items.length}</strong><span>{percent}%</span>
          </header>
          {!items.length && <p className="vacant">{query ? "No matches" : "No applications"}</p>}
          {items.map(app=><article key={app.id} draggable={!pendingId}
            onDragStart={e=>e.dataTransfer.setData("application/offerly-id",String(app.id))}
            onDragEnd={()=>setDragOver("")}>
            <button className="job" onClick={()=>openApplication(app)}>
              <b><i>{app.company?.[0]}</i>{app.company}</b>
              <strong>{app.role}</strong>
              <span>{[app.location,formatDate(app.date_applied)].filter(Boolean).join(" · ")}</span>
            </button>
            <footer>
              <Link to={"/networking?application="+encodeURIComponent(app.id)}>Find recruiter</Link>
              <button className="delete-job" disabled={!!pendingId} onClick={()=>deleteApplication(app)} aria-label={`Delete ${app.role} at ${app.company}`} title="Delete application"><FiTrash2 aria-hidden="true"/></button>
            </footer>
          </article>)}
        </section>)}
      </div></div>
    </div>
      {editing && (
        <ApplicationModal
          application={editing}
          onClose={() => {
            if (!mutationLock.current) {
              setEditing(null);
            }
          }}
          onSave={saveApplication}
        />
      )}

      {importOpen && (
        <ImportApplications
          applications={applications}
          onClose={() => setImportOpen(false)}
          onImported={fetchApplications}
        />
      )}
    </>
    </div>
  );
}