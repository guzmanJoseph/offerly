import { setTimeout as pause } from "node:timers/promises";
const endpoints = {
  jobicy: () => "https://jobicy.com/api/jobs?count=100&industry=engineering",
  greenhouse: (b) =>
    "https://boards-api.greenhouse.io/v1/boards/" + b + "/jobs?content=true",
  lever: (b) => "https://api.lever.co/v0/postings/" + b + "?mode=json",
  ashby: (b) =>
    "https://api.ashbyhq.com/posting-api/job-board/" +
    b +
    "?includeCompensation=true",
  direct: (_, s) => s.feed,
};
export function safe(url, hosts) {
  const u = new URL(url);
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    !hosts.includes(u.host)
  )
    throw Error("Unverified URL");
  return u.href;
}
export async function read(s, get = fetch) {
  if (
    !s.enabled ||
    !s.permission ||
    !s.verified ||
    !Object.hasOwn(endpoints, s.provider)
  )
    throw Error("Source not approved");
  const base = endpoints[s.provider](encodeURIComponent(s.board), s);
  const all = [];
  let cursor;
  const cursors = new Set();
  for (let i = 0; i < 50; i++) {
    const url = new URL(safe(base, s.hosts));
    if (s.provider === "lever") {
      url.searchParams.set("skip", i * 100);
      url.searchParams.set("limit", 100);
    }
    if (s.provider === "direct") url.searchParams.set("page", i + 1);
    if (cursor) url.searchParams.set("cursor", cursor);
    if (i) await pause(Math.max(1000, s.delay || 0));
    const r = await get(url, {
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    });
    if (r.status !== 200)
      throw Object.assign(Error("HTTP " + r.status), {
        retry: r.headers?.get("retry-after"),
      });
    const data = await r.json(),
      rows = Array.isArray(data) ? data : data.jobs;
    if (!Array.isArray(rows) || data.error || data.partial)
      throw Error("Incomplete feed");
    if (s.provider === "jobicy") {
      if (
        !data.success ||
        data.jobCount !== rows.length ||
        typeof data.hasMore !== "boolean" ||
        data.hasMore !== !!data.nextCursor ||
        (data.hasMore &&
          (typeof data.nextCursor !== "string" || cursors.has(data.nextCursor)))
      )
        throw Error("Incomplete Jobicy page");
      cursor = data.nextCursor;
      cursors.add(cursor);
    }
    for (const v of rows) {
      if (s.provider === "jobicy") {
        const company = v.companyName?.trim();
        const url = safe(v.url, s.hosts);
        if (
          !company ||
          !v.jobTitle?.trim() ||
          !Number.isSafeInteger(v.id) ||
          !url.startsWith("https://jobicy.com/jobs/") ||
          !Number.isFinite(Date.parse(v.pubDate)) ||
          (v.expiryDate && !Number.isFinite(Date.parse(v.expiryDate)))
        )
          throw Error("Invalid Jobicy record");
        if (v.expiryDate && Date.parse(v.expiryDate) <= Date.now()) continue;
        all.push({
          id: String(v.id),
          requisition: "jobicy:" + v.id,
          company,
          domain: "jobicy:" + (v.companySlug || company.toLowerCase()),
          title: v.jobTitle.trim(),
          url,
          source: url,
          attribution: "Jobicy",
          location: v.jobGeo,
          workplace: "Remote",
          level: v.jobLevel,
          type: v.jobType?.join(", "),
          posted: v.pubDate,
          expires: v.expiryDate,
          description: (v.jobDescription || v.jobExcerpt || "")
            .replace(/<[^>]*>/g, " ")
            .replace(/&amp;/g, "&")
            .replace(/&nbsp;|\s+/g, " ")
            .trim(),
          min: v.salaryMin,
          max: v.salaryMax,
          currency: v.salaryCurrency,
          period: v.salaryPeriod,
        });
        continue;
      }
      if (v.isListed === false) continue;
      const raw =
        s.provider === "direct"
          ? v
          : {
              id: v.id,
              title: v.title || v.text,
              url: v.applyUrl || v.absolute_url,
              source: v.jobUrl || v.hostedUrl || v.absolute_url,
              description: v.descriptionPlain || v.descriptionText || v.content,
              location:
                v.location?.name || v.categories?.location || v.location,
              type: v.employmentType || v.categories?.commitment,
              workplace: v.workplaceType,
              posted: v.publishedAt,
              requisition: v.requisition_id,
              min: v.salaryRange?.min,
              max: v.salaryRange?.max,
              currency: v.salaryRange?.currency,
              period: v.salaryRange?.interval,
            };
      if (
        !raw.id ||
        !raw.title?.trim() ||
        (typeof raw.location === "object" && raw.location)
      )
        throw Error("Invalid listing");
      all.push({
        ...raw,
        id: String(raw.id),
        company: s.company,
        domain: s.domain,
        url: safe(raw.url, s.hosts),
        source: safe(raw.source || raw.url, s.hosts),
        logo: s.logo ? safe(s.logo, s.hosts) : null,
        attribution: s.attribution,
      });
    }
    if (
      s.provider === "lever" ? rows.length < 100 : !data.hasMore && !data.next
    ) {
      if (
        (data.meta?.total != null && data.meta.total !== all.length) ||
        new Set(all.map((j) => j.id)).size !== all.length
      )
        throw Error("Incomplete snapshot");
      return all;
    }
    if (!["lever", "direct", "jobicy"].includes(s.provider))
      throw Error("Unexpected pagination");
  }
  throw Error("Page cap");
}
