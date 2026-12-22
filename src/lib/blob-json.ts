// Small helpers for JSON records in Netlify Blobs.

import type { Store } from "@netlify/blobs";

const giveUp = (ms = 4000) => new Promise<null>((resolve) => setTimeout(() => resolve(null), ms));

/** Read a record, or null. A missing key can hang on Netlify Blobs, so give up after 4 s. */
export async function readJson<T>(store: Store, key: string): Promise<T | null> {
  return Promise.race([store.get(key, { type: "json" }) as Promise<T | null>, giveUp()]);
}

/** Change an existing record without losing a write made at the same time. */
export async function updateJson<T>(store: Store, key: string, change: (value: T) => T): Promise<T | null> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await Promise.race([store.getWithMetadata(key, { type: "json" }), giveUp()]);
    if (!current) return null;
    const next = change(current.data as T);
    const res = await store.setJSON(key, next, { onlyIfMatch: current.etag });
    if (res.modified) return next;
  }
  throw new Error(`too many concurrent writes on ${key}`);
}

export async function listKeys(store: Store, prefix?: string): Promise<string[]> {
  const { blobs } = await store.list(prefix ? { prefix } : undefined);
  return blobs.map((b) => b.key);
}

/** Run fn over items, a few at a time. */
export async function mapLimit<A, B>(items: A[], limit: number, fn: (item: A) => Promise<B>): Promise<B[]> {
  const out = new Array<B>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

export async function readMany<T>(store: Store, keys: string[]): Promise<T[]> {
  const rows = await mapLimit(keys, 25, (k) => readJson<T>(store, k));
  return rows.filter((r) => r !== null) as T[];
}
