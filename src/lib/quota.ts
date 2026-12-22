// Spending guard for the generator: every generation costs Claude API credit.
// Counts live in Netlify Blobs so they hold across function instances.

import { createHash, timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";

/** Generations allowed per day for the whole site (override with GENERATE_DAILY_LIMIT). */
const DAILY_LIMIT = Number(process.env.GENERATE_DAILY_LIMIT) || 10;
/** Generations allowed per visitor (IP) per day (override with GENERATE_PER_VISITOR_LIMIT). */
const PER_VISITOR_LIMIT = Number(process.env.GENERATE_PER_VISITOR_LIMIT) || 3;

/** Extra daily allowance for the owner's private test link (/create?test=<key>). */
const TEST_DAILY_LIMIT = Number(process.env.GENERATE_TEST_DAILY_LIMIT) || 30;

// Only the SHA-256 of the key is stored here; GENERATE_TEST_KEY_SHA256 overrides it.
const TEST_KEY_SHA256 = process.env.GENERATE_TEST_KEY_SHA256 || "908b82107d3c18c2242585a1936dcf69732823c774d259b4fe1b58e9d5cf1343";

export function isTester(key: string | null | undefined) {
  if (!key) return false;
  const got = createHash("sha256").update(key).digest();
  return timingSafeEqual(got, Buffer.from(TEST_KEY_SHA256, "hex"));
}

type Day = { total: number; visitors: Record<string, number> };

// Conditional writes (onlyIfMatch / onlyIfNew) keep the count exact; a stale
// read only costs a retry.
const store = () => getStore("generate-quota");

/** Generations used today against the limits, for the dashboard. */
export async function quotaToday() {
  const day = new Date().toISOString().slice(0, 10);
  const used = async (key: string) => {
    await store().setJSON(key, { total: 0, visitors: {} } satisfies Day, { onlyIfNew: true });
    return ((await store().get(key, { type: "json" })) as Day | null)?.total ?? 0;
  };
  const [site, test] = await Promise.all([used(day), used(`${day}-test`)]);
  return { site, siteLimit: DAILY_LIMIT, perVisitor: PER_VISITOR_LIMIT, test, testLimit: TEST_DAILY_LIMIT };
}

/**
 * Reserve one generation for this visitor today. Returns null when allowed,
 * or which limit was hit.
 */
export async function takeQuota(ip: string, tester = false): Promise<null | "visitor" | "daily"> {
  const day0 = new Date().toISOString().slice(0, 10);
  // The test link has its own counter, so testing never uses up the public quota.
  const key = tester ? `${day0}-test` : day0;
  const visitor = createHash("sha256").update(`${day0}:${ip}`).digest("hex").slice(0, 16);

  // Reading a key that does not exist yet hangs on Netlify (seen 2026-12-22),
  // so create today's counter first; this is a no-op when it already exists.
  await store().setJSON(key, { total: 0, visitors: {} } satisfies Day, { onlyIfNew: true });

  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await store().getWithMetadata(key, { type: "json" });
    const day: Day = (current?.data as Day | undefined) ?? { total: 0, visitors: {} };
    if (day.total >= (tester ? TEST_DAILY_LIMIT : DAILY_LIMIT)) return "daily";
    if (!tester && (day.visitors[visitor] ?? 0) >= PER_VISITOR_LIMIT) return "visitor";

    day.total += 1;
    day.visitors[visitor] = (day.visitors[visitor] ?? 0) + 1;
    const res = current
      ? await store().setJSON(key, day, { onlyIfMatch: current.etag })
      : await store().setJSON(key, day, { onlyIfNew: true });
    if (res.modified) return null;
  }
  // Too much contention: refuse rather than overspend.
  return "daily";
}
