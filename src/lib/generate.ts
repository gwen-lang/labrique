import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { Colour } from "./catalog";
import type { VoxelModel } from "./bricks";

const client = new Anthropic();

const ModelSchema = z.object({
  title: z.string().describe("Short name for the model, in the user's language"),
  palette: z
    .array(z.string())
    .describe("Colour ids used, from the allowed list. Index i is written as character i in rows."),
  layers: z
    .array(z.array(z.string()))
    .describe("Bottom layer first. Each layer is a list of rows of equal length. '.' = empty cell."),
});

export type GeneratedModel = VoxelModel & { title: string };

export const SIZES = {
  S: { max: 10, cells: "150 to 300" },
  M: { max: 14, cells: "400 to 700" },
  L: { max: 18, cells: "900 to 1400" },
  XL: { max: 24, cells: "1800 to 2800" },
} as const;
export type SizeId = keyof typeof SIZES;

function systemPrompt(colours: Colour[], size: SizeId) {
  const { max, cells } = SIZES[size];
  return `You design small buildable brick models. You output a voxel grid where every cell is one 1x1 stud brick; a separate optimiser later merges cells into bigger bricks.

Rules:
- Footprint at most ${max}x${max} studs, at most ${max} layers tall. Aim for ${cells} filled cells.
- Layer 0 is the ground. Every filled cell above layer 0 must rest on a filled cell directly below it, or be joined sideways to cells that do; no floating parts.
- All layers have the same number of rows, and all rows the same length.
- Use only these colours (id: name): ${colours.map((c) => `${c.id}: ${c.name}`).join(", ")}.
- Write palette entries as colour ids. In rows, write the palette index (0-9, then a-z) or "." for empty.
- Capture the recognisable silhouette and colours of the subject; simple and charming beats detailed and fragile.
- Hollow interiors are fine and save bricks, but outer walls must be closed.`;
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

  const response = await client.messages.parse(
    {
      model: "claude-opus-5-5",
      max_tokens: 48000,
      output_config: { effort: "medium", format: zodOutputFormat(ModelSchema) },
      system: systemPrompt(input.colours, input.size),
      messages: [{ role: "user", content }],
    },
    { timeout: 280_000, maxRetries: 0 },
  );

  if (response.stop_reason === "refusal") throw new Error("refused");
  const parsed = response.parsed_output;
  if (!parsed) throw new Error("no model returned");

  const allowed = new Set(input.colours.map((c) => c.id));
  const palette = parsed.palette.map((id) => (allowed.has(id) ? id : input.colours[0].id));
  const layers = parsed.layers
    .slice(0, MAX)
    .map((layer) => layer.slice(0, MAX).map((row) => row.slice(0, MAX)));
  return { title: parsed.title, palette, layers };
}
