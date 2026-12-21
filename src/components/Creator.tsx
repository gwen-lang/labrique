"use client";

import { useState, type FormEvent } from "react";
import IsoBricks from "./IsoBricks";
import type { PlacedBrick } from "@/lib/bricks";
import type { Dictionary } from "@/app/[lang]/dictionaries";

type Result = {
  title: string;
  bricks: PlacedBrick[];
  colours: Record<string, string>;
  parts: { itemId: string; quantity: number; colour: string; size: string }[];
  partCount: number;
  priceEur: number;
  priceSource: "api" | "estimate";
};

type ErrorKey = keyof Dictionary["create"]["errors"];

export default function Creator({ t, lang }: { t: Dictionary["create"]; lang: string }) {
  const [prompt, setPrompt] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [rotation, setRotation] = useState(0);

  function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setError("image_too_large");
    const reader = new FileReader();
    reader.onload = () => setImage(reader.result as string);
    reader.readAsDataURL(file);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!prompt.trim() && !image) return setError("empty");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, image, lang }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError((data.error as ErrorKey) in t.errors ? data.error : "failed");
      } else {
        setResult(data);
        setRotation(0);
      }
    } catch {
      setError("failed");
    } finally {
      setBusy(false);
    }
  }

  const price = result
    ? new Intl.NumberFormat(lang === "fr" ? "fr-FR" : "en-GB", { style: "currency", currency: "EUR" }).format(result.priceEur)
    : "";

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <label className="sr-only" htmlFor="prompt">{t.placeholder}</label>
        <textarea
          id="prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          maxLength={500}
          rows={5}
          placeholder={t.placeholder}
          className="rounded-xl border border-ink/15 bg-white p-4 text-base outline-none focus:border-brique focus:ring-2 focus:ring-brique/30"
        />
        {image ? (
          <div className="flex items-center gap-4 rounded-xl bg-white/70 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="" className="h-16 w-16 rounded-lg object-cover" />
            <button type="button" onClick={() => setImage(null)} className="text-sm font-medium text-brique-dark hover:underline">
              {t.removePhoto}
            </button>
          </div>
        ) : (
          <label className="cursor-pointer rounded-xl border border-dashed border-ink/25 bg-white/50 p-4 text-center text-sm font-medium text-muted hover:border-brique hover:text-ink">
            {t.photo}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
        )}
        <button
          type="submit"
          disabled={busy}
          className="h-13 rounded-xl bg-brique px-6 font-semibold text-white hover:bg-brique-dark disabled:opacity-60"
        >
          {busy ? t.generating : t.generate}
        </button>
        {error && <p role="alert" className="text-sm text-brique-dark">{t.errors[error]}</p>}
      </form>

      <div className="min-h-80 rounded-3xl bg-white/60 p-6" aria-live="polite">
        {busy && !result && (
          <div className="flex h-full min-h-72 items-center justify-center">
            <span className="h-10 w-10 animate-spin rounded-lg border-4 border-brique/20 border-t-brique" />
          </div>
        )}
        {result && (
          <div className={busy ? "opacity-50" : ""}>
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-2xl font-semibold">{result.title}</h2>
              <button
                type="button"
                onClick={() => setRotation((r) => r + 1)}
                className="rounded-full border border-ink/15 px-3 py-1 text-sm hover:border-brique"
              >
                ↻ {t.rotate}
              </button>
            </div>
            <IsoBricks bricks={result.bricks} colours={result.colours} rotation={rotation} label={result.title} className="mx-auto my-6 max-h-[420px] w-full" />
            <div className="flex flex-wrap items-end justify-between gap-4 border-t border-ink/10 pt-5">
              <div>
                <p className="text-sm text-muted">{t.price} · {result.partCount} {t.pieces}</p>
                <p className="font-display text-3xl font-semibold">{price}</p>
                <p className="text-xs text-muted">{t.estimate}</p>
              </div>
              <button type="button" disabled title={t.buySoon} className="rounded-xl bg-ink px-6 py-3 font-semibold text-cream opacity-60">
                {t.buy}
              </button>
            </div>
            <details className="mt-5">
              <summary className="cursor-pointer text-sm font-medium">{t.partsTitle}</summary>
              <ul className="mt-3 grid gap-1 text-sm text-muted sm:grid-cols-2">
                {result.parts.map((p) => (
                  <li key={p.itemId}>{p.quantity} × {p.size} {p.colour} <span className="text-xs opacity-60">({p.itemId})</span></li>
                ))}
              </ul>
            </details>
          </div>
        )}
      </div>
    </div>
  );
}
