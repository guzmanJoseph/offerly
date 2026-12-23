import { score, profile } from "../src/discover/model.js";
import { notify } from "../src/discover/alerts.js";
import { existing } from "../src/discover/tracking.js";

// Only opted-in accounts. The same unique key protects browser and scheduled writes.
export async function dispatch(db) {
  const query = async (sql, args) => (await db.query(sql, args)).rows;
  const accounts = await query(
    "select user_id from discover_state where kind='settings' and key='alerts' and value->>'enabled'='true'",
  );
  if (!accounts.length) return;
  const jobs = await query(
    "select id,details from discover_jobs where expired is null order by discovered desc",
  );
  for (const { user_id } of accounts) {
    const s = Object.create(null);
    for (const r of await query(
      "select kind,key,value from discover_state where user_id=$1",
      [user_id],
    ))
      (s[r.kind] ??= Object.create(null))[r.key] = r.value;
    const apps = await query(
      "select role,job_url,discover_id,status from applications where user_id=$1",
      [user_id],
    );
    const [row] = await query(
      "select profile_data from autofill_profiles where user_id=$1",
      [user_id],
    );
    const p = profile(
      row?.profile_data || {},
      s.settings?.profile || {},
      apps,
      [],
    );
    const notices = [];
    for (const row of jobs) {
      if (row.details.expires && Date.parse(row.details.expires) <= Date.now()) continue;
      const j = { ...row.details, id: row.id };
      if (
        existing(j, apps) ||
        ["saved", "dismissed", "started"].includes(s.job?.[j.id])
      )
        continue;
      const result = score(j, p);
      if (notify({ ...j, ...result }, s))
        notices.push([j.id, j.title + " · " + j.company]);
    }
    for (let i = 0; i < notices.length; i += 100)
      await db.query(
        "insert into discover_state(user_id,kind,key,value) select $1,'alert',v->>0,v->1 from jsonb_array_elements($2::jsonb) v on conflict do nothing",
        [user_id, JSON.stringify(notices.slice(i, i + 100))],
      );
  }
}
