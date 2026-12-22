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

export type GeneratedModel = VoxelModel & { title: string };

// Footprint and height in studs/bricks, and how many cells above the base to aim for.
export const SIZES = {
  S: { max: 8, min: 100, target: "100 to 200" },
  M: { max: 14, min: 350, target: "350 to 650" },
  L: { max: 20, min: 900, target: "900 to 1500" },
  XL: { max: 28, min: 1900, target: "1900 to 3000" },
} as const;
export type SizeId = keyof typeof SIZES;

function systemPrompt(colours: Colour[], size: SizeId) {
  const { max, target } = SIZES[size];
  return `You design buildable brick models as a voxel grid. Each cell is one 1x1 brick; an optimiser later merges cells into real parts.

Grid:
- Footprint at most ${max}x${max} studs; at most ${max + 1} layers including the base. All layers have the same rows, all rows the same length.
- Layer 0 is the base: it is built from thin plates. Fill it under the whole model, coloured as the ground (grass, sand, water, road, floor...).
- Layers 1 and up are bricks. Put ${target} filled cells in layers 1 and up. This size is the customer's choice: use the space. Bigger means more detail (windows, doors, trims, textures, accessories, secondary objects), not just a scaled-up blob.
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
- Hollow interiors save parts, but outer walls stay closed.`;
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

  // One retry if the model came out much smaller than the size asked for.
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await client.messages.parse(
      {
        model: "claude-opus-5-5",
        max_tokens: 64000,
        output_config: { effort: "medium", format: zodOutputFormat(ModelSchema) },
        system: systemPrompt(input.colours, input.size),
        messages,
      },
      { timeout: 420_000, maxRetries: 0 },
    );
    if (response.stop_reason === "refusal") throw new Error("refused");
    const parsed = response.parsed_output;
    if (!parsed) throw new Error("no model returned");

    const model = clean(parsed, input.colours, MAX);
    const cells = countCells(model);
    if (!best || cells > countCells(best)) best = model;
    if (cells >= min * 0.7 || Date.now() - started > 5 * 60_000) break;

    messages.push(
      { role: "assistant", content: response.content },
      {
        role: "user",
        content: `That model has only ${cells} cells above the base; this size needs ${target}. Redesign it bigger and more detailed, using the full ${MAX}x${MAX} footprint and height.`,
      },
    );
  }
  return best!;
}

function clean(parsed: z.infer<typeof ModelSchema>, colours: Colour[], max: number): GeneratedModel {
  const allowed = new Set(colours.map((c) => c.id));
  const palette = parsed.palette.map((p) => ({ colour: allowed.has(p.colour) ? p.colour : colours[0].id, kind: p.kind }));
  const layers = parsed.layers.slice(0, max + 1).map((layer) => layer.slice(0, max).map((row) => row.slice(0, max)));
  return { title: parsed.title, palette, layers };
}
