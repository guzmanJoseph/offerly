import test from "node:test";
import assert from "node:assert/strict";
import { score, filter, duplicate, age } from "../src/discover/model.js";
const j = {
  title: "Software Developer",
  state: "Florida",
  level: "Entry-level",
  type: "Full time",
  posted: new Date().toISOString(),
  requiredSkills: "JS, React.js, Postgres",
  gradTo: "2027-06",
  returnRequired: true,
};
test("Florida New Grad SWE", () => {
  const result = score(j, {
    graduation: "05/2027",
    skills: "JavaScript,React,PostgreSQL",
    titles: "Software Engineer",
    level: "Student",
  });
  assert.equal(result.percent, 100);
  assert(result.labels.includes("Enrollment eligibility unclear"));
  assert(
    filter(
      { ...j, ...result },
      {
        title: "Software Engineer",
        location: "Florida",
        level: "entry level",
        type: "full-time",
        days: 7,
        score: 75,
      },
    ),
  );
  assert(!filter(j, { score: 75 }));
  assert.equal(score(j, {}).percent, null);
  assert.equal(age(j).tone, "fresh");
  assert(!duplicate({ ...j, requisition: "a" }, { ...j, requisition: "b" }));
});
import { notify } from "../src/discover/alerts.js";
import { read } from "../scripts/discover-feed.mjs";
import { existing, track } from "../src/discover/tracking.js";
test("alerts exclude seen, applied and dismissed even for overlapping searches", () => {
  const s = {
    settings: { alerts: { enabled: true } },
    search: {
      a: { alerts: true, filters: {} },
      b: { alerts: true, filters: {} },
    },
  };
  assert(notify({ ...j, id: "one" }, s));
  for (const flag of ["dismissed", "applied"])
    assert(!notify({ ...j, [flag]: true }, s));
  assert(!notify({ ...j, id: "one" }, { ...s, alert: { one: true } }));
});
test("feed fails closed on missing permission, redirects, rate limits and foreign apply links", async () => {
  const s = {
    provider: "direct",
    enabled: true,
    verified: true,
    permission: "fixture",
    feed: "https://example.test",
    hosts: ["example.test"],
  };
  await assert.rejects(read({ ...s, permission: "" }));
  for (const status of [302, 429, 503])
    await assert.rejects(read(s, () => new Response(null, { status })));
  await assert.rejects(
    read(s, () =>
      Response.json([{ id: 1, title: "Test", url: "https://other.test" }]),
    ),
  );
});
test("starting an application preserves identity and stays Saved", async () => {
  const job = { ...j, id: "one", url: "https://example.test/a" };
  const db = {
    from: () => ({
      insert: (data) => ({ select: () => ({ single: () => ({ data }) }) }),
    }),
  };
  const a = await track(db, "owner", job, null, false);
  assert.equal(a.status, "Saved");
  assert.equal(a.date_applied, null);
  assert.equal(existing(job, [a]), a);
});
test("senior interests, distinct technologies and incomplete data", () => {
  assert.equal(
    score(
      { level: "Senior", requiredSkills: "Java" },
      { level: "Senior", skills: "JavaScript" },
    ).gaps[0],
    "java",
  );
  assert.equal(score(j, { titles: "Designer,Software Engineer" }).percent, 100);
  assert(!filter(j, { sponsorship: "no" }));
  assert(!filter(j, { exclude: "Example", radius: 15 }));
});
