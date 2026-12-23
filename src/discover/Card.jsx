import { useRef, useState, useEffect } from "react";
export function Card({ j, act, compact, children, following }) {
  const [open, set] = useState(false),
    start = useRef();
  useEffect(() => {
    if (compact) return;
    function key(e) {
      if (
        (e.target !== document.body && !e.target.closest(".job-card")) ||
        e.target.closest("input, textarea, select, button, a, summary, [contenteditable]") ||
        e.repeat ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey
      )
        return;
      if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        act(e.key === "ArrowLeft" ? "dismissed" : "saved");
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [act, compact]);
  return (
    <article className={compact ? "job-card compact" : "job-card swipe-card"}
      onTouchStart={(e) => {
        start.current = e.target.closest("button,a,input,summary,select")
          ? null
          : e.touches[0];
      }}
      onTouchEnd={(e) => {
        const a = start.current,
          b = e.changedTouches[0];
        if (!a || compact) return;
        const dx = b.clientX - a.clientX;
        if (Math.abs(dx) > Math.max(70, Math.abs(b.clientY - a.clientY) * 2)) {
          e.preventDefault();
          act(dx > 0 ? "saved" : "dismissed");
        }
      }}
    >
      <div className="card-eyebrow">YOUR NEXT OPPORTUNITY <span>✦</span></div>
      <div className="row card-company">
        {!j.logo && <span className="company-avatar" aria-hidden="true">{j.company?.charAt(0)}</span>}
        {j.logo && (
          <img width="42" alt="" referrerPolicy="no-referrer" src={j.logo} />
        )}
        <button onClick={() => act("company")}>{j.company}</button>
        <small className={j.tone}>
          {j.age}
          {j.repost ? " · Possible repost" : ""}
        </small>
        <strong>{j.fit}</strong>
      </div>
      <h2>
        <button onClick={() => set(!open)}>{j.title}</button>
      </h2>
      {j.attribution && j.source && (
        <a href={j.source} target="_blank" rel="noopener noreferrer">
          Source · {j.attribution}
        </a>
      )}
      <p>
        {[j.location, j.workplace, j.type, j.level, j.salary]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <div className="row">
        <button aria-expanded={open} onClick={() => set(!open)}>
          {open ? "Show less" : "View full description"}
        </button>
        {[
          "Follow company",
          "Find recruiters",
          "Share job",
          "Report listing",
        ].map((x) => (
          <button key={x} onClick={() => act(x)}>
            {x === "Follow company" && following ? "Unfollow" : x}
          </button>
        ))}
      </div>
      {open && (
        <>
          <p style={{ whiteSpace: "pre-wrap" }}>
            {j.description || "Description unavailable"}
          </p>
          {children}
        </>
      )}
      {!compact && <p className="swipe-hint">
        <span className="desktop-card-hint">Use the buttons below or press <kbd>←</kbd> to pass and <kbd>→</kbd> to save.</span>
        <span className="touch-card-hint">Swipe left to pass · Swipe right to save</span>
      </p>}
      <div className="row actions">
        <button onClick={() => act("dismissed")}>
          {j.dismissed ? "Restore" : "Pass"}
        </button>
        <button onClick={() => act("saved")}>
          {j.saved ? "Unsave" : "Save job"}
        </button>
        <button className="primary" onClick={() => act("started")}>
          Apply ↗
        </button>
      </div>
    </article>
  );
}
export function People({ j, contacts, career }) {
  const people = contacts.filter(
    (x) => x.company?.toLowerCase() === j.company.toLowerCase(),
  );
  const rank = (x) =>
    ["recruit", "university", "hiring", "referral", "alumni"].findIndex((k) =>
      String(x.role + " " + x.relationship_type)
        .toLowerCase()
        .includes(k),
    );
  const sorted = people.sort(
    (a, b) => (rank(a) < 0 ? 9 : rank(a)) - (rank(b) < 0 ? 9 : rank(b)),
  );
  return (
    <section className="panel">
      <h3>Who can help me get this job?</h3>
      {sorted.map((x) => (
        <p key={x.id}>
          {x.name} · {x.role}
        </p>
      ))}
      {j.contact && <p>Listed contact · {j.contact}</p>}
      <div className="row">
        <a
          className="link"
          target="_blank"
          rel="noreferrer"
          href={
            "https://www.linkedin.com/search/results/people/?keywords=" +
            encodeURIComponent(j.company + " recruiter " + j.title)
          }
        >
          Search LinkedIn
        </a>
        <a className="link" href="/networking">
          Offerly Connect
        </a>
      </div>
      <label>
        Outreach draft
        <textarea
          rows="5"
          defaultValue={`Hi ${sorted[0]?.name || "there"}, I’m interested in the ${j.title} opening at ${j.company}. ${career?.summary || ""} Could you share what the team values most in a candidate?`}
        />
      </label>
    </section>
  );
}
