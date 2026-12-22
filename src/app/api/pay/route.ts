import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrder, ORDER_ID, tokenMatches } from "@/lib/orders";
import { startPayment } from "@/lib/payments";

// POST {orderId, token, priceEur} -> {url} of the Stripe Checkout page.

const bodySchema = z.object({
  orderId: z.string().regex(ORDER_ID),
  token: z.string().min(1).max(64),
  priceEur: z.number().positive().optional(),
});

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const order = await getOrder(parsed.data.orderId);
  if (!order || !tokenMatches(order, parsed.data.token)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  try {
    const out = await startPayment(order, new URL(request.url).origin, parsed.data.priceEur);
    if ("error" in out) return NextResponse.json(out, { status: 409 });
    return NextResponse.json(out);
  } catch (e) {
    console.error("payment start failed", e);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
