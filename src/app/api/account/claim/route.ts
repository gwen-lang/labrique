import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser, sameOrigin } from "@/lib/auth";
import { mapLimit } from "@/lib/blob-json";
import { claimCreation } from "@/lib/creations";
import { JOB_ID } from "@/lib/jobs";
import { claimOrder, ORDER_ID } from "@/lib/orders";

// POST {jobs, orders}: after signing in, keep what this browser made before.

const bodySchema = z.object({
  jobs: z.array(z.string().regex(JOB_ID)).max(30),
  orders: z.array(z.object({ id: z.string().regex(ORDER_ID), token: z.string().min(1).max(64) })).max(30),
});

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const jobs = await mapLimit(parsed.data.jobs, 5, (id) => claimCreation(id, user.id));
  const orders = await mapLimit(parsed.data.orders, 5, (o) => claimOrder(o.id, o.token, user.id));
  return NextResponse.json({ creations: jobs.filter(Boolean).length, orders: orders.filter(Boolean).length });
}
