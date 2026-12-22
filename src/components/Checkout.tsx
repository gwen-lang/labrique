"use client";

import { useState } from "react";
import type { Dictionary } from "@/app/[lang]/dictionaries";
import { ensureSession, rememberOrder } from "./session";
import { COUNTRIES, NEEDS_STATE } from "@/lib/orders-shared";

type Summary = { title: string; partCount: number; priceEur: number };
type Quote = { orderId: string; token: string; priceEur: number };

const FIELDS = ["name", "email", "phone", "line1", "line2", "postalCode", "city"] as const;

export default function Checkout({
  t,
  lang,
  jobId,
  summary,
}: {
  t: Dictionary["checkout"];
  lang: "fr" | "en";
  jobId: string;
  summary: Summary;
}) {
  const [country, setCountry] = useState<string>("FR");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [badFields, setBadFields] = useState<string[]>([]);
  const [quote, setQuote] = useState<Quote | null>(null);
  const money = (n: number) =>
    new Intl.NumberFormat(lang === "fr" ? "fr-FR" : "en-GB", { style: "currency", currency: "EUR" }).format(n);
  const countryName = new Intl.DisplayNames([lang], { type: "region" });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const shipping = Object.fromEntries([...FIELDS, "state", "country"].map((k) => [k, String(form.get(k) ?? "")]));
    if (!shipping.line2) delete shipping.line2;
    if (!shipping.state) delete shipping.state;
    setBusy(true);
    setError(null);
    setBadFields([]);
    try {
      const signedIn = await ensureSession().catch(() => false);
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, lang, shipping }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBadFields(data.fields ?? []);
        setErrorCode(data.error ?? null);
        setError((t.errors as Record<string, string>)[data.error] ?? t.errors.failed);
        return;
      }
      if (!signedIn) rememberOrder(data.orderId, data.token);
      setQuote(data);
    } catch {
      setError(t.errors.failed);
    } finally {
      setBusy(false);
    }
  }

  const input = (name: string) =>
    `w-full rounded-xl bg-paper px-4 py-3 ring-1 outline-none focus:ring-2 focus:ring-outremer ${
      badFields.includes(name) ? "ring-red-500" : "ring-line"
    }`;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <form onSubmit={onSubmit} className="rounded-[22px] bg-paper-raised p-6 ring-1 ring-line md:p-8">
        <h2 className="font-display text-2xl">{t.delivery}</h2>
        <fieldset disabled={busy || Boolean(quote)} className="mt-6 grid gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <label key={f} className={f === "line1" || f === "line2" || f === "name" ? "sm:col-span-2" : ""}>
              <span className="mb-1 block text-sm font-medium">
                {t.fields[f]}
                {f === "line2" && <span className="text-muted"> · {t.optional}</span>}
              </span>
              <input
                name={f}
                required={f !== "line2"}
                type={f === "email" ? "email" : f === "phone" ? "tel" : "text"}
                autoComplete={
                  { name: "name", email: "email", phone: "tel", line1: "address-line1", line2: "address-line2", postalCode: "postal-code", city: "address-level2" }[f]
                }
                className={input(f)}
              />
              {f === "phone" && <span className="mt-1 block text-xs text-muted">{t.phoneHint}</span>}
            </label>
          ))}
          <label>
            <span className="mb-1 block text-sm font-medium">{t.fields.country}</span>
            <select name="country" value={country} onChange={(e) => setCountry(e.target.value)} className={input("country")}>
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {countryName.of(c)}
                </option>
              ))}
            </select>
          </label>
          {NEEDS_STATE.has(country) && (
            <label>
              <span className="mb-1 block text-sm font-medium">{t.fields.state}</span>
              <input name="state" required autoComplete="address-level1" className={input("state")} />
            </label>
          )}
        </fieldset>
        {error && (
          <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">
            {error}
            {errorCode === "parts_unavailable" && (
              <a href={`/${lang}/create`} className="ml-2 font-semibold underline">
                {t.recreate}
              </a>
            )}
          </p>
        )}
        {!quote && (
          <button type="submit" disabled={busy} className="mt-6 rounded-full bg-outremer px-6 py-3 font-semibold text-paper disabled:opacity-50">
            {busy ? t.checking : t.check}
          </button>
        )}
      </form>

      <aside className="h-fit rounded-[22px] bg-paper-raised p-6 ring-1 ring-line">
        <p className="label text-outremer">{t.summary}</p>
        <h3 className="mt-3 font-display text-2xl leading-tight">{summary.title}</h3>
        <p className="mt-1 text-sm text-muted">
          {summary.partCount} {t.pieces}
        </p>
        <div className="mt-6 border-t border-line pt-4">
          <p className="text-sm text-muted">{quote ? t.finalPrice : t.indicativePrice}</p>
          <p className="font-mono text-3xl font-medium">{money(quote?.priceEur ?? summary.priceEur)}</p>
          <p className="text-xs text-muted">{t.included}</p>
        </div>
        {quote && (
          <>
            <p className="mt-5 rounded-xl bg-tenon/30 p-3 text-sm">✓ {t.inStock}</p>
            <button type="button" disabled title={t.paySoon} className="mt-5 w-full rounded-full bg-ink px-6 py-3 font-semibold text-paper opacity-60">
              {t.pay} · {money(quote.priceEur)}
            </button>
            <p className="mt-2 text-center text-xs text-muted">{t.paySoon}</p>
            <a href={`/${lang}/order/${quote.orderId}?k=${quote.token}`} className="mt-4 block text-center text-sm font-medium text-outremer hover:underline">
              {t.orderLink}
            </a>
          </>
        )}
      </aside>
    </div>
  );
}
