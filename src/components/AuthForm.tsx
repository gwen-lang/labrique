"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Dictionary } from "@/app/[lang]/dictionaries";
import { claimGuestWork, ensureSession, keepSignedIn, safeNext } from "./session";

type Mode = "in" | "up" | "forgot" | "reset" | "invite" | "wait";
type ErrorKey = keyof Dictionary["login"]["errors"];

const NEXT = "bb:next";

function errorKey(e: unknown, mode: Mode): ErrorKey {
  const status = (e as { status?: number })?.status;
  const text = e instanceof Error ? e.message.toLowerCase() : "";
  if (status === 429 || text.includes("rate limit")) return "rate";
  if (status === 404 && mode !== "forgot") return "unavailable";
  if (text.includes("already")) return "exists";
  if (text.includes("signups not allowed") || text.includes("signup is disabled")) return "closed";
  if (mode === "in" && (status === 400 || status === 401 || text.includes("invalid_grant") || text.includes("not confirmed"))) return "credentials";
  return "failed";
}

export default function AuthForm({ t, lang }: { t: Dictionary["login"]; lang: string }) {
  const [mode, setMode] = useState<Mode>("wait");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [google, setGoogle] = useState(false);
  const inviteToken = useRef("");
  const started = useRef(false);

  /** Signed in: bring along earlier work, then go where they were heading. */
  async function enter() {
    keepSignedIn();
    await claimGuestWork();
    let stored: string | null = null;
    try {
      stored = sessionStorage.getItem(NEXT);
      sessionStorage.removeItem(NEXT);
    } catch {}
    const asked = new URLSearchParams(window.location.search).get("next");
    // A full page load, so the server sees the new session.
    window.location.assign(safeNext(asked ?? stored, `/${lang}/account`));
  }

  useEffect(() => {
    if (started.current) return; // tokens in the address work only once
    started.current = true;
    void (async () => {
      const identity = await import("@netlify/identity");
      try {
        const back = await identity.handleAuthCallback();
        if (back?.type === "recovery") return setMode("reset");
        if (back?.type === "invite" && back.token) {
          inviteToken.current = back.token;
          return setMode("invite");
        }
        if (back) return await enter();
      } catch {
        history.replaceState(null, "", window.location.pathname + window.location.search);
        setError("link");
        return setMode("in");
      }
      // The page they came from may only have needed a fresh token. "retry"
      // stops a loop if the server still doesn't accept the session.
      const params = new URLSearchParams(window.location.search);
      if (!params.has("retry") && (await ensureSession().catch(() => false))) {
        const next = safeNext(params.get("next"), `/${lang}/account`);
        return window.location.replace(next + (next.includes("?") ? "&" : "?") + "retry=1");
      }
      setMode(params.has("new") ? "up" : "in");
      identity.getSettings().then(
        (s) => setGoogle(s.providers.google),
        () => setError("unavailable"),
      );
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setError(null);
    setNotice(null);
    if (mode !== "forgot" && mode !== "in" && password.length < 8) return setError("short");
    setBusy(true);
    try {
      const identity = await import("@netlify/identity");
      if (mode === "in") {
        await identity.login(email, password);
        return await enter();
      }
      if (mode === "up") {
        const user = await identity.signup(email, password, { full_name: String(form.get("name") ?? "").trim(), lang });
        if (user.confirmedAt) return await enter();
        setMode("in");
        setNotice(t.checkEmail);
      } else if (mode === "forgot") {
        // Same answer whether or not the account exists.
        await identity.requestPasswordRecovery(email).catch((err) => {
          if (errorKey(err, "forgot") === "rate") throw err;
        });
        setMode("in");
        setNotice(t.recoverySent);
      } else if (mode === "reset") {
        await identity.updateUser({ password });
        return await enter();
      } else if (mode === "invite") {
        await identity.acceptInvite(inviteToken.current, password);
        return await enter();
      }
    } catch (err) {
      setError(errorKey(err, mode));
    }
    setBusy(false);
  }

  async function withGoogle() {
    try {
      const next = new URLSearchParams(window.location.search).get("next");
      if (next) sessionStorage.setItem(NEXT, next);
    } catch {}
    (await import("@netlify/identity")).oauthLogin("google");
  }

  const show = (m: Mode) => {
    setMode(m);
    setError(null);
    setNotice(null);
  };

  if (mode === "wait") {
    return (
      <div className="flex min-h-72 items-center justify-center" role="status" aria-label={t.busy}>
        <span className="h-10 w-10 animate-spin rounded-lg border-4 border-outremer/20 border-t-outremer" />
      </div>
    );
  }

  const input = "w-full rounded-xl bg-paper px-4 py-3 outline-none ring-1 ring-line focus:ring-2 focus:ring-outremer";
  const choosing = mode === "reset" || mode === "invite";
  return (
    <div className="rounded-[22px] bg-paper-raised p-6 ring-1 ring-line md:p-8">
      {mode === "in" || mode === "up" ? (
        <div className="flex gap-1 rounded-[14px] bg-paper-sunk p-1">
          {(["in", "up"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => show(m)}
              className={`flex-1 rounded-[10px] px-3 py-2 text-sm font-medium transition ${mode === m ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
            >
              {m === "in" ? t.signIn : t.signUp}
            </button>
          ))}
        </div>
      ) : (
        <h2 className="font-display text-3xl leading-tight">{choosing ? t.resetTitle : t.forgotTitle}</h2>
      )}
      {mode === "forgot" && <p className="mt-3 text-muted">{t.forgotIntro}</p>}
      {notice && <p role="status" className="mt-5 rounded-xl bg-tenon-tint p-4 text-sm">{notice}</p>}

      {google && (mode === "in" || mode === "up") && (
        <>
          <button type="button" onClick={withGoogle} className="mt-6 w-full rounded-full px-6 py-3 font-semibold ring-1 ring-line hover:ring-ink/40">
            {t.google}
          </button>
          <p className="mt-4 text-center text-sm text-muted">{t.or}</p>
        </>
      )}

      <form onSubmit={onSubmit} className="mt-6 grid gap-4">
        {mode === "up" && (
          <label>
            <span className="mb-1 block text-sm font-medium">{t.name}</span>
            <input name="name" autoComplete="name" maxLength={80} required className={input} />
          </label>
        )}
        {!choosing && (
          <label>
            <span className="mb-1 block text-sm font-medium">{t.email}</span>
            <input name="email" type="email" autoComplete="email" required className={input} />
          </label>
        )}
        {mode !== "forgot" && (
          <label>
            <span className="mb-1 block text-sm font-medium">{choosing ? t.newPassword : t.password}</span>
            <input name="password" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} required className={input} />
            {mode !== "in" && <span className="mt-1 block text-xs text-muted">{t.passwordHint}</span>}
          </label>
        )}
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{t.errors[error]}</p>}
        <button type="submit" disabled={busy} className="mt-1 rounded-full bg-outremer px-6 py-3 font-semibold text-white hover:bg-outremer-deep disabled:opacity-60">
          {busy ? t.busy : mode === "in" ? t.submitIn : mode === "up" ? t.submitUp : mode === "forgot" ? t.sendLink : t.save}
        </button>
      </form>
      {mode === "in" && (
        <button type="button" onClick={() => show("forgot")} className="mt-4 text-sm font-medium text-outremer hover:underline">{t.forgot}</button>
      )}
      {mode === "in" && window.location.hostname.startsWith("deploy-preview-") && <PreviewLink t={t.preview} />}
      {mode === "forgot" && (
        <button type="button" onClick={() => show("in")} className="mt-4 text-sm font-medium text-outremer hover:underline">← {t.back}</button>
      )}
      {mode === "up" && <p className="mt-4 text-xs leading-relaxed text-muted">{t.privacy}</p>}
    </div>
  );
}

/**
 * On a deploy preview only: Identity's emails always link to the live site, so
 * the link is pasted here instead, and its token handled as if it was opened.
 */
function PreviewLink({ t }: { t: Dictionary["login"]["preview"] }) {
  const [bad, setBad] = useState(false);
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const pasted = String(new FormData(e.currentTarget).get("link"));
    const token = /(?:confirmation|recovery|invite|email_change)_token=[\w.-]+/.exec(pasted)?.[0];
    if (!token) return setBad(true);
    window.location.hash = token;
    window.location.reload();
  }
  return (
    <form onSubmit={onSubmit} className="mt-6 border-t border-line pt-5">
      <p className="text-sm text-muted">{t.hint}</p>
      <div className="mt-3 flex gap-2">
        <input name="link" required aria-label={t.label} aria-invalid={bad} placeholder={t.label} autoComplete="off" className={`min-w-0 flex-1 rounded-xl bg-paper px-4 py-2.5 text-sm outline-none ring-1 focus:ring-2 focus:ring-outremer ${bad ? "ring-red-500" : "ring-line"}`} />
        <button className="rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper hover:bg-outremer">{t.submit}</button>
      </div>
    </form>
  );
}
