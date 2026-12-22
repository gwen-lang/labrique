import { NextResponse } from "next/server";
import { applySupplierEvent, type Tracking } from "@/lib/orders";
import { verifySignature } from "@/lib/webhook";

// BuyMeBricks order webhooks (URL set in the partner portal, API tab).
// Header X-BMB-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.rawbody">
// with BUYMEBRICKS_WEBHOOK_SECRET. Reject anything older than 300 s.
// BuyMeBricks wants a 2xx within 8 s and retries 8 times over ~45 h,
// so events are deduplicated by id.

type Payload = {
  id?: string;
  type?: string;
  event?: string;
  data?: Record<string, unknown>;
  order?: Record<string, unknown>;
};

/** Pull the order reference and tracking from the event, whatever its nesting. */
function readEvent(p: Payload) {
  const o = (p.data?.order ?? p.order ?? p.data ?? {}) as Record<string, unknown>;
  const tr = (o.tracking ?? p.data?.tracking ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
  const tracking: Tracking = {
    carrier: str(tr.carrier),
    number: str(tr.number ?? tr.tracking_number ?? o.tracking_number),
    url: str(tr.url ?? tr.tracking_url ?? o.tracking_url),
  };
  return {
    id: str(p.id),
    type: str(p.type ?? p.event),
    reference: str(o.reference ?? p.data?.reference),
    tracking,
  };
}

export async function POST(request: Request) {
  const secret = process.env.BUYMEBRICKS_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const raw = await request.text();
  if (!verifySignature(raw, request.headers.get("x-bmb-signature"), secret)) {
    return NextResponse.json({ error: "bad_signature" }, { status: 401 });
  }
  let payload: Payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }
  const event = readEvent(payload);
  if (event.type === "webhook.test") return NextResponse.json({ ok: true });
  if (!event.id || !event.type || !event.reference) {
    console.warn("BuyMeBricks webhook without id/type/reference", Object.keys(payload));
    return NextResponse.json({ ok: true, ignored: true });
  }
  // Stay well inside BuyMeBricks' 8 s: if storage is slow, answer 503 so they retry.
  const timeout = new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), 6000));
  const outcome = await Promise.race([
    applySupplierEvent({ id: event.id, type: event.type, reference: event.reference, tracking: event.tracking }),
    timeout,
  ]);
  if (outcome === "timeout") return NextResponse.json({ error: "slow" }, { status: 503 });
  return NextResponse.json({ ok: true, outcome });
}
