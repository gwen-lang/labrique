// Spending guard for the generator: every generation costs Claude API credit.
// Counts live in Netlify Blobs so they hold across function instances.

import { createHash } from "node:crypto";
import { getStore } from "@netlify/blobs";

/** Generations allowed per day for the whole site (override with GENERATE_DAILY_LIMIT). */
const DAILY_LIMIT = Number(process.env.GENERATE_DAILY_LIMIT) || 10;
/** Generations allowed per visitor (IP) per day (override with GENERATE_PER_VISITOR_LIMIT). */
const PER_VISITOR_LIMIT = Number(process.env.GENERATE_PER_VISITOR_LIMIT) || 3;

type Day = { total: number; visitors: Record<string, number> };

// Conditional writes (onlyIfMatch / onlyIfNew) keep the count exact; a stale
// read only costs a retry.
const store = () => getStore("generate-quota");

/**
 * Reserve one generation for this visitor today. Returns null when allowed,
 * or which limit was hit.
 */
export async function takeQuota(ip: string): Promise<null | "visitor" | "daily"> {
  const key = new Date().toISOString().slice(0, 10);
  const visitor = createHash("sha256").update(`${key}:${ip}`).digest("hex").slice(0, 16);

  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await store().getWithMetadata(key, { type: "json" });
    const day: Day = (current?.data as Day | undefined) ?? { total: 0, visitors: {} };
    if (day.total >= DAILY_LIMIT) return "daily";
    if ((day.visitors[visitor] ?? 0) >= PER_VISITOR_LIMIT) return "visitor";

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
