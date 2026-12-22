// Generation jobs live in Netlify Blobs so the long-running background
// function and the polling API route can share them.

import { getStore } from "@netlify/blobs";
import type { GenerateError, GenerateInput, GenerateResult } from "./pipeline";

export type Job =
  | { status: "pending"; createdAt: number; input: GenerateInput }
  | { status: "running"; createdAt: number; input: GenerateInput }
  | { status: "done"; createdAt: number; result: GenerateResult }
  | { status: "error"; createdAt: number; error: GenerateError };

export const jobStore = () => getStore({ name: "generate-jobs", consistency: "strong" });

export const JOB_ID = /^[0-9a-f-]{36}$/;

/**
 * Read a job, or null. Reading a key that does not exist can hang on Netlify
 * Blobs (seen 2026-12-22), so give up after a few seconds.
 */
export async function getJob(id: string): Promise<Job | null> {
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000));
  const read = jobStore().get(id, { type: "json" }) as Promise<Job | null>;
  return Promise.race([read, timeout]);
}
