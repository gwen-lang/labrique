"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Dictionary } from "@/app/[lang]/dictionaries";
import { ensureSession } from "./session";

type Props = {
  t: Dictionary["account"];
  lang: string;
  creation: { id: string; status: "running" | "done" | "error"; title: string; size?: string; partCount?: number };
  date: string;
  price?: string;
};

export default function CreationCard({ t, lang, creation: c, date, price }: Props) {
  const router = useRouter();
  const [doing, setDoing] = useState<null | "rename" | "delete">(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  // Show the model as soon as it is ready.
  useEffect(() => {
    if (c.status !== "running") return;
    const timer = setInterval(() => router.refresh(), 20_000);
    return () => clearInterval(timer);
  }, [c.status, router]);

  async function send(method: "PATCH" | "DELETE", body?: object) {
    setBusy(true);
    setFailed(false);
    try {
      await ensureSession();
      const res = await fetch(`/api/creations/${c.id}`, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
      if (!res.ok) throw new Error(String(res.status));
      setDoing(null);
      router.refresh();
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }

  const action = "text-sm font-semibold text-outremer hover:underline";
  const quiet = "text-sm text-muted hover:text-ink hover:underline";
  return (
    <li className="flex flex-col overflow-hidden rounded-[22px] bg-paper-raised ring-1 ring-line">
      <div className="plate flex aspect-[4/3] items-center justify-center bg-paper">
        {c.status === "done" ? (
          <a href={`/${lang}/create?job=${c.id}`} aria-label={`${t.open} : ${c.title}`} className="flex h-full w-full items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/creations/${c.id}/thumb`} alt="" loading="lazy" width={480} height={480} className="h-full w-full object-contain p-4" />
          </a>
        ) : c.status === "running" ? (
          <span className="h-10 w-10 animate-spin rounded-lg border-4 border-outremer/20 border-t-outremer" />
        ) : (
          <span className="label text-muted">{t.error}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        {doing === "rename" ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void send("PATCH", { title: new FormData(e.currentTarget).get("title") });
            }}
          >
            <input name="title" aria-label={t.rename} defaultValue={c.title} maxLength={80} required autoFocus className="min-w-0 flex-1 rounded-lg bg-paper px-3 py-1.5 outline-none ring-1 ring-line focus:ring-2 focus:ring-outremer" />
            <button disabled={busy} className={action}>{t.save}</button>
            <button type="button" onClick={() => setDoing(null)} className={quiet}>{t.cancel}</button>
          </form>
        ) : (
          <h3 className="line-clamp-2 font-display text-2xl leading-tight">{c.title}</h3>
        )}
        <p className="mt-2 font-mono text-xs text-muted">
          {[c.size, c.partCount && `${c.partCount} ${t.pieces}`, price, date].filter(Boolean).join(" · ")}
        </p>
        {c.status === "running" && <p className="mt-3 text-sm text-muted">{t.running} {t.runningHint}</p>}
        {doing === "delete" ? (
          <div className="mt-auto pt-4">
            <p className="text-sm">{t.deleteAsk}</p>
            <div className="mt-2 flex gap-4">
              <button type="button" disabled={busy} onClick={() => send("DELETE")} className="text-sm font-semibold text-red-700 hover:underline">{t.deleteYes}</button>
              <button type="button" onClick={() => setDoing(null)} className={quiet}>{t.cancel}</button>
            </div>
          </div>
        ) : (
          c.status !== "running" && (
            <div className="mt-auto flex flex-wrap gap-x-4 gap-y-2 pt-4">
              {c.status === "done" && (
                <>
                  <a href={`/${lang}/create?job=${c.id}`} className={action}>{t.open}</a>
                  <a href={`/${lang}/create/instructions?job=${c.id}`} className={action}>{t.instructions}</a>
                  <a href={`/${lang}/create/order?job=${c.id}`} className={action}>{t.buy}</a>
                  <button type="button" onClick={() => setDoing("rename")} className={quiet}>{t.rename}</button>
                </>
              )}
              <button type="button" onClick={() => setDoing("delete")} className={quiet}>{t.delete}</button>
            </div>
          )
        )}
        {failed && <p role="alert" className="mt-3 text-sm text-red-800">{t.failed}</p>}
      </div>
    </li>
  );
}
