import type { Config } from "@netlify/functions";
import { jobStore, JOB_ID, type Job } from "../../src/lib/jobs";
import { classifyError, runPipeline } from "../../src/lib/pipeline";

// Generation takes longer than a normal request allows, so it runs here
// (up to 15 minutes) and writes its result to the job in Blobs.
const handler = async (req: Request) => {
  const { jobId } = (await req.json().catch(() => ({}))) as { jobId?: string };
  if (!jobId || !JOB_ID.test(jobId)) return;

  const store = jobStore();
  const job = (await store.get(jobId, { type: "json" })) as Job | null;
  if (!job || job.status !== "pending") return; // already handled (e.g. a retry)

  await store.setJSON(jobId, { ...job, status: "running" } satisfies Job);
  try {
    const result = await runPipeline(job.input);
    await store.setJSON(jobId, { status: "done", createdAt: job.createdAt, result } satisfies Job);
  } catch (error) {
    console.error("generation failed", error);
    await store.setJSON(jobId, {
      status: "error",
      createdAt: job.createdAt,
      error: classifyError(error),
    } satisfies Job);
  }
};

export default handler;

export const config: Config = { background: true };
