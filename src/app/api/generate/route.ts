import { NextResponse } from "next/server";
import { SIZES, type SizeId } from "@/lib/generate";
import { jobStore, JOB_ID, type Job } from "@/lib/jobs";
import type { GenerateInput } from "@/lib/pipeline";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type ImageType = (typeof IMAGE_TYPES)[number];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// Basic per-instance rate limit while the generator is an unlisted prototype.
const hits = new Map<string, number[]>();
const LIMIT = 6;
const WINDOW_MS = 60 * 60 * 1000;
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

/** Start a generation job. The work runs in the generate-background function. */
export async function POST(request: Request) {
  const ip = request.headers.get("x-nf-client-connection-ip") ?? request.headers.get("x-forwarded-for") ?? "unknown";
  if (limited(ip)) return NextResponse.json({ error: "busy" }, { status: 429 });

  let body: { prompt?: string; image?: string; lang?: string; size?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const prompt = body.prompt?.trim().slice(0, 500) || undefined;
  const lang = body.lang === "en" ? "en" : "fr";
  const size: SizeId = body.size && body.size in SIZES ? (body.size as SizeId) : "M";

  let image: GenerateInput["image"];
  if (body.image) {
    const match = /^data:(image\/[a-z]+);base64,(.+)$/.exec(body.image);
    if (!match || !IMAGE_TYPES.includes(match[1] as ImageType))
      return NextResponse.json({ error: "bad_image" }, { status: 400 });
    if ((match[2].length * 3) / 4 > MAX_IMAGE_BYTES)
      return NextResponse.json({ error: "image_too_large" }, { status: 413 });
    image = { mediaType: match[1] as ImageType, data: match[2] };
  }
  if (!prompt && !image) return NextResponse.json({ error: "empty" }, { status: 400 });

  const jobId = crypto.randomUUID();
  const job: Job = { status: "pending", createdAt: Date.now(), input: { prompt, image, lang, size } };
  await jobStore().setJSON(jobId, job);

  const res = await fetch(new URL("/.netlify/functions/generate-background", request.url), {
    method: "POST",
    body: JSON.stringify({ jobId }),
  });
  if (!res.ok && res.status !== 202) {
    console.error("could not start background generation", res.status);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
  return NextResponse.json({ jobId }, { status: 202 });
}

/** Poll a job: { status } while running, then { status: "done", result } or { status: "error", error }. */
export async function GET(request: Request) {
  const jobId = new URL(request.url).searchParams.get("job") ?? "";
  if (!JOB_ID.test(jobId)) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const job = (await jobStore().get(jobId, { type: "json" })) as Job | null;
  if (!job) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (job.status === "done") return NextResponse.json({ status: "done", result: job.result });
  if (job.status === "error") return NextResponse.json({ status: "error", error: job.error });
  const stale = Date.now() - job.createdAt > 10 * 60 * 1000;
  return NextResponse.json(stale ? { status: "error", error: "failed" } : { status: job.status });
}
