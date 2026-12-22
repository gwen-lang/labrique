"use client";

import { useState, type FormEvent } from "react";
import type { Dictionary } from "@/app/[lang]/dictionaries";
import { ensureSession, keepSignedIn } from "./session";

export default function AccountSettings({ t, lang, name, email }: { t: Dictionary["account"]; lang: string; name: string; email: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [closing, setClosing] = useState(false);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    try {
      await ensureSession();
      await work();
    } catch {
      setMessage({ ok: false, text: t.failed });
    }
    setBusy(false);
  }

  const update = (change: { password?: string; data?: { full_name: string } }) =>
    run(async () => {
      await (await import("@netlify/identity")).updateUser(change);
      keepSignedIn();
      setMessage({ ok: true, text: t.saved });
    });

  async function leave() {
    // Signing out must work even if Identity can't be reached.
    await (await import("@netlify/identity")).logout().catch(() => {});
    for (const c of ["nf_jwt", "nf_refresh"]) document.cookie = `${c}=; path=/; secure; samesite=lax; max-age=0`;
    // A full page load, so nothing of the account stays in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/${lang}`);
  }

  const input = "w-full rounded-xl bg-paper px-4 py-3 outline-none ring-1 ring-line focus:ring-2 focus:ring-outremer";
  const button = "rounded-full px-5 py-2.5 text-sm font-semibold ring-1 ring-line hover:ring-ink/40 disabled:opacity-60";
  return (
    <div className="mt-5 grid gap-8 rounded-[22px] bg-paper-raised p-6 ring-1 ring-line md:grid-cols-2 md:p-8">
      <form
        className="grid content-start gap-3"
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          void update({ data: { full_name: String(new FormData(e.currentTarget).get("name")).trim() } });
        }}
      >
        <p className="text-sm text-muted">{t.email} : <span className="text-ink">{email}</span></p>
        <label>
          <span className="mb-1 block text-sm font-medium">{t.name}</span>
          <input name="name" defaultValue={name} maxLength={80} required autoComplete="name" className={input} />
        </label>
        <div><button disabled={busy} className={button}>{t.saveName}</button></div>
      </form>
      <form
        className="grid content-start gap-3"
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          const form = e.currentTarget;
          void update({ password: String(new FormData(form).get("password")) }).then(() => form.reset());
        }}
      >
        <label>
          <span className="mb-1 block text-sm font-medium">{t.newPassword}</span>
          <input name="password" type="password" minLength={8} required autoComplete="new-password" className={input} />
        </label>
        <div><button disabled={busy} className={button}>{t.changePassword}</button></div>
      </form>
      {message && <p role={message.ok ? "status" : "alert"} className={`text-sm md:col-span-2 ${message.ok ? "" : "text-red-800"}`}>{message.text}</p>}
      <div className="flex flex-wrap items-start justify-between gap-6 border-t border-line pt-6 md:col-span-2">
        <button type="button" onClick={() => void leave()} className={button}>{t.signOut}</button>
        <div className="max-w-md">
          {closing ? (
            <>
              <p className="text-sm font-medium">{t.closeAsk}</p>
              <div className="mt-3 flex gap-5">
                <button
                  type="button"
                  disabled={busy}
                  className="text-sm font-semibold text-red-700 hover:underline"
                  onClick={() =>
                    run(async () => {
                      const res = await fetch("/api/account", { method: "DELETE" });
                      if (!res.ok) throw new Error(String(res.status));
                      await leave();
                    })
                  }
                >
                  {t.closeYes}
                </button>
                <button type="button" onClick={() => setClosing(false)} className="text-sm text-muted hover:underline">{t.cancel}</button>
              </div>
            </>
          ) : (
            <button type="button" onClick={() => setClosing(true)} className="text-sm text-muted hover:text-red-700 hover:underline">{t.close}</button>
          )}
          <p className="mt-2 text-xs leading-relaxed text-muted">{t.closeIntro}</p>
        </div>
      </div>
    </div>
  );
}
