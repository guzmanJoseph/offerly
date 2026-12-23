import { canonical } from "./model.js";
export function existing(j, apps) {
  return apps.find(
    (a) =>
      a.discover_id === j.id ||
      [canonical(j.url), canonical(j.source)]
        .filter(Boolean)
        .includes(canonical(a.job_url)),
  );
}
export async function track(db, user_id, j, app, confirmed) {
  if (!j.url.startsWith("https://")) throw Error("Invalid employer link");
  if (app && !confirmed) return app;
  const status = confirmed ? "Applied" : "Saved";
  const date_applied = confirmed
    ? new Date().toLocaleDateString("sv-SE")
    : null;
  const table = db.from("applications");
  const q = app
    ? table
        .update({ status, date_applied, updated_at: new Date().toISOString() })
        .eq("id", app.id)
        .eq("user_id", user_id)
        .eq("status", "Saved")
    : table.insert({
        user_id,
        job_url: j.url,
        role: j.title,
        company: j.company,
        location: j.location || "",
        priority: "Medium",
        discover_id: j.id,
        status,
        date_applied,
      });
  const { data, error } = await q.select("*").single();
  if (error) throw Error("Refresh applications before trying again.");
  return data;
}
