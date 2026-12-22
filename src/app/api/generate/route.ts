import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { placeBricks, partsList } from "@/lib/bricks";
import { colours as allColours, usableColours } from "@/lib/catalog";
import { loadAvailability, priceParts, retailPriceEur } from "@/lib/buymebricks";
import { generateModel, SIZES, type SizeId } from "@/lib/generate";

export const maxDuration = 300;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type ImageType = (typeof IMAGE_TYPES)[number];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// Basic per-instance rate limit while the generator is an unlisted prototype.
const hits = new Map<string, number[]>();
const LIMIT = 6;
const WINDOW_MS = 60 * 60 * 1000;
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-nf-client-connection-ip") ?? request.headers.get("x-forwarded-for") ?? "unknown";
  if (limited(ip)) return NextResponse.json({ error: "busy" }, { status: 429 });
  let body: { prompt?: string; image?: string; lang?: string; size?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const prompt = body.prompt?.trim().slice(0, 500) || undefined;
  const lang = body.lang === "en" ? "en" : "fr";
  const size: SizeId = body.size && body.size in SIZES ? (body.size as SizeId) : "M";

  let image: { mediaType: ImageType; data: string } | undefined;
  if (body.image) {
    const match = /^data:(image\/[a-z]+);base64,(.+)$/.exec(body.image);
    if (!match || !IMAGE_TYPES.includes(match[1] as ImageType))
      return NextResponse.json({ error: "bad_image" }, { status: 400 });
    if ((match[2].length * 3) / 4 > MAX_IMAGE_BYTES)
      return NextResponse.json({ error: "image_too_large" }, { status: 413 });
    image = { mediaType: match[1] as ImageType, data: match[2] };
  }
  if (!prompt && !image)
    return NextResponse.json({ error: "empty" }, { status: 400 });

  try {
    const { catalog, available } = await loadAvailability();
    const colours = usableColours(available);
    const model = await generateModel({ prompt, image, colours, lang, size });
    const bricks = placeBricks(model, catalog, available);
    const lines = partsList(bricks, catalog);
    const price = await priceParts(lines);

    return NextResponse.json({
      title: model.title,
      bricks,
      colours: Object.fromEntries(allColours.map((c) => [c.id, c.hex])),
      parts: lines.map((l) => ({
        itemId: l.itemId,
        quantity: l.quantity,
        colour: l.part.colour.name,
        size: `${l.part.shape.w}x${l.part.shape.l}`,
      })),
      partCount: bricks.length,
      priceEur: retailPriceEur(price.totalUsd),
      priceSource: price.source,
    });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError)
      return NextResponse.json({ error: "busy" }, { status: 429 });
    if (error instanceof Error && error.message === "refused")
      return NextResponse.json({ error: "refused" }, { status: 422 });
    console.error("generate failed", error);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
