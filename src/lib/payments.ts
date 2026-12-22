// Card payment with Stripe Checkout (hosted page: card details never touch
// our site). Turned on by the env var STRIPE_SECRET_KEY. For now Gwen sets a
// test-mode key on Deploy Previews only, so the live site keeps payment off.
//
// A payment is confirmed in two independent ways, whichever comes first:
// - the customer comes back to the order page with ?session_id=… and we ask
//   Stripe for that session;
// - Stripe calls /api/webhooks/stripe (STRIPE_WEBHOOK_SECRET).
// Both end in fulfilOrder(), which only acts once.

import Stripe from "stripe";
import { checkItems, retailPriceEur } from "./buymebricks";
import { fulfilOrder, getOrder, QUOTE_TTL_MS, saveOrder, type Order } from "./orders";

export const paymentsEnabled = () => Boolean(process.env.STRIPE_SECRET_KEY);

let client: Stripe | null = null;
const stripe = () => (client ??= new Stripe(process.env.STRIPE_SECRET_KEY!));

const cents = (eur: number) => Math.round(eur * 100);

export type PayError = "payments_off" | "not_payable" | "parts_unavailable" | "not_shippable" | "price_changed";

/**
 * Stripe Checkout page for an order awaiting payment. A quote older than 30
 * minutes is checked again with BuyMeBricks first; if the price moved, the
 * order gets the new price and the customer is asked to confirm it.
 */
export async function startPayment(
  order: Order,
  origin: string,
  acceptedPriceEur?: number,
): Promise<{ url: string } | { error: PayError; priceEur?: number }> {
  if (!paymentsEnabled()) return { error: "payments_off" };
  if (order.status !== "awaiting_payment") return { error: "not_payable" };

  if (Date.now() - order.quote.checkedAt > QUOTE_TTL_MS) {
    const check = await checkItems(order.items, order.shipping.country);
    if (!check.shippable) return { error: "not_shippable" };
    if (check.unavailable.length > 0) return { error: "parts_unavailable" };
    if (check.totals) {
      order.quote = {
        checkedAt: Date.now(),
        costEur: check.totals.total,
        shippingEur: check.totals.shipping,
        priceEur: retailPriceEur(check.totals.total),
        source: "api",
      };
    } else {
      order.quote = { ...order.quote, checkedAt: Date.now() };
    }
    await saveOrder(order);
  }
  if (acceptedPriceEur !== undefined && cents(acceptedPriceEur) !== cents(order.quote.priceEur)) {
    return { error: "price_changed", priceEur: order.quote.priceEur };
  }

  const back = `${origin}/${order.lang}/order/${order.id}?k=${order.token}`;
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    locale: order.lang,
    customer_email: order.shipping.email,
    client_reference_id: order.id,
    metadata: { orderId: order.id },
    payment_intent_data: { metadata: { orderId: order.id } },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "eur",
          unit_amount: cents(order.quote.priceEur),
          product_data: {
            name: `Brique Brique · ${order.title}`,
            description: order.lang === "fr" ? `Kit de ${order.partCount} pièces, livraison incluse` : `${order.partCount}-part kit, delivery included`,
          },
        },
      },
    ],
    // The quote is only good for so long: the page closes after 30 minutes.
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    success_url: `${back}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: back,
  });
  order.payment = { sessionId: session.id, amountCents: cents(order.quote.priceEur) };
  await saveOrder(order);
  return { url: session.url! };
}

/** Mark the order paid if this Stripe session really paid for it, in full. */
export async function confirmSession(session: Stripe.Checkout.Session) {
  const orderId = session.metadata?.orderId ?? session.client_reference_id;
  if (!orderId) return "no_order" as const;
  const order = await getOrder(orderId);
  if (!order) return "no_order" as const;
  if (session.payment_status !== "paid") return "not_paid" as const;
  if (session.currency !== "eur" || session.amount_total !== order.payment?.amountCents) {
    console.error("Stripe amount mismatch", { orderId, amount: session.amount_total, expected: order.payment?.amountCents });
    return "mismatch" as const;
  }
  if (order.status === "awaiting_payment") {
    order.payment = {
      ...order.payment,
      paidAt: Date.now(),
      paymentIntent: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id,
    };
    await fulfilOrder(order);
  }
  return "paid" as const;
}

/** Return from Stripe: look the session up rather than trusting the URL. */
export async function confirmReturn(order: Order, sessionId: string) {
  if (!paymentsEnabled() || order.status !== "awaiting_payment" || order.payment?.sessionId !== sessionId) return;
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  await confirmSession(session);
}

export function verifyStripeEvent(raw: string, signature: string | null) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !signature || !process.env.STRIPE_SECRET_KEY) return null;
  try {
    return stripe().webhooks.constructEvent(raw, signature, secret);
  } catch {
    return null;
  }
}
