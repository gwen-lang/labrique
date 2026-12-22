"use client";

import { useState } from "react";
import type { Bucket } from "@/lib/admin";

type Metric = Exclude<keyof Bucket, "key">;
export type MetricTab = { id: Metric; label: string; unit: "eur" | "usd" | "int" };

/** Bars over time for one measure at a time, with a tab for each measure. */
export default function BarChart({ rows, tabs, lang, asTable, dateLabel }: { rows: Bucket[]; tabs: MetricTab[]; lang: string; asTable: string; dateLabel: string }) {
  const [active, setActive] = useState(tabs[0].id);
  const [hover, setHover] = useState<number | null>(null);
  const tab = tabs.find((t) => t.id === active)!;
  const locale = lang === "en" ? "en-GB" : "fr-FR";
  const show = (n: number, unit: MetricTab["unit"], compact = false) =>
    new Intl.NumberFormat(locale, {
      ...(unit === "int" ? {} : { style: "currency", currency: unit === "eur" ? "EUR" : "USD", currencyDisplay: "narrowSymbol" }),
      ...(compact ? { notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: unit === "int" ? 1 : 2 } : {}),
    }).format(n);
  const day = (key: string, long = false) =>
    new Intl.DateTimeFormat(locale, key.length === 7 ? { month: long ? "long" : "short", year: long ? "numeric" : undefined, timeZone: "UTC" } : { day: "numeric", month: long ? "long" : "short", timeZone: "UTC" }).format(
      new Date(key.length === 7 ? `${key}-01T12:00Z` : `${key}T12:00Z`),
    );

  // A round number of steps up to a round maximum.
  const values = rows.map((r) => r[active]);
  const peak = Math.max(...values, 0);
  const raw = (peak || (tab.unit === "int" ? 4 : 1)) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  let step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw * 0.999)!;
  if (tab.unit === "int") step = Math.max(1, Math.ceil(step));
  const ticks = [0, 1, 2, 3, 4].map((i) => i * step).filter((v, i) => i === 0 || v - step < (peak || Infinity));
  const max = ticks[ticks.length - 1];
  const every = Math.ceil(rows.length / 8);

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-x-5 gap-y-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={t.id === active}
            onClick={() => setActive(t.id)}
            className={`border-b-2 pb-1 text-sm font-medium ${t.id === active ? "border-outremer text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="flex gap-3" aria-hidden="true">
        <div className="relative h-52 w-14 shrink-0 text-right text-xs tabular-nums text-muted">
          {ticks.map((v) => (
            <span key={v} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(v / max) * 100}%` }}>{show(v, tab.unit, true)}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-52" onMouseLeave={() => setHover(null)}>
            {ticks.map((v) => (
              <div key={v} className={`absolute inset-x-0 border-t ${v === 0 ? "border-muted/50" : "border-line/70"}`} style={{ bottom: `${(v / max) * 100}%` }} />
            ))}
            <div className="absolute inset-0 flex">
              {rows.map((r, i) => (
                <div key={r.key} className="relative flex h-full flex-1 items-end justify-center" onMouseEnter={() => setHover(i)}>
                  <div
                    className={`w-[calc(100%-2px)] max-w-6 rounded-t-[4px] ${hover === i ? "bg-outremer-deep" : "bg-outremer"}`}
                    style={{ height: r[active] > 0 ? `max(2px, ${(r[active] / max) * 100}%)` : 0 }}
                  />
                </div>
              ))}
            </div>
            {hover !== null && rows[hover] && (
              <div
                className="pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-lg bg-ink px-3 py-2 text-xs text-paper"
                style={{ left: `${((hover + 0.5) / rows.length) * 100}%`, transform: `translateX(${hover > rows.length / 2 ? "calc(-100% - 10px)" : "10px"})` }}
              >
                <p className="text-sm font-semibold tabular-nums">{show(rows[hover][active], tab.unit)}</p>
                <p className="text-paper/70">{day(rows[hover].key, true)}</p>
              </div>
            )}
          </div>
          <div className="relative mt-2 h-4 text-xs text-muted">
            {rows.map((r, i) =>
              i % every === 0 ? (
                <span key={r.key} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${((i + 0.5) / rows.length) * 100}%` }}>{day(r.key)}</span>
              ) : null,
            )}
          </div>
        </div>
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-muted hover:text-ink">{asTable}</summary>
        <div className="mt-3 max-h-72 overflow-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-muted">
                <th scope="col" className="py-1 font-medium">{dateLabel}</th>
                {tabs.map((t) => <th key={t.id} scope="col" className="px-3 py-1 text-right font-medium">{t.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {[...rows].reverse().map((r) => (
                <tr key={r.key} className="border-t border-line/60">
                  <td className="py-1">{day(r.key, true)}</td>
                  {tabs.map((t) => <td key={t.id} className="px-3 py-1 text-right tabular-nums">{show(r[t.id], t.unit)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
