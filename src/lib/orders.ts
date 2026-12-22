// Customer orders, kept in Netlify Blobs ("orders"), keyed by order id.
// Flow: quote (fresh stock + price check for the delivery country) ->
// awaiting_payment -> paid (Stripe, later) -> supplier order at BuyMeBricks ->
// processing -> shipped, with tracking from the BuyMeBricks webhook.

import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { z } from "zod";
import { checkItems, placeSupplierOrder, retailPriceEur, type SupplierShipping } from "./buymebricks";
import type { GenerateResult } from "./pipeline";
import { COUNTRIES, NEEDS_STATE } from "./orders-shared";

export { COUNTRIES, NEEDS_STATE };

export const shippingSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(120),
    phone: z.string().trim().regex(/^\+?[0-9 ().-]{6,20}$/),
    line1: z.string().trim().min(3).max(120),
    line2: z.string().trim().max(120).optional(),
    postalCode: z.string().trim().min(2).max(12),
    city: z.string().trim().min(1).max(80),
    state: z.string().trim().max(40).optional(),
    country: z.enum(COUNTRIES),
  })
  .refine((s) => !NEEDS_STATE.has(s.country) || Boolean(s.state), { path: ["state"] });

export type OrderStatus =
  | "awaiting_payment"
  | "paid"
  | "submitted"
  | "processing"
  | "shipped"
  | "cancelled"
  | "needs_attention";

export type Tracking = { carrier?: string; number?: string; url?: string };

export type Order = {
  id: string;
  /** Secret in the customer's order link. */
  token: string;
  jobId: string;
  lang: "fr" | "en";
  createdAt: number;
  title: string;
  partCount: number;
  items: { itemId: string; quantity: number }[];
  shipping: SupplierShipping;
  quote: {
    checkedAt: number;
    /** What BuyMeBricks would charge us (EUR, VAT incl.), or null offline. */
    costEur: number | null;
    shippingEur: number | null;
    /** What the customer pays (EUR). */
    priceEur: number;
    source: "api" | "estimate";
  };
  status: OrderStatus;
  /** Stripe Checkout: the session that may pay this order, and the amount it must charge. */
  payment?: { sessionId: string; amountCents: number; paidAt?: number; paymentIntent?: string };
  tracking?: Tracking;
  /** Supplier webhook event ids already applied (dedupe). */
  events: string[];
  history: { at: number; status: OrderStatus; note?: string }[];
};

export const ORDER_ID = /^[0-9a-f-]{36}$/;
const store = () => getStore({ name: "orders", consistency: "strong" });

/** Reading a key that doesn't exist can hang on Netlify Blobs: give up after 4 s. */
export async function getOrder(id: string): Promise<Order | null> {
  if (!ORDER_ID.test(id)) return null;
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000));
  return Promise.race([store().get(id, { type: "json" }) as Promise<Order | null>, timeout]);
}

export const saveOrder = (order: Order) => store().setJSON(order.id, order);

export function tokenMatches(order: Order, token: string | null | undefined) {
  if (!token) return false;
  const a = Buffer.from(order.token);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** What the customer may see of their order. */
export function publicOrder(order: Order) {
  const { token: _token, events: _events, items: _items, payment: _payment, ...rest } = order;
  void _token; void _events; void _items; void _payment;
  return rest;
}

/** Quotes older than this are checked again before payment. */
export const QUOTE_TTL_MS = 30 * 60 * 1000;

export type QuoteError = "not_shippable" | "parts_unavailable";

async function priceFor(result: GenerateResult, country: string) {
  const check = await checkItems(result.parts, country);
  if (!check.shippable) return { error: "not_shippable" as QuoteError, quote: null };
  if (check.unavailable.length > 0) return { error: "parts_unavailable" as QuoteError, quote: null };
  return {
    error: null,
    quote: {
      checkedAt: Date.now(),
      costEur: check.totals?.total ?? null,
      shippingEur: check.totals?.shipping ?? null,
      // Offline (no partner token) we keep the price shown with the model.
      priceEur: check.totals ? retailPriceEur(check.totals.total) : result.priceEur,
      source: check.totals ? ("api" as const) : ("estimate" as const),
    },
  };
}

/** Fresh stock and price check for the delivery country, then save the order. */
export async function createOrder(args: {
  jobId: string;
  lang: "fr" | "en";
  result: GenerateResult;
  shipping: SupplierShipping;
}): Promise<{ order: Order } | { error: QuoteError }> {
  const priced = await priceFor(args.result, args.shipping.country);
  if (!priced.quote) return { error: priced.error ?? "not_shippable" };
  const now = Date.now();
  const order: Order = {
    id: randomUUID(),
    token: randomBytes(16).toString("hex"),
    jobId: args.jobId,
    lang: args.lang,
    createdAt: now,
    title: args.result.title,
    partCount: args.result.partCount,
    items: args.result.parts.map((p) => ({ itemId: p.itemId, quantity: p.quantity })),
    shipping: args.shipping,
    quote: priced.quote,
    status: "awaiting_payment",
    events: [],
    history: [{ at: now, status: "awaiting_payment" }],
  };
  await saveOrder(order);
  return { order };
}

function setStatus(order: Order, status: OrderStatus, note?: string) {
  order.status = status;
  order.history.push({ at: Date.now(), status, note });
}

/**
 * Called once the customer has paid (the Stripe webhook, later). Places the
 * supplier order when BUYMEBRICKS_ORDERS_ENABLED is "true"; otherwise leaves the
 * order "paid" for a person to place by hand. The order id is the BuyMeBricks
 * reference, so a retry never orders twice. max_total allows 5 % drift from
 * the quote; anything above that stops for a person to look at.
 */
export async function fulfilOrder(order: Order) {
  if (order.status !== "awaiting_payment" && order.status !== "paid") return order;
  if (order.status === "awaiting_payment") setStatus(order, "paid");
  await saveOrder(order);
  if (process.env.BUYMEBRICKS_ORDERS_ENABLED !== "true" || order.quote.costEur == null) return order;
  try {
    const res = await placeSupplierOrder({
      reference: order.id,
      items: order.items,
      shipping: order.shipping,
      maxTotalEur: order.quote.costEur * 1.05,
    });
    setStatus(order, "submitted", res.duplicate ? "duplicate reference" : undefined);
  } catch (e) {
    setStatus(order, "needs_attention", e instanceof Error ? e.message : "supplier order failed");
  }
  await saveOrder(order);
  return order;
}

/** Apply a BuyMeBricks webhook event to the order it names. */
export async function applySupplierEvent(event: {
  id: string;
  type: string;
  reference: string;
  tracking?: Tracking;
}) {
  const order = await getOrder(event.reference);
  if (!order) return "unknown_order" as const;
  if (order.events.includes(event.id)) return "duplicate" as const;
  order.events = [...order.events, event.id].slice(-50);
  if (event.tracking && (event.tracking.number || event.tracking.url)) {
    order.tracking = { ...order.tracking, ...event.tracking };
  }
  if (event.type === "order.processing") setStatus(order, "processing");
  else if (event.type === "order.shipped") setStatus(order, "shipped");
  else if (event.type === "order.cancelled") setStatus(order, "cancelled");
  await saveOrder(order);
  return "applied" as const;
}
