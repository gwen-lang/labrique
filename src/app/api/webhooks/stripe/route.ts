import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { confirmSession, verifyStripeEvent } from "@/lib/payments";

// Stripe webhook: checkout.session.completed and
// checkout.session.async_payment_succeeded. Signed with STRIPE_WEBHOOK_SECRET.

export async function POST(request: Request) {
  const raw = await request.text();
  const event = verifyStripeEvent(raw, request.headers.get("stripe-signature"));
  if (!event) return NextResponse.json({ error: "bad_signature" }, { status: 400 });
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const outcome = await confirmSession(event.data.object as Stripe.Checkout.Session);
    return NextResponse.json({ received: true, outcome });
  }
  return NextResponse.json({ received: true });
}
