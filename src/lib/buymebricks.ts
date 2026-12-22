import { buildCatalog, shapes, type Availability, type Part } from "./catalog";
import type { PartLine } from "./bricks";

// BuyMeBricks partner API. Public overview: https://buymebricks.com/business/dropshipping
//   GET  /api/v1/prices?design_id=…  -> prices for every colour of one design
//   POST /api/v1/prices {sets, items:[{item_id, quantity}]} -> priced items;
//        unknown parts come back separately, unpriced
// Prices are in USD (partner price, volume tier included); orders are charged
// in EUR to the prepaid balance. Auth: Authorization: Bearer bmb_…
//
// The exact response field names are not public. Everything that reads a
// response goes through the normalise* helpers below, so matching the partner
// docs is a change in one place.

const API_BASE = process.env.BUYMEBRICKS_API_BASE ?? "https://buymebricks.com/api/v1";
const TOKEN = process.env.BUYMEBRICKS_API_TOKEN;

export const liveApi = Boolean(TOKEN);

type PricedItem = { itemId: string; unitPriceUsd: number };

async function bmb(path: string, init?: RequestInit) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`BuyMeBricks ${path} failed: ${res.status}`);
  return res.json() as Promise<unknown>;
}

const asNumber = (v: unknown) =>
  typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;

/** Pull priced items out of a prices response, whatever its exact shape. */
function normalisePriced(data: unknown): PricedItem[] {
  const d = data as Record<string, unknown>;
  const list = (Array.isArray(data) ? data : d.items ?? d.prices ?? d.colors ?? d.data ?? []) as Record<string, unknown>[];
  return list
    .map((i) => ({
      itemId: String(i.item_id ?? i.itemId ?? i.id ?? ""),
      unitPriceUsd: asNumber(i.unit_price ?? i.price ?? i.price_usd),
    }))
    .filter((i) => i.itemId && Number.isFinite(i.unitPriceUsd));
}

type CheckLine = { item_id: string; required?: number; available?: number; status?: string };
type CheckTotals = { currency?: string; parts?: number; shipping?: number; net?: number; vat?: number; total?: number; gross?: number };

export type KitQuote = {
  /** What BuyMeBricks would charge us, in EUR (parts + shipping + VAT). */
  costEur: number;
  /** Item ids short on stock or unknown right now. */
  unavailable: string[];
  canOrder: boolean;
  source: "api" | "estimate";
};

const USD_TO_EUR = 0.92;

export type CheckResult = {
  /** EUR totals from BuyMeBricks, or null without a token / when not shippable. */
  totals: { parts: number; shipping: number; vat: number; total: number } | null;
  unavailable: string[];
  canOrder: boolean;
  shippable: boolean;
};

/**
 * Stock and real EUR cost for some items: POST /orders/check. Charges and
 * reserves nothing. Stock is refreshed daily by BuyMeBricks and not held for us.
 */
export async function checkItems(items: { itemId: string; quantity: number }[], country = "FR"): Promise<CheckResult> {
  if (!TOKEN) return { totals: null, unavailable: [], canOrder: false, shippable: true };
  const data = (await bmb("/orders/check", {
    method: "POST",
    body: JSON.stringify({
      country,
      sets: 1,
      items: items.map((l) => ({ item_id: l.itemId, quantity: l.quantity })),
    }),
  })) as { can_order?: boolean; shippable?: boolean; lines?: CheckLine[]; totals?: CheckTotals | null };
  const t = data.totals;
  const total = t ? (t.total ?? t.gross ?? (t.net ?? 0) + (t.vat ?? 0)) : NaN;
  return {
    totals:
      t && Number.isFinite(total)
        ? { parts: t.parts ?? 0, shipping: t.shipping ?? 0, vat: t.vat ?? 0, total }
        : null,
    unavailable: (data.lines ?? []).filter((l) => l.status !== "available").map((l) => l.item_id),
    canOrder: Boolean(data.can_order),
    shippable: data.shippable !== false,
  };
}

/** checkItems for a freshly built parts list, with an estimate when offline. */
export async function checkKit(lines: PartLine[], country = "FR"): Promise<KitQuote> {
  const estimateEur = lines.reduce((sum, l) => sum + l.quantity * l.part.unitPriceUsd, 0) * USD_TO_EUR * 1.2 + 8;
  const check = await checkItems(lines, country);
  return {
    costEur: check.totals?.total ?? estimateEur,
    unavailable: check.unavailable,
    canOrder: check.canOrder,
    source: check.totals ? "api" : "estimate",
  };
}

// Availability changes slowly; refresh at most every 30 minutes per instance.
let cached: { at: number; catalog: Part[]; available: Availability } | null = null;
const TTL_MS = 30 * 60 * 1000;

/**
 * Which catalogue parts can be used, with live partner prices.
 * Without a token every catalogue part counts as available, at estimated prices.
 */
