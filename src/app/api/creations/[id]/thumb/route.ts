import { thumbStore } from "@/lib/creations";
import { getJob, JOB_ID } from "@/lib/jobs";
import { renderThumb } from "@/lib/thumb";

// The picture of a model, drawn the first time it is asked for. Like the model
// itself, anyone who has its (unguessable) id can see it.

export async function GET(_request: Request, ctx: RouteContext<"/api/creations/[id]/thumb">) {
  const { id } = await ctx.params;
  if (!JOB_ID.test(id)) return new Response(null, { status: 404 });
  const store = thumbStore();
  const { blobs } = await store.list({ prefix: id });
  let image = blobs.length ? await store.get(id, { type: "arrayBuffer" }) : null;
  if (!image) {
    const job = await getJob(id);
    if (job?.status !== "done") return new Response(null, { status: 404 });
    image = new Uint8Array(renderThumb(job.result.bricks, job.result.colours)).buffer;
    await store.set(id, image);
  }
  return new Response(image, { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=604800" } });
}
