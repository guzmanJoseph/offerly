import { dispatch } from "./discover-alerts.mjs";
import pg from "pg";
import fs from "node:fs";
import { read } from "./discover-feed.mjs";
import { canonical, duplicate, norm } from "../src/discover/model.js";
export async function sync(db, s, get) {
  const q = (...args) => db.query(...args);
  if (!s.enabled) return;
  const { rows } = await q(
    "select next_run>now() as wait from discover_sources where id=$1",
    [s.id],
  );
  if (rows[0]?.wait) return;
  await q(
    "insert into discover_employers values($1,$2) on conflict(domain) do update set name=excluded.name",
    [s.domain, s.company],
  );
  await q(
    "insert into discover_sources(id,domain,provider,permission) values($1,$2,$3,$4) on conflict(id) do update set permission=excluded.permission",
    [s.id, s.domain, s.provider, s.permission],
  );
  try {
    const jobs = await read(s, get);
    if (!jobs.length && !s.allowEmpty) throw Error("Confirm empty feed");
    await q("begin");
    await q("update discover_records set active=false where source=$1", [s.id]);
    const candidates = (
      await q("select id,details,expired from discover_jobs where domain=$1", [
        s.domain,
      ])
    ).rows;
    for (const j of jobs) {
      j.url = canonical(j.url);
      if (j.posted && !Number.isFinite(Date.parse(j.posted)))
        throw Error("Invalid publication date");
      const old = candidates.find((x) => duplicate(x.details, j));
      if (
        !old &&
        candidates.some(
          (x) =>
            norm(x.details.title) === norm(j.title) &&
            x.details.location === j.location &&
            x.expired,
        )
      )
        j.repost = true;
      const id = old?.id || crypto.randomUUID();
      if (!old) candidates.push({ id, details: j });
      await q(
        "insert into discover_jobs(id,domain,url,title_key,details) values($1,$2,$3,$4,$5) on conflict(id) do update set details=excluded.details,url=excluded.url,title_key=excluded.title_key,verified=now(),expired=null",
        [id, s.domain, j.url, norm(j.title), j],
      );
      await q(
        "insert into discover_records values($1,$2,$3,true,$4) on conflict(source,external_id) do update set active=true,job=excluded.job,details=excluded.details",
        [s.id, j.id, id, j],
      );
    }
    await q(
      "update discover_jobs j set expired=now() where domain=$1 and expired is null and not exists(select 1 from discover_records r where r.job=j.id and active)",
      [s.domain],
    );
    await q(
      "update discover_sources set last_success=now(),next_run=now()+$2*interval '1 minute' where id=$1",
      [s.id, Math.max(60, s.minutes || 1440)],
    );
    await q("insert into discover_runs(source,result) values($1,$2)", [
      s.id,
      "verified " + jobs.length,
    ]);
    await q("commit");
  } catch (e) {
    await q("rollback");
    const wait =
      Number(e.retry) * 1000 || Date.parse(e.retry) - Date.now() || 0;
    await q(
      "update discover_sources set next_run=now()+$2*interval '1 second' where id=$1",
      [s.id, Math.max(3600, (s.minutes || 1440) * 60, Math.ceil(wait / 1000))],
    );
    await q("insert into discover_runs(source,result) values($1,$2)", [
      s.id,
      e.message.slice(0, 90),
    ]);
    throw e;
  }
}
if (import.meta.main) {
  const config = JSON.parse(
    fs.readFileSync(
      process.env.DISCOVER_CONFIG || "discover.sources.json",
      "utf8",
    ),
  );
  if (!config.some((s) => s.enabled)) {
    console.log("No approved feeds enabled");
    process.exit(0);
  }
  if (!process.env.DISCOVER_DATABASE_URL)
    throw Error("Set DISCOVER_DATABASE_URL");
  const db = new pg.Client({
    connectionString: process.env.DISCOVER_DATABASE_URL,
  });
  await db.connect();
  try {
    if (
      !(await db.query("select pg_try_advisory_lock(87543126) as ok")).rows[0]
        .ok
    )
      throw Error("Sync already running");
    for (const s of config)
      try {
        await sync(db, s);
      } catch {
        console.error("Failed", s.id);
        process.exitCode = 1;
      }
    await dispatch(db);
  } finally {
    await db.end();
  }
}
