import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { Colour } from "./catalog";
import { countCells, type VoxelModel } from "./bricks";

const client = new Anthropic();

const ModelSchema = z.object({
  title: z.string().describe("Short name for the model, in the user's language"),
  palette: z
    .array(
      z.object({
        colour: z.string().describe("A colour id from the allowed list"),
        kind: z.enum(["brick", "round", "slope_n", "slope_e", "slope_s", "slope_w"]),
      }),
    )
    .describe("Index i is written as character i (0-9, then a-z) in rows."),
  layers: z
    .array(z.array(z.string()))
    .describe("Bottom layer first. Each layer is a list of rows of equal length. '.' = empty cell."),
});

// Without the helper's own parser: it throws on a refusal or a cut-off answer
// before we can see why Claude stopped, or how many tokens it used.
const { type, schema } = zodOutputFormat(ModelSchema);
const OUTPUT = { type, schema };

export type GeneratedModel = VoxelModel & { title: string; stats?: GenerationStats };

// Part targets set by Gwen on 2026-12-22: S 500, M 1000, L 2500, XL 5000.
// Footprint in studs, and how many cells above the base to aim for. Measured
// on the preview (holiday house, one-stud walls): S 1647 cells -> 651 parts,
// M 4038 -> 1007, L 11777 -> 2168, XL 24687 -> 4157. AI cost $0.70-1.11 and
// 5-8 minutes per model.
export const SIZES = {
  S: { parts: 500, max: 16, min: 1100, target: "1200 to 1500" },
  M: { parts: 1000, max: 22, min: 3500, target: "4000 to 5000" },
  L: { parts: 2500, max: 32, min: 11000, target: "13000 to 15000" },
  XL: { parts: 5000, max: 44, min: 23000, target: "28000 to 32000" },
} as const;
export type SizeId = keyof typeof SIZES;

function systemPrompt(colours: Colour[], size: SizeId) {
  const { max, target, parts } = SIZES[size];
  return `You design buildable brick models as a voxel grid. Each cell is one 1x1 brick; an optimiser later merges cells into real parts.

Grid:
- Footprint at most ${max}x${max} studs; at most ${max + 1} layers including the base. Rows line up by index across layers. You may leave out trailing "." at the end of a row and empty rows at the end of a layer.
- Layer 0 is the base: it is built from thin plates. Fill it under the whole model, coloured as the ground (grass, sand, water, road, floor...).
- Layers 1 and up are bricks. Put ${target} filled cells in layers 1 and up (the kit will have about ${parts} parts). This size is the customer's choice: use the space. Bigger means more detail and variety, not a scaled-up blob: finer features (window frames, sills, doors with steps, roof tiles in two tones, textures, patterns), and at the larger sizes a scene around the subject (garden, path, fence, trees, figures' accessories, vehicles, water...). Use many colours and the round and slope kinds wherever they fit.
- Every cell above the base rests on the cell below it, or is joined sideways to cells that do. No floating parts.

Palette (entries are {colour, kind}; the same colour may appear with several kinds):
- kind "brick": plain cell.
- kind "round": a round 1x1 brick, for columns, tree trunks, towers, lamps, wheels seen from the side, chimneys.
- kind "slope_n|e|s|w": a 45° roof slope going down towards north (row index decreasing), east (column increasing), south (row increasing) or west (column decreasing). A slope cell must have a plain "brick" cell of the same colour directly behind it in the same layer (behind = the opposite direction). Use slopes for roofs, ramps, noses, mountains: step the roof inwards one cell per layer with slopes on the outer edge.
- Colours (id: name): ${colours.map((c) => `${c.id}: ${c.name}`).join(", ")}.
- In rows, write the palette index (0-9, then a-z), or "." for empty.

Design:
- Make the subject instantly recognisable: silhouette, proportions and signature colours first, then details.
- Use colour contrast for details (window frames, doors, eyes, stripes) and clear colours for glass.
- Build like a real brick model: outer walls one stud thick, hollow inside, with windows and an open side or removable roof showing furnished rooms at the larger sizes. Spend cells on visible detail, not on solid filling.`;
}

