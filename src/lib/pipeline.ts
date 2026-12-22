// The full generation pipeline: prompt/photo -> voxel model -> bricks from
// available parts -> priced parts list. Runs in the background function.

import Anthropic from "@anthropic-ai/sdk";
import { placeBricks, partsList, type PlacedBrick } from "./bricks";
import { colours as allColours, shapeLabel, usableColours } from "./catalog";
import { checkKit, loadAvailability, retailPriceEur } from "./buymebricks";
import { generateModel, type GenerationStats, type SizeId } from "./generate";

export type GenerateInput = {
  prompt?: string;
  image?: { mediaType: "image/jpeg" | "image/png" | "image/webp"; data: string };
  lang: "fr" | "en";
  size: SizeId;
};

export type GenerateResult = {
  title: string;
  bricks: PlacedBrick[];
  colours: Record<string, string>;
  parts: { itemId: string; quantity: number; colour: string; hex: string; name: string }[];
  partCount: number;
  priceEur: number;
  priceSource: "api" | "estimate";
  inStock: boolean;
  /** Size asked for, kit cost from BuyMeBricks and AI cost/time, for pricing. */
  size?: SizeId;
  costEur?: number;
  stats?: GenerationStats;
};

/** The result without our own costs, for pages and responses a customer can read. */
export function publicResult(result: GenerateResult): Omit<GenerateResult, "costEur" | "stats"> {
  const { costEur: _cost, stats: _stats, ...rest } = result;
  void _cost; void _stats;
  return rest;
}

export type GenerateError = "refused" | "busy" | "failed";

export async function runPipeline(input: GenerateInput): Promise<GenerateResult> {
  const { catalog, available } = await loadAvailability();
  const colours = usableColours(available);
  const model = await generateModel({ ...input, colours });
  let bricks = placeBricks(model, catalog, available);
  let lines = partsList(bricks, catalog);
  let quote = await checkKit(lines);
  if (quote.unavailable.length > 0) {
    // Some parts are short on stock: rebuild without them (smaller bricks
    // or the same colour in another shape fill in), then check again.
    const stillAvailable = new Set([...available].filter((id) => !quote.unavailable.includes(id)));
    bricks = placeBricks(model, catalog, stillAvailable);
    lines = partsList(bricks, catalog);
    quote = await checkKit(lines);
  }
  return {
    title: model.title,
    bricks,
    colours: Object.fromEntries(allColours.map((c) => [c.id, c.hex])),
    parts: lines.map((l) => ({
      itemId: l.itemId,
      quantity: l.quantity,
      colour: l.part.colour.name,
      hex: l.part.colour.hex,
      name: shapeLabel(l.part.shape, input.lang),
    })),
    partCount: bricks.length,
    priceEur: retailPriceEur(quote.costEur),
    priceSource: quote.source,
    inStock: quote.unavailable.length === 0,
    size: input.size,
    costEur: quote.costEur,
    stats: model.stats,
  };
}

export function classifyError(error: unknown): GenerateError {
  if (error instanceof Anthropic.RateLimitError) return "busy";
  if (error instanceof Error && error.message === "refused") return "refused";
  return "failed";
}
