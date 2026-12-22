"use client";

import { useState, type FormEvent } from "react";
import Bricks3D from "./Bricks3D";
import type { PlacedBrick } from "@/lib/bricks";
import { ensureSession, rememberCreation } from "./session";
import type { Dictionary } from "@/app/[lang]/dictionaries";

type Result = {
  title: string;
  bricks: PlacedBrick[];
  colours: Record<string, string>;
  parts: { itemId: string; quantity: number; colour: string; hex: string; name: string }[];
  partCount: number;
  priceEur: number;
  priceSource: "api" | "estimate";
  inStock?: boolean;
};

const testKey = () => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("test"));

type ErrorKey = keyof Dictionary["create"]["errors"];

type Size = Dictionary["composer"]["sizes"][number];

export default function Creator({
  t,
  sizes,
  sizeLabel,
  lang,
  saved,
}: {
  t: Dictionary["create"];
  sizes: Size[];
  sizeLabel: string;
  lang: string;
  /** A finished model to open, from /create?job=<id>. */
  saved?: { jobId: string; result: Result };
}) {
  const [prompt, setPrompt] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [result, setResult] = useState<Result | null>(saved?.result ?? null);
  const [jobId, setJobId] = useState<string | null>(saved?.jobId ?? null);
  // Known once a generation starts; decides between "saved" and "create an account".
  const [member, setMember] = useState<boolean | null>(null);
  const [size, setSize] = useState(sizes[1]?.id ?? "M");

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
      const signedIn = await ensureSession().catch(() => false);
      setMember(signedIn);
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // Owner's private test link: /create?test=<key> has its own daily allowance.
          ...(testKey() ? { "x-test-key": testKey()! } : {}),
        },
        body: JSON.stringify({ prompt, image, lang, size }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError((data.error as ErrorKey) in t.errors ? data.error : "failed");
        return;
      }
      if (!signedIn) rememberCreation(data.jobId);
      // Generation runs in the background (big kits take several minutes);
      // the background function stops at 15 minutes.
      const deadline = Date.now() + 16 * 60 * 1000;
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 3000));
        const poll = await fetch(`/api/generate?job=${data.jobId}`);
        const job = await poll.json();
        if (job.status === "done") {
          setResult(job.result);
          setJobId(data.jobId);
          return;
        }
        if (job.status === "error" || !poll.ok) {
          setError((job.error as ErrorKey) in t.errors ? job.error : "failed");
          return;
        }
      }
      setError("failed");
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
          className="rounded-[14px] bg-paper-raised p-4 font-display text-[22px] leading-snug text-ink outline-none ring-1 ring-line placeholder:text-muted/70 focus:ring-2 focus:ring-outremer"
        />
        {image ? (
          <div className="flex items-center gap-4 rounded-[14px] bg-paper-raised p-3 ring-1 ring-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="" className="h-16 w-16 rounded-lg object-cover" />
            <button type="button" onClick={() => setImage(null)} className="text-sm font-medium text-outremer hover:underline">
              {t.removePhoto}
            </button>
          </div>
        ) : (
          <label className="cursor-pointer rounded-[14px] border border-dashed border-line bg-paper-raised/60 p-4 text-center text-sm font-semibold text-outremer hover:border-outremer">
            {t.photo}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
        )}
        <fieldset className="flex flex-wrap items-center gap-1.5">
          <legend className="sr-only">{sizeLabel}</legend>
          <span className="label mr-1 text-muted" aria-hidden="true">{sizeLabel}</span>
          {sizes.map((s) => (
            <label
              key={s.id}
              className={`cursor-pointer rounded-full px-2.5 py-1 font-mono text-xs font-medium ring-1 transition ${
                size === s.id ? "bg-ink text-paper ring-ink" : "text-muted ring-line hover:text-ink"
              }`}
            >
              <input type="radio" name="size" value={s.id} checked={size === s.id} onChange={() => setSize(s.id)} className="sr-only" />
              {s.id}
            </label>
          ))}
          <span className="ml-1 font-mono text-xs text-muted">{sizes.find((s) => s.id === size)?.parts}</span>
        </fieldset>
        <button
          type="submit"
          disabled={busy}
          className="h-13 rounded-full bg-outremer px-6 font-semibold text-white transition hover:bg-outremer-deep disabled:opacity-60"
        >
          {busy ? t.generating : t.generate}
        </button>
        {error && <p role="alert" className="text-sm font-medium text-brique">{t.errors[error]}</p>}
      </form>

      <div className="min-h-80 rounded-[22px] bg-paper-raised p-6 ring-1 ring-line" aria-live="polite">
        {busy && !result && (
          <div className="flex h-full min-h-72 flex-col items-center justify-center gap-6">
            <span className="h-10 w-10 animate-spin rounded-lg border-4 border-outremer/20 border-t-outremer" />
            {member && <p className="max-w-xs text-center text-sm text-muted">{t.leave}</p>}
          </div>
        )}
        {result && (
          <div className={busy ? "opacity-50" : ""}>
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-3xl leading-tight">{result.title}</h2>
              <span className="shrink-0 pt-2 font-mono text-xs text-muted">↻ {t.rotate}</span>
            </div>
            {member !== null && !busy && (
              <p className="mt-2 text-sm">
                {member ? (
                  <a href={`/${lang}/account`} className="font-medium text-outremer hover:underline">✓ {t.saved}</a>
                ) : (
                  <a href={`/${lang}/login?new=1&next=${encodeURIComponent(`/${lang}/account`)}`} className="font-medium text-outremer hover:underline">{t.saveCta} →</a>
                )}
              </p>
            )}
            <Bricks3D bricks={result.bricks} colours={result.colours} label={result.title} className="my-4 h-[380px] w-full cursor-grab active:cursor-grabbing md:h-[460px]" />
            <div className="flex flex-wrap items-end justify-between gap-4 border-t border-line pt-5">
              <div>
                <p className="text-sm text-muted">{t.price} · {result.partCount} {t.pieces}</p>
                <p className="font-mono text-3xl font-medium">{price}</p>
                <p className="text-xs text-muted">{t.estimate}</p>
              </div>
              {jobId && result.inStock !== false ? (
                <a href={`/${lang}/create/order?job=${jobId}`} className="rounded-full bg-ink px-6 py-3 font-semibold text-paper hover:bg-outremer">
                  {t.buy} →
                </a>
              ) : (
                <button type="button" disabled title={t.buySoon} className="rounded-full bg-ink px-6 py-3 font-semibold text-paper opacity-60">
                  {t.buy}
                </button>
              )}
            </div>
            {jobId && (
              <a
                href={`/${lang}/create/instructions?job=${jobId}`}
                className="mt-5 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-outremer ring-1 ring-outremer/40 hover:ring-outremer"
              >
                📘 {t.instructions}
              </a>
            )}
            <details className="mt-5" open>
              <summary className="cursor-pointer text-sm font-medium">
                {t.partsTitle} · {result.parts.length} {t.references}
              </summary>
              <ul className="mt-3 grid max-h-72 gap-x-6 gap-y-1.5 overflow-y-auto pr-2 text-sm sm:grid-cols-2">
                {result.parts.map((p) => (
                  <li key={p.itemId} className="flex items-center gap-2" title={p.itemId}>
                    <span className="h-3.5 w-3.5 shrink-0 rounded-[3px] ring-1 ring-black/15" style={{ background: p.hex }} />
                    <span className="w-9 shrink-0 text-right font-mono">{p.quantity}×</span>
                    <span className="truncate">{p.name} <span className="text-muted">· {p.colour}</span></span>
                  </li>
                ))}
              </ul>
            </details>
          </div>
        )}
      </div>
    </div>
  );
}
