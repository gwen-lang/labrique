"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { emit, PREFILL, RESERVE, type IdeaDetail } from "./events";

type Labels = {
  tabText: string;
  tabPhoto: string;
  placeholder: string;
  photoCta: string;
  photoHint: string;
  photoChange: string;
  photoNote: string;
  sizeLabel: string;
  sizes: { id: string; parts: string; size: string }[];
  submit: string;
  surprise: string;
  hint: string;
  surprises: string[];
};

export default function Composer({ labels, id }: { labels: Labels; id?: string }) {
  const [tab, setTab] = useState<"text" | "photo">("text");
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [size, setSize] = useState(labels.sizes[1].id);
  const area = useRef<HTMLTextAreaElement>(null);
  const root = useRef<HTMLFormElement>(null);
  const uid = useId();

  useEffect(() => {
    const onPrefill = (e: Event) => {
      const { idea } = (e as CustomEvent<IdeaDetail>).detail;
      setTab("text");
      setText(idea);
      root.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => area.current?.focus({ preventScroll: true }), 350);
    };
    window.addEventListener(PREFILL, onPrefill);
    return () => window.removeEventListener(PREFILL, onPrefill);
  }, []);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo);
  }, [photo]);

  function surprise() {
    const pool = labels.surprises.filter((s) => s !== text);
    setTab("text");
    setText(pool[Math.floor(Math.random() * pool.length)]);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() && !photo) {
      area.current?.focus();
      return;
    }
    const sizeInfo = labels.sizes.find((s) => s.id === size);
    const idea = [tab === "photo" ? `[${labels.tabPhoto}]` : "", text.trim(), sizeInfo ? `(${sizeInfo.id}, ${sizeInfo.parts})` : ""]
      .filter(Boolean)
      .join(" ");
    emit(RESERVE, { idea });
    document.getElementById("waitlist")?.scrollIntoView({ behavior: "smooth" });
    setTimeout(() => document.getElementById("wl-email")?.focus({ preventScroll: true }), 500);
  }

  const tabClass = (active: boolean) =>
    `flex-1 rounded-[10px] px-3 py-2 text-sm font-medium transition ${
      active ? "bg-ink text-paper" : "text-muted hover:text-ink"
    }`;

  return (
    <form
      ref={root}
      id={id}
      onSubmit={onSubmit}
      className="scroll-mt-28 rounded-[22px] bg-paper-raised p-2 shadow-[0_1px_0_rgb(15_20_48/0.06),0_24px_48px_-24px_rgb(15_20_48/0.35)] ring-1 ring-line"
    >
      <div role="tablist" className="flex gap-1 rounded-[14px] bg-paper-sunk p-1">
        <button type="button" role="tab" aria-selected={tab === "text"} className={tabClass(tab === "text")} onClick={() => setTab("text")}>
          {labels.tabText}
        </button>
        <button type="button" role="tab" aria-selected={tab === "photo"} className={tabClass(tab === "photo")} onClick={() => setTab("photo")}>
          {labels.tabPhoto}
        </button>
      </div>

      <div className="px-3 pb-1 pt-3">
        {tab === "photo" && (
          <div className="mb-3 flex items-center gap-4 rounded-[14px] border border-dashed border-outremer/40 bg-outremer-tint/40 p-3">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="" className="h-16 w-16 rounded-[10px] object-cover" />
            ) : (
              <span className="plate flex h-16 w-16 shrink-0 items-center justify-center rounded-[10px] bg-paper-raised text-outremer ring-1 ring-outremer/30">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2.5" />
                  <circle cx="9" cy="10" r="1.8" />
                  <path d="m21 16-5-5-8 8" />
                </svg>
              </span>
            )}
            <div className="min-w-0 text-sm">
              <label htmlFor={`${uid}-photo`} className="cursor-pointer font-semibold text-outremer underline-offset-4 hover:underline">
                {photo ? labels.photoChange : labels.photoCta}
              </label>
              <input
                id={`${uid}-photo`}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setPhoto(URL.createObjectURL(f));
                }}
              />
              <p className="mt-0.5 text-muted">{labels.photoHint}</p>
            </div>
          </div>
        )}
        <label htmlFor={`${uid}-idea`} className="sr-only">
          {labels.placeholder}
        </label>
        <textarea
          ref={area}
          id={`${uid}-idea`}
          rows={2}
          value={text}
          maxLength={200}
          onChange={(e) => setText(e.target.value)}
          placeholder={tab === "photo" ? labels.photoNote : labels.placeholder}
          className="w-full resize-none bg-transparent font-display text-[22px] leading-snug text-ink outline-none placeholder:text-muted/70"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 pb-2 pt-3">
        <fieldset className="flex items-center gap-1.5">
          <legend className="sr-only">{labels.sizeLabel}</legend>
          <span className="label mr-1 text-muted" aria-hidden="true">
            {labels.sizeLabel}
          </span>
          {labels.sizes.map((s) => (
            <label
              key={s.id}
              title={`${s.parts} · ${s.size}`}
              className={`cursor-pointer rounded-full px-2.5 py-1 font-mono text-xs font-medium ring-1 transition ${
                size === s.id ? "bg-outremer text-white ring-outremer" : "text-ink ring-line hover:ring-ink/40"
              }`}
            >
              <input type="radio" name="size" value={s.id} checked={size === s.id} onChange={() => setSize(s.id)} className="sr-only" />
              {s.id}
            </label>
          ))}
          <span className="ml-1 hidden font-mono text-xs text-muted sm:inline">
            {labels.sizes.find((s) => s.id === size)?.parts}
          </span>
        </fieldset>
        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
          <button type="button" onClick={surprise} className="whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium text-muted hover:bg-paper-sunk hover:text-ink">
            ✦ {labels.surprise}
          </button>
          <button
            type="submit"
            className="group inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-outremer px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-outremer-deep"
          >
            {labels.submit}
            <span aria-hidden="true" className="transition group-hover:translate-x-0.5">→</span>
          </button>
        </div>
      </div>
    </form>
  );
}
