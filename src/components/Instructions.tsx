"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Bricks3D from "./Bricks3D";
import { buildOrder, buildSteps } from "@/lib/instructions";
import type { GenerateResult } from "@/lib/pipeline";
import type { Dictionary } from "@/app/[lang]/dictionaries";

export default function Instructions({ t, result }: { t: Dictionary["instructions"]; result: GenerateResult }) {
  const ordered = useMemo(() => buildOrder(result.bricks), [result.bricks]);
  const steps = useMemo(() => buildSteps(ordered), [ordered]);
  const [index, setIndex] = useState(0);
  // A model always has parts, but never crash on an empty one.
  const step = useMemo(() => steps[index] ?? { from: 0, to: 0, z: 0 }, [steps, index]);

  const go = useCallback((delta: number) => setIndex((i) => Math.min(steps.length - 1, Math.max(0, i + delta))), [steps.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  // The parts this step adds, grouped like the parts list.
  const byId = useMemo(() => new Map(result.parts.map((p) => [p.itemId, p])), [result.parts]);
  const stepParts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of ordered.slice(step.from, step.to)) counts.set(b.itemId, (counts.get(b.itemId) ?? 0) + 1);
    return [...counts.entries()].map(([itemId, quantity]) => ({ itemId, quantity, part: byId.get(itemId) }));
  }, [ordered, step, byId]);

  const last = index >= steps.length - 1;

  return (
    <div>
      <p className="label text-outremer">{t.title}</p>
      <h1 className="mt-4 font-display text-[40px] leading-[1] tracking-[-0.02em] md:text-[56px]">{result.title}</h1>
      <p className="mt-3 text-muted">
        {result.partCount} {t.pieces} · {steps.length} {t.steps}
      </p>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="rounded-[22px] bg-paper-raised ring-1 ring-line">
          <Bricks3D
            bricks={ordered}
            colours={result.colours}
            visible={step.to}
            highlightFrom={step.from}
            spin={false}
            label={`${t.step} ${index + 1}`}
            className="h-[420px] w-full cursor-grab active:cursor-grabbing md:h-[560px]"
          />
        </div>

        <aside className="flex flex-col rounded-[22px] bg-paper-raised p-6 ring-1 ring-line">
          <p className="font-mono text-sm text-muted">
            {t.step} {index + 1} / {steps.length}
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full bg-outremer transition-all" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
          </div>
          <h2 className="mt-6 text-sm font-medium">{t.add}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {stepParts.map(({ itemId, quantity, part }) => (
              <li key={itemId} className="flex items-center gap-3">
                <span className="h-5 w-5 shrink-0 rounded-[4px] ring-1 ring-black/15" style={{ background: part?.hex }} />
                <span className="w-8 shrink-0 text-right font-mono">{quantity}×</span>
                <span>
                  {part?.name} <span className="text-muted">· {part?.colour}</span>
                </span>
              </li>
            ))}
          </ul>
          {last && <p className="mt-6 rounded-xl bg-tenon/30 p-3 text-sm font-medium">{t.done}</p>}
          <div className="mt-auto flex gap-3 pt-8">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={index === 0}
              className="flex-1 rounded-full px-4 py-3 text-sm font-semibold ring-1 ring-line hover:ring-outremer disabled:opacity-40"
            >
              ← {t.previous}
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              disabled={last}
              className="flex-1 rounded-full bg-outremer px-4 py-3 text-sm font-semibold text-paper disabled:opacity-40"
            >
              {t.next} →
            </button>
          </div>
          <p className="mt-3 text-center text-xs text-muted">{t.hint}</p>
        </aside>
      </div>
    </div>
  );
}
