"use client";

import { useState } from "react";
import type { Dictionary } from "@/app/[lang]/dictionaries";

/** Opens Stripe Checkout for an order. Disabled while payment is off. */
export default function PayButton({
  t,
  lang,
  orderId,
  token,
  priceEur,
  enabled,
}: {
  t: Dictionary["checkout"];
  lang: "fr" | "en";
  orderId: string;
  token: string;
  priceEur: number;
  enabled: boolean;
}) {
  const [price, setPrice] = useState(priceEur);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const money = (n: number) =>
    new Intl.NumberFormat(lang === "fr" ? "fr-FR" : "en-GB", { style: "currency", currency: "EUR" }).format(n);

  async function pay() {
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, token, priceEur: price }),
      });
      const data = await res.json();
      if (res.ok && data.url) {
        window.location.href = data.url;
        return;
      }
      if (data.error === "price_changed" && typeof data.priceEur === "number") {
        setPrice(data.priceEur);
        setNote(t.priceChanged);
      } else {
        setNote((t.errors as Record<string, string>)[data.error] ?? t.errors.failed);
      }
    } catch {
      setNote(t.errors.failed);
    }
    setBusy(false);
  }

  return (
    <div>
      <button
        type="button"
        onClick={pay}
        disabled={!enabled || busy}
        title={enabled ? undefined : t.paySoon}
        className="w-full rounded-full bg-ink px-6 py-3 font-semibold text-paper hover:bg-outremer disabled:opacity-60 disabled:hover:bg-ink"
      >
        {busy ? t.redirecting : `${t.pay} · ${money(price)}`}
      </button>
      <p className="mt-2 text-center text-xs text-muted">{enabled ? t.secure : t.paySoon}</p>
      {note && (
        <p role="alert" className="mt-3 rounded-xl bg-tenon/30 p-3 text-sm">
          {note}
        </p>
      )}
    </div>
  );
}
