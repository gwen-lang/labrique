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
