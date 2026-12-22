import "server-only";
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

function normaliseUnknown(data: unknown): string[] {
  const d = data as Record<string, unknown>;
  const list = (d.unknown ?? d.unknown_items ?? d.not_found ?? d.missing ?? []) as unknown[];
  return list.map((i) =>
    typeof i === "string" ? i : String((i as Record<string, unknown>).item_id ?? ""),
  );
}

function normaliseTotal(data: unknown): number | null {
  const d = data as Record<string, unknown>;
  const t = asNumber(d.total ?? d.total_usd ?? d.subtotal);
  return Number.isFinite(t) ? t : null;
}

type PriceResult = {
  totalUsd: number;
  /** Item ids the API did not price, i.e. not available right now. */
  unavailable: string[];
  source: "api" | "estimate";
};

/** Ask BuyMeBricks to price a parts list. Falls back to catalogue estimates. */
export async function priceParts(lines: PartLine[]): Promise<PriceResult> {
  const estimate = lines.reduce((sum, l) => sum + l.quantity * l.part.unitPriceUsd, 0);
  if (!TOKEN) return { totalUsd: estimate, unavailable: [], source: "estimate" };

  const data = await bmb("/prices", {
    method: "POST",
    body: JSON.stringify({
      sets: 1,
      items: lines.map((l) => ({ item_id: l.itemId, quantity: l.quantity })),
    }),
  });
  const priced = new Map(normalisePriced(data).map((p) => [p.itemId, p.unitPriceUsd]));
  const total =
    normaliseTotal(data) ??
    lines.reduce((sum, l) => sum + l.quantity * (priced.get(l.itemId) ?? l.part.unitPriceUsd), 0);
  return { totalUsd: total, unavailable: normaliseUnknown(data), source: "api" };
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

  const results = await Promise.all(
    shapes.map((s) => bmb(`/prices?design_id=${encodeURIComponent(s.design)}`).catch(() => null)),
  );
  const live = new Map<string, number>();
  for (const r of results) if (r) for (const p of normalisePriced(r)) live.set(p.itemId, p.unitPriceUsd);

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

/** Diagnostics for the partner connection: response shape and counts only, no prices. */
export async function connectionStatus() {
  if (!TOKEN) return { live: false as const };
  const describe = (v: unknown) =>
    Array.isArray(v)
      ? { type: "array", length: v.length, firstKeys: v[0] && typeof v[0] === "object" ? Object.keys(v[0]) : typeof v[0], firstSample: typeof v[0] === "string" ? v[0] : undefined }
      : v && typeof v === "object"
        ? { type: "object", size: Object.keys(v).length, sampleKeys: Object.keys(v).slice(0, 3), firstValueKeys: (() => { const f = Object.values(v)[0]; return f && typeof f === "object" ? Object.keys(f) : typeof f; })() }
        : { type: typeof v, value: typeof v === "string" || typeof v === "boolean" ? v : undefined };
  const candidates = shapes.map((s) => s.design);
  const probes = await Promise.all(
    candidates.map(async (design) => {
      try {
        const raw = (await bmb(`/prices?design_id=${encodeURIComponent(design)}`)) as Record<string, unknown>;
        const list = Array.isArray(raw.prices) ? (raw.prices as Record<string, unknown>[]) : [];
        const samples = list.slice(0, 3).map((item) => Object.fromEntries(Object.entries(item).filter(([k]) => k !== "unit_price")));
        return { design, success: raw.success, tier: raw.tier, currency: raw.currency, prices: describe(raw.prices), samples, colours: list.map((i) => i.color).slice(0, 80), not_found: describe(raw.not_found) };
      } catch (e) {
        return { design, error: e instanceof Error ? e.message : "unknown" };
      }
    }),
  );
  return { live: true as const, probes };
}

// Retail pricing for the customer, in EUR. Tune before launch.
const USD_TO_EUR = 0.92;
const BASE_FEE_EUR = 5;
const PARTS_MARKUP = 1.6;

export function retailPriceEur(partsUsd: number) {
  return Math.ceil((BASE_FEE_EUR + partsUsd * USD_TO_EUR * PARTS_MARKUP) * 100) / 100;
}
