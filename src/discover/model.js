export const norm = (x) =>
  String(x ?? "")
    .toLowerCase()
    .replace(/\bsoftware developer\b|\bswe\b/g, "software engineer")
    .replace(/\bjs\b/g, "javascript")
    .replace(/react\.javascript/g, "react")
    .replace(/\bpostgres\b/g, "postgresql")
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
export const list = (x) =>
  String(x ?? "")
    .split(/[,;\n]/)
    .map(norm)
    .filter(Boolean);
export const canonical = (x) => {
  try {
    const u = new URL(x);
    for (const k of [...u.searchParams.keys()])
      if (/^utm_|^gh_src$/.test(k)) u.searchParams.delete(k);
    u.searchParams.sort();
    return u.href;
  } catch {
    return "";
  }
};
export function duplicate(a, b) {
  if (a.domain !== b.domain) return false;
  if (a.requisition && b.requisition) return a.requisition === b.requisition;
  if (canonical(a.url) && canonical(a.url) === canonical(b.url)) return true;
  return (
    norm(a.title) === norm(b.title) &&
    a.location &&
    norm(a.location) === norm(b.location) &&
    a.posted &&
    a.posted === b.posted &&
    a.description?.length > 150 &&
    norm(a.description) === norm(b.description) &&
    a.type === b.type &&
    a.workplace === b.workplace
  );
}
export function age(j, now = Date.now()) {
  const d = (now - Date.parse(j.posted)) / 86400000;
  return d >= 0
    ? {
        age:
          (d < 1
            ? "Posted within 24 hours"
            : "Posted " + Math.floor(d) + " days ago") +
          " · " +
          new Date(j.posted).toLocaleDateString(),
        tone: d < 1 ? "fresh" : d <= 3 ? "recent" : d <= 7 ? "week" : "",
      }
    : {
        age:
          "Posting date unknown · First discovered " +
          new Date(j.discovered).toLocaleDateString(),
      };
}
export const contains = (x, y) => !!norm(y) && norm(x).includes(norm(y));
export const any = (x, y) => list(y).some((t) => contains(x, t));
export function profile(p, settings, apps, history) {
  const c = p.careerProfiles?.find((x) => x.id === settings.profile) || {},
    e = p.education?.[0] || {};
  return {
    titles: c.roles || p.preferredJobTitles,
    skills: [p.skills, c.skills],
    major: e.degree,
    degree: e.degreeType,
    school: e.school,
    graduation: e.endDate,
    level: p.careerStage,
    location: [p.preferredLocations, p.regions, p.countries],
    workplace: p.arrangements,
    type: p.opportunities,
    industry: c.industries || p.industries,
    background: [
      ...(p.experience || []).map((e) => e.jobTitle),
      ...(p.projects || []).map((e) => e.description),
      c.projects,
    ]
      .filter(Boolean)
      .join(" "),
    prior: apps.map((x) => x.role),
    history,
    ...settings,
  };
}
export function interest(j, p) {
  let n = any(j.title, p.prior) ? 2 : 0;
  if (j.schools && list(j.schools).includes(norm(p.school))) n += 2;
  if (
    j.season &&
    p.availability &&
    contains(j.season, p.availability.slice(0, 4))
  )
    n++;
  if (j.startDate && p.availability && j.startDate.slice(0, 7) < p.availability)
    n -= 3;
  if (p.salary && j.max != null && +p.salary > j.max) n -= 2;
  for (const h of p.history || [])
    if (any(j.title, h.title) || h.domain === j.domain)
      n += h.action === "dismissed" ? -1 : 1;
  return Math.min(5, Math.max(-3, n)) + (any(j.company, p.companies) ? 4 : 0);
}
export const weights = {
  skills: 30,
  title: 20,
  experience: 15,
  education: 15,
  location: 10,
  type: 5,
  industry: 5,
};
export function score(j, p, w = weights) {
  const evidence = [],
    labels = [],
    gaps = [],
    matches = [];
  const add = (k, values) => {
    if (values.length)
      evidence.push([
        k,
        values.reduce((a, b) => a + Number(b), 0) / values.length,
        w[k],
      ]);
  };
  const check = (x, y) => (x && list(y).length ? [any(x, y)] : []);
  const skills = list(p.skills);
  const part = (k) =>
    list(k).map((s) => {
      const ok =
        skills.includes(s) ||
        (
          " " +
          norm(p.background).replace(/[^a-z0-9+#.]+/g, " ") +
          " "
        ).includes(" " + s + " ");
      (ok ? matches : gaps).push(s);
      return ok;
    });
  if (skills.length || p.background?.match(/[a-z]{3}/i)) {
    const req = part(j.requiredSkills);
    add("skills", [...req, ...req, ...part(j.preferredSkills)]);
  }
  add("title", check(j.title, p.titles));
  add(
    "experience",
    check(
      j.level,
      /student|graduate|early career/i.test(p.level)
        ? "entry,intern,graduate"
        : p.level,
    ),
  );
  add("location", [
    ...check(
      [j.location, j.city, j.state, j.country].filter(Boolean).join(" "),
      p.location,
    ),
    ...check(j.workplace, p.workplace),
  ]);
  add("industry", check(j.industry, p.industry));
  add("type", check(j.type, p.type));
  const edu = [...check(j.degree, p.degree), ...check(j.majors, p.major)];
  if (any(j.majors, p.major)) labels.push("Relevant to your major");
  if (list(j.schools).includes(norm(p.school)))
    labels.push("University recruiting program");
  if (/new grad|rotation|campus|intern/i.test(j.title))
    labels.push("Early career opportunity");
  const month = (x) => {
    const t = String(x || "").match(/^(?:(\d{2})\/)?(\d{4})(?:-(\d{2}))?$/);
    return t ? Number(t[2]) * 12 + Number(t[1] || t[3] || 0) : 0;
  };
  const grad = month(p.graduation),
    lo = month(j.gradFrom),
    hi = month(j.gradTo);
  if (j.returnRequired) labels.push("Requires returning to school");
  if (grad && (lo || hi)) {
    const ok =
      (!lo || grad >= lo) &&
      (!hi || grad <= hi + (/^\d{4}$/.test(j.gradTo) ? 12 : 0));
    edu.push(ok);
    labels.push(
      ok ? "Matches your graduation date" : "Outside graduation window",
    );
  } else labels.push("Graduation eligibility unclear");
  if (j.returnRequired || j.enrollmentRequired) {
    const confirmed =
      (!j.returnRequired || p.returning === "yes") &&
      (!j.enrollmentRequired || p.enrolled === "yes");
    if (!confirmed) {
      const no =
        (j.returnRequired && p.returning === "no") ||
        (j.enrollmentRequired && p.enrolled === "no");
      labels.push(
        no
          ? "Enrollment requirement not met"
          : "Enrollment eligibility unclear",
      );
      if (no) edu.push(false);
    }
  }
  add("education", edu);
  const confidence = evidence.reduce((n, x) => n + x[2], 0);
  const percent = confidence
    ? Math.round(
        (100 * evidence.reduce((n, x) => n + x[1] * x[2], 0)) / confidence,
      )
    : null;
  return {
    percent,
    confidence,
    fit:
      (percent == null ? "" : percent + "% fit") +
      (confidence < 40 ? " · Limited match data" : ""),
    labels,
    gaps,
    matches,
    evidence,
  };
}
export const fields = {
  title: "Title",
  keywords: "Keywords",
  company: "Company",
  location: "Location",
  city: "City",
  state: "State",
  country: "Country",
  workplace: "Workplace",
  type: "Employment type",
  level: "Experience level",
  season: "Season",
  graduation: "Graduation requirements",
  sponsorship: "Sponsorship",
  size: "Company size",
  industry: "Industry",
  degree: "Degree",
  min: "Minimum salary",
  max: "Maximum salary",
  currency: "Currency",
  period: "Pay period",
  days: "Posted within days",
  score: "Minimum fit %",
  exclude: "Exclude companies",
  omit: "Exclude keywords",
  lat: "Your latitude",
  lon: "Your longitude",
  radius: "Distance (miles)",
  recruiter: "Recruiter available",
  alumni: "Alumni available",
  applied: "Include applied",
  dismissed: "Include dismissed",
};
export function filter(j, f = {}) {
  const text = [
    j.company,
    j.title,
    j.description,
    j.requiredSkills,
    j.preferredSkills,
  ].join(" ");
  for (const k of Object.keys(fields)) {
    const v = f[k];
    if (!v && v !== 0) continue;
    if (k === "keywords") {
      if (
        !norm(v)
          .split(" ")
          .every((t) => contains(text, t))
      )
        return false;
    } else if (k === "exclude" || k === "omit") {
      if (any(k === "exclude" ? j.company : text, v)) return false;
    } else if (k === "days") {
      if (!(Date.now() - Date.parse(j.posted) <= v * 86400000)) return false;
    } else if (k === "score") {
      if (j.percent == null || j.percent < +v) return false;
    } else if (k === "min" || k === "max") {
      if (
        k === "min" ? j.max == null || j.max < +v : j.min == null || j.min > +v
      )
        return false;
    } else if (k === "radius") {
      if (
        !Number.isFinite(parseFloat(f.lat)) ||
        !Number.isFinite(parseFloat(f.lon)) ||
        j.lat == null ||
        j.lon == null
      )
        return false;
      const r = Math.PI / 180;
      if (
        !(
          3959 *
            Math.acos(
              Math.min(
                1,
                Math.sin(f.lat * r) * Math.sin(j.lat * r) +
                  Math.cos(f.lat * r) *
                    Math.cos(j.lat * r) *
                    Math.cos((f.lon - j.lon) * r),
              ),
            ) <=
          +v
        )
      )
        return false;
    } else if (k === "recruiter" || k === "alumni") {
      if (!j[k]) return false;
    } else if (k === "sponsorship") {
      if (norm(j[k]) !== norm(v)) return false;
    } else if (
      !["lat", "lon", "applied", "dismissed"].includes(k) &&
      !any(
        k === "location"
          ? [j.location, j.state, j.city, j.country].join(" ")
          : j[k],
        v,
      )
    )
      return false;
  }
  return true;
}
