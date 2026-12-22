// One small record per generated model, next to the (large) job that holds the
// model itself. It says who made it and what it cost, so the customer's library
// and the admin dashboard never have to open the models.
//
// Netlify Blobs "creations":  <YYYY-MM>/<jobId>   -> Creation
// Netlify Blobs "user-index": <userId>/creations/<jobId> and <userId>/orders/<orderId>
// The month comes from the creation time, which the job also has, so either
// one leads to the other.

import { getStore } from "@netlify/blobs";
import { listKeys, mapLimit, readJson, readMany, updateJson } from "./blob-json";
import type { GenerationStats, SizeId } from "./generate";
import { getJob, jobStore, type Job } from "./jobs";
import type { GenerateError } from "./pipeline";

export type Creation = {
  id: string;
  createdAt: number;
  lang: "fr" | "en";
  status: "running" | "done" | "error";
  userId?: string;
  /** Made with the owner's private test link. */
  tester?: boolean;
  size?: SizeId;
  prompt?: string;
  hasPhoto?: boolean;
  title?: string;
  partCount?: number;
  priceEur?: number;
  costEur?: number;
  error?: GenerateError;
  /** Claude tokens and cost. Also set on failures when known. */
  ai?: GenerationStats;
  orderIds?: string[];
  /** Taken out of the customer's library. */
  deletedAt?: number;
};

const store = () => getStore({ name: "creations", consistency: "strong" });
const index = () => getStore({ name: "user-index", consistency: "strong" });
export const thumbStore = () => getStore("thumbs");

export const monthOf = (ms: number) => new Date(ms).toISOString().slice(0, 7);
const keyOf = (c: { id: string; createdAt: number }) => `${monthOf(c.createdAt)}/${c.id}`;

/** A generation stops at 15 minutes; after that "running" means it died. */
const STALE_MS = 16 * 60 * 1000;
const settle = (c: Creation): Creation =>
  c.status === "running" && Date.now() - c.createdAt > STALE_MS ? { ...c, status: "error", error: "failed" } : c;

export async function saveCreation(c: Creation) {
  await store().setJSON(keyOf(c), c);
  if (c.userId) await index().setJSON(`${c.userId}/creations/${c.id}`, { createdAt: c.createdAt });
}

export async function getCreation(id: string, createdAt: number) {
  const c = await readJson<Creation>(store(), keyOf({ id, createdAt }));
  return c && settle(c);
}

export const updateCreation = (id: string, createdAt: number, change: (c: Creation) => Creation) =>
  updateJson<Creation>(store(), keyOf({ id, createdAt }), change);

/** Creations made since a date (all of them without one), newest first. */
export async function listCreations(since = 0): Promise<Creation[]> {
  const from = monthOf(since);
  const keys = (await listKeys(store())).filter((k) => k.slice(0, 7) >= from);
  const rows = await readMany<Creation>(store(), keys);
  return rows.filter((c) => c.createdAt >= since).map(settle).sort((a, b) => b.createdAt - a.createdAt);
}

async function indexed(userId: string, kind: "creations" | "orders") {
  const prefix = `${userId}/${kind}/`;
  const keys = await listKeys(index(), prefix);
  return mapLimit(keys, 25, async (key) => ({
    id: key.slice(prefix.length),
    createdAt: (await readJson<{ createdAt: number }>(index(), key))?.createdAt ?? 0,
  }));
}

export async function userCreations(userId: string): Promise<Creation[]> {
  const refs = await indexed(userId, "creations");
  const rows = await mapLimit(refs, 25, (r) => getCreation(r.id, r.createdAt));
  return rows
    .filter((c): c is Creation => c !== null && c.userId === userId && !c.deletedAt)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export const userOrderIds = async (userId: string) => (await indexed(userId, "orders")).map((r) => r.id);
export const indexOrder = (userId: string, order: { id: string; createdAt: number }) =>
  index().setJSON(`${userId}/orders/${order.id}`, { createdAt: order.createdAt });

/** Give a creation made before signing in to the user, unless it has an owner. */
export async function claimCreation(jobId: string, userId: string) {
  const job = await getJob(jobId);
  if (!job) return false;
  const c = await updateCreation(jobId, job.createdAt, (cur) => (cur.userId || cur.deletedAt ? cur : { ...cur, userId }));
  if (c?.userId !== userId) return false;
  await index().setJSON(`${userId}/creations/${jobId}`, { createdAt: job.createdAt });
  return true;
}

/** The user's own creation, or null. */
export async function ownCreation(jobId: string, userId: string) {
  const job = await getJob(jobId);
  if (!job) return null;
  const c = await getCreation(jobId, job.createdAt);
  return c && c.userId === userId && !c.deletedAt ? c : null;
}

/**
 * Take a creation out of the customer's library. The model, its picture and the
 * words they typed are erased, unless an order needs the model (its building
 * instructions). Size and AI cost stay, for the accounts.
 */
export async function deleteCreation(c: Creation, userId: string) {
  const fresh = await updateCreation(c.id, c.createdAt, (cur) =>
    cur.orderIds?.length
      ? { ...cur, deletedAt: Date.now() }
      : { ...cur, deletedAt: Date.now(), prompt: undefined, title: undefined },
  );
  await index().delete(`${userId}/creations/${c.id}`);
  if (!fresh?.orderIds?.length) await Promise.all([jobStore().delete(c.id), thumbStore().delete(c.id)]);
}

/** Forget everything that ties this user to creations and orders. */
export async function forgetUser(userId: string) {
  for (const c of await userCreations(userId)) await deleteCreation(c, userId);
  const all = (await listCreations()).filter((c) => c.userId === userId);
  for (const c of all) await updateCreation(c.id, c.createdAt, (cur) => ({ ...cur, userId: undefined, prompt: undefined }));
  for (const key of await listKeys(index(), `${userId}/`)) await index().delete(key);
}

/** The record for a job made before records existed. */
function fromJob(id: string, job: Job): Creation {
  const base = { id, createdAt: job.createdAt };
  if (job.status === "done") {
    const r = job.result;
    // Prompt, photo and language were not kept with finished jobs back then.
    return { ...base, lang: "fr", status: "done", size: r.size, title: r.title, partCount: r.partCount, priceEur: r.priceEur, costEur: r.costEur, ai: r.stats };
  }
  if (job.status === "error") return { ...base, lang: "fr", status: "error", error: job.error };
  const { lang, size, prompt, image } = job.input;
  return { ...base, lang, status: "running", size, prompt, hasPhoto: Boolean(image) };
}

/** Add records for older jobs, a batch at a time. Returns how many are left. */
export async function backfill(batch = 15) {
  const known = new Set((await listKeys(store())).map((k) => k.slice(8)));
  const missing = (await listKeys(jobStore())).filter((id) => !known.has(id));
  let added = 0;
  await mapLimit(missing.slice(0, batch), 5, async (id) => {
    const job = await getJob(id);
    if (!job) return;
    const c = fromJob(id, job);
    const res = await store().setJSON(keyOf(c), c, { onlyIfNew: true });
    if (res.modified) added++;
  });
  return { added, left: Math.max(0, missing.length - batch) };
}
