import "server-only";
import { buildCatalog, type Availability, type Part } from "./catalog";
import type { PartLine } from "./bricks";

// BuyMeBricks partner API. Docs: https://buymebricks.com/business/dropshipping
// Needs BUYMEBRICKS_API_TOKEN (issued after partner approval).
const API_BASE = process.env.BUYMEBRICKS_API_BASE ?? "https://buymebricks.com/api/v1";
const TOKEN = process.env.BUYMEBRICKS_API_TOKEN;

export const liveApi = Boolean(TOKEN);

type PriceResult = {
  totalUsd: number;
  /** Item ids the API did not price, i.e. not available right now. */
  unavailable: string[];
  source: "api" | "estimate";
};

/** Ask BuyMeBricks to price a parts list. Falls back to catalogue estimates. */
export async function priceParts(lines: PartLine[]): Promise<PriceResult> {
  const estimate = lines.reduce(
    (sum, l) => sum + l.quantity * l.part.unitPriceUsd,
    0,
  );
  if (!TOKEN) return { totalUsd: estimate, unavailable: [], source: "estimate" };

  const res = await fetch(`${API_BASE}/prices`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      sets: 1,
      items: lines.map((l) => ({ item_id: l.itemId, quantity: l.quantity })),
    }),
  });
  if (!res.ok) throw new Error(`BuyMeBricks prices failed: ${res.status}`);
  const data = (await res.json()) as {
    total?: number;
    items?: { item_id: string; price?: number | null }[];
  };
  // TODO: confirm the response shape with the partner docs once we have access.
  const unavailable = (data.items ?? [])
    .filter((i) => i.price == null)
    .map((i) => i.item_id);
  return {
    totalUsd: typeof data.total === "number" ? data.total : estimate,
    unavailable,
    source: "api",
  };
}

/** Which catalogue parts can be used. Without API access, all of them. */
export async function loadAvailability(): Promise<{
  catalog: Part[];
  available: Availability;
}> {
  const catalog = buildCatalog();
  if (!TOKEN) return { catalog, available: new Set(catalog.map((p) => p.itemId)) };
  const result = await priceParts(
    catalog.map((part) => ({ itemId: part.itemId, quantity: 1, part })),
  );
  const missing = new Set(result.unavailable);
  return {
    catalog,
    available: new Set(catalog.filter((p) => !missing.has(p.itemId)).map((p) => p.itemId)),
  };
}

// Retail pricing for the customer, in EUR. Tune before launch.
const USD_TO_EUR = 0.92;
const BASE_FEE_EUR = 5;
const PARTS_MARKUP = 1.6;

export function retailPriceEur(partsUsd: number) {
  return Math.ceil((BASE_FEE_EUR + partsUsd * USD_TO_EUR * PARTS_MARKUP) * 100) / 100;
}
