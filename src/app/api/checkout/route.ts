import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { getJob, JOB_ID } from "@/lib/jobs";
import { createOrder, shippingSchema } from "@/lib/orders";

// POST {jobId, lang, shipping} -> fresh BuyMeBricks stock and price check for
// the delivery country, then an order awaiting payment.
// Nothing is charged or reserved here.

const bodySchema = z.object({
  jobId: z.string().regex(JOB_ID),
  lang: z.enum(["fr", "en"]),
  shipping: shippingSchema,
});

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => String(i.path.at(-1))))];
    return NextResponse.json({ error: "invalid", fields }, { status: 400 });
  }
  const { jobId, lang, shipping } = parsed.data;
  const job = await getJob(jobId);
  if (job?.status !== "done") return NextResponse.json({ error: "not_found" }, { status: 404 });
  try {
    const out = await createOrder({
      jobId,
      jobCreatedAt: job.createdAt,
      userId: (await currentUser())?.id,
      lang,
      result: job.result,
      shipping,
    });
    if ("error" in out) return NextResponse.json({ error: out.error }, { status: 409 });
    const { order } = out;
    return NextResponse.json({
      orderId: order.id,
      token: order.token,
      priceEur: order.quote.priceEur,
      source: order.quote.source,
    });
  } catch (e) {
    console.error("checkout failed", e);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