export async function generateModel(input: {
  prompt?: string;
  image?: { mediaType: "image/jpeg" | "image/png" | "image/webp"; data: string };
  colours: Colour[];
  lang: string;
  size: SizeId;
}): Promise<GeneratedModel> {
  const MAX = SIZES[input.size].max;
  const content: Anthropic.ContentBlockParam[] = [];
  if (input.image)
    content.push({
      type: "image",
      source: { type: "base64", media_type: input.image.mediaType, data: input.image.data },
    });
  content.push({
    type: "text",
    text: `${input.image ? "Build a brick model of the main subject of this photo." : ""}${
      input.prompt ? `\nRequest: ${input.prompt}` : ""
    }\nWrite the title in ${input.lang === "fr" ? "French" : "English"}.`,
  });

  const { min, target } = SIZES[input.size];
  const started = Date.now();
  const messages: Anthropic.MessageParam[] = [{ role: "user", content }];
  let best: GeneratedModel | null = null;
  const usage: Anthropic.Usage[] = [];

  // One retry if the model came out much smaller than the size asked for.
  const stats = (): GenerationStats => {
    const outputTokens = usage.reduce((n, u) => n + u.output_tokens, 0);
    const inputTokens = usage.reduce((n, u) => n + u.input_tokens, 0);
    // Opus 5.5: $4 / $20 per million input / output tokens.
    const costUsd = (inputTokens * 4 + outputTokens * 20) / 1e6;
    return { attempts: usage.length, inputTokens, outputTokens, costUsd, seconds: Math.round((Date.now() - started) / 1000) };
  };

  for (let attempt = 0; attempt < 2; attempt++) {
    // Streaming: the largest models need tens of thousands of output tokens.
    const stream = client.messages.stream(
      {
        model: "claude-opus-5-5",
        max_tokens: 128000,
        output_config: { effort: "medium", format: OUTPUT },
        system: systemPrompt(input.colours, input.size),
        messages,
      },
      // The background function stops at 15 minutes.
      { timeout: 13 * 60_000, maxRetries: 0 },
    );
    const response = await stream.finalMessage();
    usage.push(response.usage);
    if (response.stop_reason === "refusal") throw new GenerationFailed("refused", stats());
    const parsed = parseModel(response.content);
    if (!parsed) throw new GenerationFailed("no model returned", stats());

    const model = clean(parsed, input.colours, MAX);
    const cells = countCells(model);
    if (!best || cells > countCells(best)) best = model;
    // Retry only if there is time left for a second full answer.
    if (cells >= min * 0.7 || Date.now() - started > 4 * 60_000) break;

    messages.push(
      { role: "assistant", content: response.content },
      {
        role: "user",
        content: `That model has only ${cells} cells above the base; this size needs ${target}. Redesign it bigger and more detailed, using the full ${MAX}x${MAX} footprint and height.`,
      },
    );
  }
  console.log(JSON.stringify({ event: "generation", size: input.size, ...stats(), cells: countCells(best!) }));
  return { ...best!, stats: stats() };
}

function parseModel(content: Anthropic.ContentBlock[]) {
  try {
    const text = content.map((b) => (b.type === "text" ? b.text : "")).join("");
    return ModelSchema.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

/** A failure after Claude answered: the tokens were still used. */
export class GenerationFailed extends Error {
  constructor(message: string, readonly stats: GenerationStats) {
    super(message);
  }
}

export type GenerationStats = { attempts: number; inputTokens: number; outputTokens: number; costUsd: number; seconds: number };

function clean(parsed: z.infer<typeof ModelSchema>, colours: Colour[], max: number): GeneratedModel {
  const allowed = new Set(colours.map((c) => c.id));
  const palette = parsed.palette.map((p) => ({ colour: allowed.has(p.colour) ? p.colour : colours[0].id, kind: p.kind }));
  const layers = parsed.layers.slice(0, max + 1).map((layer) => layer.slice(0, max).map((row) => row.slice(0, max)));
  return { title: parsed.title, palette, layers };
}
