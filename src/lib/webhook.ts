// BuyMeBricks webhook signature check (X-BMB-Signature: t=…,v1=…).

import { createHmac, timingSafeEqual } from "node:crypto";

const MAX_AGE_S = 300;

export function verifySignature(raw: string, header: string | null, secret: string, now = Date.now() / 1000) {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  const t = Number(parts.t);
  if (!Number.isFinite(t) || Math.abs(now - t) > MAX_AGE_S || !parts.v1) return false;
  const expected = createHmac("sha256", secret).update(`${parts.t}.${raw}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(String(parts.v1));
  return a.length === b.length && timingSafeEqual(a, b);
}
