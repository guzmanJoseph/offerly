import { fields, filter } from "./model";
const choices = {
  workplace: ["Remote", "Hybrid", "On-site"],
  type: ["Internship", "Full time", "Part time", "Contract", "Co-op"],
  level: ["Entry level", "Associate", "Mid level", "Senior"],
  returning: ["yes", "no"],
  enrolled: ["yes", "no"],
};
export function Inputs({ schema, value, change }) {
  return (
    <div className="grid">
      {Object.entries(schema).map(([k, name]) => {
        const flag = [
          "recruiter",
          "alumni",
          "applied",
          "dismissed",
          "enabled","extension",
          "browser",
          "following",
        ].includes(k);
        const props = {
          value: value[k] ?? "",
          onChange: (e) =>
            change({ ...value, [k]: flag ? e.target.checked : e.target.value }),
        };
        return (
          <label key={k}>
            {name}
            {choices[k] ? (
              <select {...props}>
                <option value="">Any</option>
                {choices[k].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            ) : flag ? (
              <input type="checkbox" {...props} checked={!!value[k]} />
            ) : (
              <input
                {...props}
                type={
                  [
                    "min",
                    "max",
                    "score",
                    "lat",
                    "lon",
                    "radius",
                    "days",
                  ].includes(k)
                    ? "number"
                    : ["from", "until"].includes(k)
                      ? "time"
                      : "text"
                }
              />
            )}
          </label>
        );
      })}
    </div>
  );
}
export function Searches({ f, set, put, data, jobs }) {
  const save = (id = crypto.randomUUID(), old = {}) => {
    const name = prompt("Search name", old.name || "");
    if (name?.trim())
      put("search", id, { ...old, name, filters: f, last: Date.now() });
  };
  return (
    <details>
      <summary>Filters and saved searches</summary>
      <Inputs schema={fields} value={f} change={set} />
      <p>
        Use commas for alternatives. Distance requires both coordinates.
        Listings without the requested data are excluded.
      </p>
      <button onClick={() => save()}>Save search</button>
      {Object.entries(data).map(([id, s]) => (
        <div className="row" key={id}>
          <button
            onClick={() => {
              set(s.filters);
              put("search", id, { ...s, last: Date.now() });
            }}
          >
            {s.name} ·{" "}
            {
              jobs.filter(
                (j) =>
                  Date.parse(j.discovered) > s.last && filter(j, s.filters),
              ).length
            }{" "}
            new
          </button>
          <button onClick={() => save(id, s)}>
            Replace with current filters
          </button>
          <button
            onClick={() => {
              const name = prompt("Rename", s.name);
              if (name) put("search", id, { ...s, name });
            }}
          >
            Rename
          </button>
          <button
            onClick={() =>
              put("search", crypto.randomUUID(), {
                ...s,
                name: s.name + " copy",
                alerts: false,
              })
            }
          >
            Duplicate
          </button>
          <button
            aria-pressed={!!s.alerts}
            onClick={() => put("search", id, { ...s, alerts: !s.alerts })}
          >
            Alerts {s.alerts ? "on" : "off"}
          </button>
          <button onClick={() => put("search", id, null)}>Delete</button>
        </div>
      ))}
    </details>
  );
}
export function Employer({
  domain,
  jobs,
  apps,
  contacts,
  follows,
  put,
  close,
}) {
  const roles = jobs.filter((j) => j.domain === domain),
    j = roles[0],
    name = j?.company || follows[domain]?.name;
  return (
    <section className="panel">
      <button onClick={close}>All companies</button>
      <h2>{name}</h2>
      <p>
        {j?.industry} · {roles.length} open ·{" "}
        {roles.filter((x) => x.percent >= 75).length} strong matches ·{" "}
        {roles.filter((x) => x.saved).length} saved ·{" "}
        {roles.filter((x) => filter(x, { days: 7 })).length} recent
      </p>
      {j?.website?.startsWith("https://") && (
        <a href={j.website} target="_blank" rel="noreferrer">
          Website ↗
        </a>
      )}
      <p>
        Applications ·{" "}
        {apps
          .filter((a) => a.company === name)
          .map((a) => a.role + " (" + a.status + ")")
          .join(", ") || "None"}
      </p>
      <p>
        Contacts ·{" "}
        {contacts
          .filter((c) => c.company === name)
          .map((c) => c.name)
          .join(", ") || "None"}
      </p>
      <button
        onClick={() => put("follow", domain, follows[domain] ? null : { name })}
      >
        {follows[domain] ? "Unfollow" : "Follow company"}
      </button>
      {follows[domain] && (
        <button
          onClick={() =>
            put("follow", domain, { name, alerts: !follows[domain].alerts })
          }
        >
          Relevant alerts {follows[domain].alerts ? "on" : "off"}
        </button>
      )}
    </section>
  );
}
