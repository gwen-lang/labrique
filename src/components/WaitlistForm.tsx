"use client";

import { useState, type FormEvent } from "react";

type Labels = {
  email: string;
  idea: string;
  submit: string;
  sending: string;
  success: string;
  error: string;
  privacy: string;
};

// Submits to Netlify Forms. The matching static form lives in
// public/__forms.html so Netlify can detect it at deploy time.
export default function WaitlistForm({
  labels,
  lang,
}: {
  labels: Labels;
  lang: string;
}) {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">(
    "idle",
  );

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    const data = new FormData(e.currentTarget);
    try {
      const res = await fetch("/__forms.html", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(
          data as unknown as Record<string, string>,
        ).toString(),
      });
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <p
        role="status"
        className="rounded-2xl bg-white/70 px-6 py-5 text-lg font-medium text-ink"
      >
        {labels.success}
      </p>
    );
  }

  return (
    <form
      name="waitlist"
      onSubmit={onSubmit}
      className="flex w-full flex-col gap-3"
    >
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
      <input
        id="wl-email"
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder={labels.email}
        className="h-13 rounded-xl border border-ink/15 bg-white px-4 text-base outline-none focus:border-brique focus:ring-2 focus:ring-brique/30"
      />
      <label className="sr-only" htmlFor="wl-idea">
        {labels.idea}
      </label>
      <input
        id="wl-idea"
        name="idea"
        type="text"
        maxLength={200}
        placeholder={labels.idea}
        className="h-13 rounded-xl border border-ink/15 bg-white px-4 text-base outline-none focus:border-brique focus:ring-2 focus:ring-brique/30"
      />
      <button
        type="submit"
        disabled={state === "sending"}
        className="h-13 rounded-xl bg-brique px-6 font-semibold text-white transition hover:bg-brique-dark disabled:opacity-60"
      >
        {state === "sending" ? labels.sending : labels.submit}
      </button>
      {state === "error" && (
        <p role="alert" className="text-sm text-brique-dark">
          {labels.error}
        </p>
      )}
      <p className="text-sm text-muted">{labels.privacy}</p>
    </form>
  );
}
