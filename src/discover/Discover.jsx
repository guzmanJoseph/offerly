import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { supabase as db } from "../lib/supabaseClient";
import { age, profile, interest, score, filter, fields } from "./model";
import { Card, People } from "./Card";
import { Inputs, Employer, Searches } from "./Controls";
import { existing, track } from "./tracking";
import { notify } from "./alerts";
import "./discover.css";

async function pages(table, columns, order, user) {
  const rows = [];
  for (let i = 0; ; i += 500) {
    let q = db.from(table).select(columns);
    if (user) q = q.eq("user_id", user);
    for (const key of order) q = q.order(key);
    const { data, error } = await q.range(i, i + 499);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}
const tabs = ["For You", "Newest", "Following", "Saved", "Dismissed"];
const preferences = {
  titles: "Target roles",
  skills: "Skills",
  level: "Career level",
  major: "Major",
  school: "University",
  graduation: "Graduation (YYYY-MM)",
  enrolled: "Enrolled during internship",
  returning: "Returning to school",
  location: "Locations",
  workplace: "Workplace",
  type: "Employment type",
  industry: "Industries",
  companies: "Preferred companies",
  availability: "Available from (YYYY-MM)",
  salary: "Target pay",
};
export default function Discover({ userId }) {
  const [draft, edit] = useState();
  const [index, jump] = useState(0);
  const [data, setData] = useState(),
    [s, state] = useState({}),
    [f, set] = useState({}),
    [tab, view] = useState(tabs[0]),
    [compact, toggle] = useState(false),
    [limit, more] = useState(20),
    [sort, order] = useState("Compatibility"),
    [domain, company] = useState(""),
    [undo, remember] = useState(),
    [loadError, setLoadError] = useState(""),
    [notice, msg] = useState(""),
    [person, people] = useState(),
    [busy, lock] = useState(false);
  const ready = useRef(false),
    seen = useRef(new Set());
  const load = useCallback(async () => {
    try {
      const [jobs, apps, contacts, profiles, records] = await Promise.all([
        pages("discover_jobs", "id,details,discovered", ["id"]),
        pages(
          "applications",
          "id,company,role,status,job_url,discover_id",
          ["id"],
          userId,
        ),
        pages(
          "contacts",
          "id,name,company,role,relationship_type",
          ["id"],
          userId,
        ),
        pages("autofill_profiles", "profile_data", ["user_id"], userId),
        pages("discover_state", "kind,key,value", ["kind", "key"], userId),
      ]);
      const grouped = {};
      for (const r of records) {
        if (
          [
            "settings",
            "job",
            "follow",
            "alert",
            "search",
            "history",
            "view",
          ].includes(r.kind)
        )
          (grouped[r.kind] ??= Object.create(null))[r.key] = r.value;
      }
      setLoadError("");
      state(grouped);
      if (!ready.current) set(grouped.settings?.filter || {});
      ready.current = true;
      setData({
        jobs: jobs.filter(({ details }) => !details.expires || Date.parse(details.expires) > Date.now()),
        apps, contacts, p: profiles[0]?.profile_data || {},
      });
    } catch (error) {
      const missingSchema =
        ["PGRST205", "PGRST204", "42703", "42P01"].includes(error?.code) &&
        /discover_(jobs|state|id)\b/i.test(error.message);
      setLoadError(
        missingSchema
          ? import.meta.env.DEV
            ? "Discover needs database setup. Apply the Discover migration, then retry."
            : "Job listings are awaiting setup. Please try again later."
          : "Discover couldn’t refresh. Please try again.",
      );
    }
  }, [userId]);
  useEffect(() => {
    const initial = setTimeout(load, 0);
    const id = setInterval(() => {
      if (!document.hidden) load();
    }, 300000);
    window.addEventListener("focus", load);
    return () => {
      clearTimeout(initial);
      clearInterval(id);
      window.removeEventListener("focus", load);
    };
  }, [load]);
  const put = useCallback(
    async (kind, key, value) => {
      const q = db.from("discover_state");
      const { error } = await (value == null
        ? q.delete().eq("user_id", userId).eq("kind", kind).eq("key", key)
        : q.upsert({
            user_id: userId,
            kind,
            key,
            value,
            changed: new Date().toISOString(),
          }));
      if (error) {
        msg("Couldn’t save. Try again.");
        return false;
      }
      state((old) => {
        const group = { ...old[kind] };
        if (value == null) delete group[key];
        else group[key] = value;
        return { ...old, [kind]: group };
      });
      return true;
    },
    [userId],
  );
  const prefs = s.settings?.profile,
    alerts = s.settings?.alerts;
  const jobs = useMemo(() => {
    if (!data) return [];
    const p = profile(
      data.p,
      prefs || {},
      data.apps,
      Object.values(s.history || {}),
    );
    return data.jobs.map((row) => {
      const j = { ...row.details, id: row.id, discovered: row.discovered };
      const a = existing(j, data.apps),
        action = s.job?.[j.id],
        contacts = data.contacts.filter((x) => x.company === j.company);
      const fit = score(j, p);
      return {
        ...j,
        ...age(j),
        ...fit,
        a,
        applied: a && !["Saved", "Draft"].includes(a.status),
        saved: action === "saved",
        started: action === "started",
        dismissed: action === "dismissed",
        rank:
          (fit.percent || 0) + interest(j, p) + (s.follow?.[j.domain] ? 5 : 0),
        recruiter: j.recruiter || contacts.some((c) => /recruit/i.test(c.role)),
        alumni:
          j.alumni || contacts.some((c) => /alumn/i.test(c.relationship_type)),
        salary: [
          j.currency,
          [j.min, j.max].filter((x) => x != null).join("–"),
          j.period,
        ]
          .join(" ")
          .trim(),
      };
    });
  }, [data, prefs, s.history, s.job, s.follow]);
  useEffect(() => {
    if (!data || JSON.stringify(f) === JSON.stringify(s.settings?.filter || {}))
      return;
    const t = setTimeout(() => {
      put("settings", "filter", f);
      if (f.title || f.keywords)
        put("history", "search", { title: f.title || f.keywords });
    }, 700);
    return () => clearTimeout(t);
  }, [data, f, put, s.settings?.filter]);
  useEffect(() => {
    if (!alerts?.enabled) return;
    if (alerts.browser && window.Notification?.permission === "granted") {
      for (const [id, label] of Object.entries(s.alert || {}))
        if (
          !seen.current.has(id) &&
          !localStorage.getItem("discover:" + userId + id)
        ) {
          seen.current.add(id);
          localStorage.setItem("discover:" + userId + id, "1");
          new Notification("Offerly", { body: label, tag: id });
        }
    }
    for (const j of jobs.filter((x) => notify(x, s)).slice(0, 10)) {
      if (seen.current.has(j.id)) continue;
      seen.current.add(j.id);
      db.from("discover_state")
        .insert({
          user_id: userId,
          kind: "alert",
          key: j.id,
          value: j.title + " · " + j.company,
        })
        .then(({ error }) => {
          if (error) {
            if (error.code !== "23505") seen.current.delete(j.id);
            return;
          }
          state((o) => ({
            ...o,
            alert: { ...o.alert, [j.id]: j.title + " · " + j.company },
          }));
          if (alerts.browser && window.Notification?.permission === "granted") {
            localStorage.setItem("discover:" + userId + j.id, "1");
            new Notification(j.title, { body: j.company, tag: j.id });
          }
        });
    }
  }, [jobs, s, userId, alerts]);
  const sorted = jobs
    .filter(
      (j) =>
        (!domain || j.domain === domain) &&
        (tab === "Dismissed" ? j.dismissed : f.dismissed || !j.dismissed) &&
        (tab !== "Following" || s.follow?.[j.domain]) &&
        (tab === "Saved"
          ? !j.dismissed && (j.saved || j.started || j.a?.status === "Saved")
          : (!j.saved && !j.started) || domain || tab === "Following") &&
        (f.applied || !j.applied) &&
        filter(j, f),
    )
    .sort((a, b) =>
      tab === "Newest" || sort === "Newest"
        ? (Date.parse(b.posted) || 0) - (Date.parse(a.posted) || 0)
        : sort === "Salary"
          ? (b.max || b.min || 0) - (a.max || a.min || 0)
          : b.rank - a.rank,
    );
  const position = index % Math.max(1, sorted.length);
  const shown = compact
    ? sorted.slice(0, limit)
    : sorted.slice(position, position + 1);
  const first = shown[0]?.id;
  useEffect(() => {
    if (first && !s.view?.[first]) {
      const t = setTimeout(() => put("view", first, true), 300);
      return () => clearTimeout(t);
    }
  }, [first, s.view, put]);
  async function act(j, x) {
    if (busy) return;
    if ((x === "dismissed" && j.dismissed) || (x === "saved" && j.saved))
      x = "restored";
    msg("");
    if (x === "company") {
      company(j.domain);
      view("For You");
      set({});
      return;
    }
    if (x === "Follow company")
      return put(
        "follow",
        j.domain,
        s.follow?.[j.domain] ? null : { name: j.company },
      );
    if (x === "Find recruiters") return people(j);
    if (x === "Share job") {
      try {
        await navigator.clipboard.writeText(j.source);
        msg("Job link copied");
      } catch {
        msg(j.source);
      }
      return;
    }
    if (x === "Report listing") {
      const reason = prompt("What’s expired or incorrect?");
      if (reason && (await put("report", j.id, reason)))
        msg("Report saved for review.");
      return;
    }
    lock(true);
    try {
      if (x === "started" || x === "submitted") {
        const confirmed = x === "submitted";
        if (confirmed && !confirm("Confirm you submitted this application?"))
          return;
        if (j.applied) {
          if (!confirmed) window.open(j.url, "_blank", "noopener,noreferrer");
          return;
        }
        if (!confirmed && j.url.startsWith("https://"))
          window.open(j.url, "_blank", "noopener,noreferrer");
        const row = await track(db, userId, j, j.a, confirmed);
        setData((d) => ({
          ...d,
          apps: [row, ...d.apps.filter((a) => a.id !== row.id)],
        }));
        msg(
          confirmed
            ? "Application tracked."
            : "Started. Confirm submission under Saved.",
        );
      }
      if (await put("job", j.id, x)) {
        remember(
          ["saved", "dismissed"].includes(x)
            ? {
                id: j.id,
                old: s.job?.[j.id],
                history: s.history?.[j.id],
                title: j.title,
              }
            : null,
        );
        await put("history", j.id, {
          domain: j.domain,
          title: j.title,
          action: x,
        });
      }
    } catch (e) {
      msg(e.message);
    } finally {
      lock(false);
    }
  }
  if (!data)
    return (
      <div className="discover">
        {loadError ? (
          <p role="alert">
            {loadError} <button onClick={load}>Retry</button>
          </p>
        ) : (
          <div aria-label="Loading opportunities" className="skeleton" />
        )}
      </div>
    );
  const career = data.p.careerProfiles?.find((c) => c.id === prefs?.profile);
  return (
    <div className="discover">
      <div className="discover-heading"><span className="discover-kicker">YOUR CAREER, IN MOTION</span><h1>Find your next move<span>.</span></h1><p>Explore your matches. Save the jobs you like.</p></div>
      {loadError && <p role="alert">{loadError} <button onClick={load}>Retry</button></p>}
      <div className="discover-workspace">
      <aside className="discover-sidebar" aria-label="Search and preferences">
      <div className="sidebar-heading">Refine your search</div>
      <div className="row search-controls">
        {["keywords", "location"].map((k) => (
          <input
            key={k}
            type="search"
            aria-label={fields[k]}
            placeholder={
              k === "keywords" ? "Job title or keywords" : "Location"
            }
            value={f[k] || ""}
            onChange={(e) => set({ ...f, [k]: e.target.value })}
          />
        ))}
        <button onClick={() => toggle(!compact)}>
          {compact ? "Card view" : "List view"}
        </button>
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          {["Compatibility", "Newest", "Salary"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <Searches {...{ f, set, put, jobs }} data={s.search || {}} />
      <details>
        <summary>Match preferences</summary>
        <form
          key={JSON.stringify(prefs)}
          onSubmit={(e) => {
            e.preventDefault();
            put(
              "settings",
              "profile",
              Object.fromEntries(
                [...new FormData(e.target)].filter(([, v]) => v),
              ),
            );
          }}
        >
          <div className="grid">
            <label>
              Career profile
              <select name="profile" defaultValue={prefs?.profile}>
                <option value="">Main profile</option>
                {data.p.careerProfiles?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            {Object.entries(preferences).map(([k, n]) => (
              <label key={k}>
                {n}
                <input
                  name={k}
                  defaultValue={prefs?.[k]}
                  placeholder={
                    ["returning", "enrolled"].includes(k)
                      ? "yes or no"
                      : "Use profile"
                  }
                />
              </label>
            ))}
          </div>
          <button>Save preferences</button>
        </form>
        <button
          onClick={async () => {
            const { error } = await db
              .from("discover_state")
              .delete()
              .eq("user_id", userId)
              .in("kind", ["history", "view"]);
            if (!error) state((o) => ({ ...o, history: {}, view: {} }));
          }}
        >
          Reset recommendation history
        </button>
      </details>
      <details>
        <summary>Notifications · {Object.keys(s.alert || {}).length}</summary>
        <p>Checked while Discover is open. Quiet hours use your local time.</p>
        <Inputs
          schema={{
            enabled: "In-app alerts", extension:"Show recent alerts in the extension",
            score: "Minimum fit %",
            company: "Companies",
            title: "Roles",
            location: "Locations",
            type: "Employment type",
            from: "Quiet from",
            until: "Until",
          }}
          value={draft || alerts || {}}
          change={edit}
        />
        <button
          onClick={async () => {
            if (
              await put("settings", "alerts", {
                ...(draft || alerts),
                browser: alerts?.browser,
                zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              })
            ) {
              edit(null);
              msg("Alert preferences saved.");
            }
          }}
        >
          Save alerts
        </button>
        {window.Notification && (
          <button
            onClick={async () =>
              put("settings", "alerts", {
                ...alerts,
                browser:
                  !alerts?.browser &&
                  (await Notification.requestPermission()) === "granted",
              })
            }
          >
            {alerts?.browser ? "Disable" : "Allow"} browser notifications
          </button>
        )}
        {Object.entries(s.alert || {}).map(([id, label]) => (
          <p key={id}>{label}</p>
        ))}
      </details>
      </aside>
      <section className="discover-results" aria-label="Job opportunities">
      <div className="row discover-tabs">
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              jump(0);
              view(t);
              company("");
              more(20);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Following" &&
        Object.entries(s.follow || {}).map(([d, v]) => (
          <button
            key={d}
            onClick={() => {
              company(d);
              view("For You");
            }}
          >
            {v.name}
          </button>
        ))}
      {domain && (
        <Employer
          {...{ domain, jobs, put, ...data }}
          jobs={jobs}
          follows={s.follow || {}}
          close={() => company("")}
        />
      )}
      <div className="row">
        <strong>{sorted.length} opportunities</strong>
        {!compact && sorted.length > 1 && (
          <>
            <button
              onClick={() =>
                jump((position + sorted.length - 1) % sorted.length)
              }
            >
              Previous
            </button>
            {position + 1} / {sorted.length}
            <button onClick={() => jump(position + 1)}>Next</button>
          </>
        )}
        {Object.entries(f)
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <button key={k} onClick={() => set({ ...f, [k]: "" })}>
              {fields[k]} {v} ×
            </button>
          ))}
        <button onClick={() => set({})}>Clear all</button>
      </div>
      <p role="status">{notice}</p>
      {undo && (
        <button
          disabled={busy}
          onClick={async () => {
            if (await put("job", undo.id, undo.old)) {
              await put("history", undo.id, undo.history);
              remember(null);
            }
          }}
        >
          Undo · {undo.title}
        </button>
      )}
      {person && (
        <>
          <button onClick={() => people(null)}>Close contacts</button>
          <People
            key={person.id}
            j={person}
            contacts={data.contacts}
            career={career}
          />
        </>
      )}
      {!sorted.length && (
        <div className="panel">
          {jobs.length
            ? "No matching opportunities in this view."
            : "No verified openings available yet."}
        </div>
      )}
      {shown.map((j) => (
        <Card
          key={j.id}
          j={j}
          compact={compact}
          following={!!s.follow?.[j.domain]}
          act={(x) => act(j, x)}
        >
          <h3>Why am I seeing this?</h3>
          <p>
            {j.confidence}% evidence coverage. Fit does not predict an interview
            or offer.
          </p>
          {j.evidence.map(([k, v, w]) => (
            <p key={k}>
              {k} · {Math.round(v * 100)}% match · weight {w}%
            </p>
          ))}
          {[
            "requiredSkills",
            "preferredSkills",
            "matches",
            "gaps",
            "degree",
            "graduation",
            "sponsorship",
            "season",
            "labels",
            "attribution",
          ].map((k) => (
            <p key={k}>
              {k} · {String(j[k] || "") || "Unknown"}
            </p>
          ))}
          <p>
            {j.recruiter ? "Recruiter available" : "Recruiter unknown"} ·{" "}
            {j.alumni ? "Alumni available" : "Alumni unknown"}
          </p>
        </Card>
      ))}
      {shown
        .filter((j) => j.started && !j.applied)
        .map((j) => (
          <button key={j.id} onClick={() => act(j, "submitted")}>
            I applied · {j.company} · {j.title}
          </button>
        ))}
      {compact && limit < sorted.length && (
        <button onClick={() => more(limit + 20)}>Show more</button>
      )}
      </section>
      </div>
    </div>
  );
}
