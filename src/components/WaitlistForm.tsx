"use client";

import { useEffect, useState, type FormEvent } from "react";
import { RESERVE, type IdeaDetail } from "./events";

type Labels = {
  email: string;
  idea: string;
  submit: string;
  sending: string;
  success: string;
  error: string;
  privacy: string;
  ideaSaved: string;
};

// Submits to Netlify Forms. The matching static form lives in
// public/__forms.html so Netlify can detect it at deploy time.
export default function WaitlistForm({ labels, lang }: { labels: Labels; lang: string }) {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [idea, setIdea] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const onReserve = (e: Event) => {
      setIdea((e as CustomEvent<IdeaDetail>).detail.idea);
      setSaved(true);
    };
    window.addEventListener(RESERVE, onReserve);
    return () => window.removeEventListener(RESERVE, onReserve);
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    const data = new FormData(e.currentTarget);
    try {
      const res = await fetch("/__forms.html", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(data as unknown as Record<string, string>).toString(),
      });
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <p role="status" className="flex items-start gap-3 rounded-[14px] bg-paper-raised px-6 py-5 text-lg font-medium text-ink ring-1 ring-line">
        <span aria-hidden="true" className="mt-1 inline-block h-3 w-3 shrink-0 rounded-full bg-tenon ring-4 ring-tenon-tint" />
        {labels.success}
      </p>
    );
  }

  const field =
    "h-13 w-full rounded-[14px] border border-line bg-paper-raised px-4 text-base text-ink outline-none transition placeholder:text-muted focus:border-outremer focus:ring-4 focus:ring-outremer/15";

  return (
    <form name="waitlist" onSubmit={onSubmit} className="flex w-full flex-col gap-3">
      <input type="hidden" name="form-name" value="waitlist" />
      <input type="hidden" name="lang" value={lang} />
      <p className="hidden">
        <label>
          Leave this empty <input name="bot-field" />
        </label>
      </p>
      <label className="sr-only" htmlFor="wl-email">
        {labels.email}
      </label>
      <input id="wl-email" name="email" type="email" required autoComplete="email" placeholder={labels.email} className={field} />
      <div className="relative">
        <label className="sr-only" htmlFor="wl-idea">
          {labels.idea}
        </label>
        <input
          id="wl-idea"
          name="idea"
          type="text"
          maxLength={240}
          value={idea}
          onChange={(e) => {
            setIdea(e.target.value);
            setSaved(false);
          }}
          placeholder={labels.idea}
          className={`${field} ${saved ? "pr-36" : ""}`}
        />
        {saved && (
          <span className="label pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-tenon px-2.5 py-1 text-ink">
            ✓ {labels.ideaSaved}
          </span>
        )}
      </div>
      <button
        type="submit"
        disabled={state === "sending"}
        className="h-13 rounded-full bg-outremer px-6 font-semibold text-white transition hover:bg-outremer-deep disabled:opacity-60"
      >
        {state === "sending" ? labels.sending : labels.submit} <span aria-hidden="true">→</span>
      </button>
      {state === "error" && (
        <p role="alert" className="text-sm font-medium text-[#b3261e]">
          {labels.error}
        </p>
      )}
      <p className="text-sm opacity-70">{labels.privacy}</p>
    </form>
  );
}
