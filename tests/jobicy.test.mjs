import test from "node:test";
import assert from "node:assert/strict";
import { read } from "../scripts/discover-feed.mjs";
import config from "../discover.sources.json" with { type: "json" };

const feed = config.find((s) => s.provider === "jobicy");
const job = {
  id: 1,
  companyName: "Example",
  jobTitle: "Engineer",
  url: "https://jobicy.com/jobs/1-example",
  pubDate: "2026-12-01",
  jobDescription: "<p>Build &amp; test</p>",
};
function page(item, nextCursor = null) {
  return Response.json({
    success: true,
    jobCount: 1,
    jobs: [item],
    nextCursor,
    hasMore: !!nextCursor,
  });
}
test("Jobicy follows cursors, credits the source and separates employers", async () => {
  const jobs = await read(feed, (url) =>
    url.searchParams.get("cursor") === "page+2"
      ? page({
          ...job,
          id: 2,
          url: "https://jobicy.com/jobs/2-other",
          companyName: "Other",
        })
      : page(job, "page+2"),
  );
  assert.equal(jobs.length, 2);
  assert.notEqual(jobs[0].domain, jobs[1].domain);
  assert.equal(jobs[0].source, job.url);
  assert.equal(jobs[0].attribution, "Jobicy");
  assert.equal(jobs[0].description, "Build & test");
});
test("Jobicy excludes expired jobs and rejects unsafe or partial snapshots", async () => {
  assert.deepEqual(
    await read(feed, () => page({ ...job, expiryDate: "2000-01-01" })),
    [],
  );
  await assert.rejects(
    read(feed, () => page({ ...job, url: "https://example.test/" })),
  );
  await assert.rejects(
    read(feed, () => Response.json({ jobs: [], hasMore: true })),
  );
});
