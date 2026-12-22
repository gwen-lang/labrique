import type { Config } from "@netlify/functions";
import { jobStore, JOB_ID, type Job } from "../../src/lib/jobs";
import { classifyError, runPipeline } from "../../src/lib/pipeline";
import { updateCreation, type Creation } from "../../src/lib/creations";
import { GenerationFailed } from "../../src/lib/generate";

/** Note the outcome for the library and the dashboard. Never fails the generation. */
async function record(jobId: string, createdAt: number, change: Partial<Creation>) {
  try {
    await updateCreation(jobId, createdAt, (c) => ({ ...c, ...change }));
  } catch (error) {
    console.error("could not update the creation record", error);
  }
}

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
    const { title, partCount, priceEur, costEur, stats } = result;
    await record(jobId, job.createdAt, { status: "done", title, partCount, priceEur, costEur, ai: stats });
  } catch (error) {
    console.error("generation failed", error);
    await store.setJSON(jobId, {
      status: "error",
      createdAt: job.createdAt,
      error: classifyError(error),
    } satisfies Job);
    await record(jobId, job.createdAt, {
      status: "error",
      error: classifyError(error),
      ai: error instanceof GenerationFailed ? error.stats : undefined,
    });
  }
};

export default handler;

export const config: Config = { background: true };