export async function loadAvailability(): Promise<{ catalog: Part[]; available: Availability }> {
  const catalog = buildCatalog();
  if (!TOKEN) return { catalog, available: new Set(catalog.map((p) => p.itemId)) };
  if (cached && Date.now() - cached.at < TTL_MS) return cached;

  // One request covers every design (limit: 50 designs, 5000 entries).
  const designs = shapes.map((s) => s.design).join(",");
  const live = new Map<string, number>();
  for (const p of normalisePriced(await bmb(`/prices?design_id=${designs}`))) live.set(p.itemId, p.unitPriceUsd);

  if (live.size === 0) {
    // Nothing matched: likely a response-shape or part-id mismatch. Don't block
    // generation; fall back to the full catalogue and say so in the logs.
    console.warn("BuyMeBricks returned no prices for the catalogue; using estimates");
    return { catalog, available: new Set(catalog.map((p) => p.itemId)) };
  }

  const priced = catalog.map((p) =>
    live.has(p.itemId) ? { ...p, unitPriceUsd: live.get(p.itemId)! } : p,
  );
  cached = {
    at: Date.now(),
    catalog: priced,
    available: new Set(priced.filter((p) => live.has(p.itemId)).map((p) => p.itemId)),
  };
  return cached;
}

/** Diagnostics for the partner connection: counts only, no prices. */
export async function connectionStatus() {
  if (!TOKEN) return { live: false as const };
  cached = null;
  const { catalog, available } = await loadAvailability();
  const perDesign = shapes.map((shape) => ({
    design: shape.design,
    available: catalog.filter((p) => p.shape.design === shape.design && available.has(p.itemId)).length,
    of: catalog.filter((p) => p.shape.design === shape.design).length,
  }));
  // Free stock/cost check for a tiny sample kit (charges and reserves nothing).
  const sample = catalog.filter((p) => p.shape.design === "3005" && available.has(p.itemId)).slice(0, 2);
  const check = (await bmb("/orders/check", {
    method: "POST",
    body: JSON.stringify({ country: "FR", sets: 1, items: sample.map((p) => ({ item_id: p.itemId, quantity: 10 })) }),
  })) as { can_order?: boolean; shippable?: boolean; totals?: Record<string, unknown> | null; lines?: { status?: string }[] };
  return {
    live: true as const,
    availableParts: available.size,
    catalogParts: catalog.length,
    perDesign,
    sampleCheck: {
      canOrder: check.can_order,
      shippable: check.shippable,
      lineStatuses: check.lines?.map((l) => l.status),
      totalsKeys: check.totals ? Object.keys(check.totals) : null,
    },
  };
}

// Retail pricing for the customer, in EUR, from our BuyMeBricks cost
// (parts + shipping + VAT). Tune before launch.
const BASE_FEE_EUR = 5;
const MARGIN = 1.5;

export function retailPriceEur(costEur: number) {
  return Math.ceil(BASE_FEE_EUR + costEur * MARGIN) - 0.01;
}

/** Which BuyMeBricks products and colours exist for some LEGO-compatible design numbers. */
export async function lookupDesigns(designs: string[]) {
  const data = (await bmb(`/prices?design_id=${designs.join(",")}`)) as {
    prices?: { item_id: string; product_id: string | number; design_id: string | number; name: string; color?: { gobricks?: string } }[];
    not_found?: unknown[];
  };
  const out: Record<string, { products: Record<string, { name: string; colours: number }> }> = {};
  for (const p of data.prices ?? []) {
    const d = (out[String(p.design_id)] ??= { products: {} });
    const prod = (d.products[String(p.product_id)] ??= { name: p.name, colours: 0 });
    prod.colours += 1;
  }
  return { designs: out, notFound: data.not_found ?? [] };
}

export type SupplierShipping = {
  name: string;
  phone: string;
  email: string;
  line1: string;
  line2?: string;
  postalCode: string;
  city: string;
  state?: string;
  country: string;
};

/**
 * Real order: POST /orders. Charges the prepaid balance at once and cannot be
 * undone (cancel only by email while "received"). Off unless the Netlify env
 * var BUYMEBRICKS_ORDERS_ENABLED is "true", which Gwen sets herself.
 * `reference` makes retries safe: the same reference returns the first order.
 * `maxTotalEur` caps what BuyMeBricks may charge (409 price_above_maximum).
 *
 * Field names follow the partner docs as summarised in our notes; check them
 * against https://buymebricks.com/api-docs before turning orders on.
 */
export async function placeSupplierOrder(args: {
  reference: string;
  items: { itemId: string; quantity: number }[];
  shipping: SupplierShipping;
  maxTotalEur: number;
}) {
  if (process.env.BUYMEBRICKS_ORDERS_ENABLED !== "true") throw new Error("orders_disabled");
  const s = args.shipping;
  return (await bmb("/orders", {
    method: "POST",
    body: JSON.stringify({
      reference: args.reference,
      max_total: Number(args.maxTotalEur.toFixed(2)),
      sets: 1,
      items: args.items.map((l) => ({ item_id: l.itemId, quantity: l.quantity })),
      shipping: {
        name: s.name,
        phone: s.phone,
        email: s.email,
        address_line1: s.line1,
        address_line2: s.line2 || undefined,
        postal_code: s.postalCode,
        city: s.city,
        state: s.state || undefined,
        country: s.country,
      },
    }),
  })) as { reference?: string; status?: string; duplicate?: boolean; totals?: CheckTotals };
}
