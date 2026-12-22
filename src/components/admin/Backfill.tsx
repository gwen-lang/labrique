"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Labels = { backfill: string; backfillHint: string; backfilling: string; backfilled: string; saveFailed: string };

export default function Backfill({ t }: { t: Labels }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(t.backfillHint);

  async function run() {
    setBusy(true);
    let added = 0;
    try {
      for (let left = Infinity; left > 0; ) {
        const res = await fetch("/api/admin/backfill", { method: "POST" });
        if (!res.ok) throw new Error(String(res.status));
        const out = (await res.json()) as { added: number; left: number };
        added += out.added;
        if (out.left >= left) break; // no progress: unreadable jobs
        left = out.left;
        setMessage(t.backfilling.replace("{left}", String(left)));
      }
      setMessage(t.backfilled.replace("{added}", String(added)));
      router.refresh();
    } catch {
      setMessage(t.saveFailed);
    }
    setBusy(false);
  }

  return (
    <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-muted">
      <button type="button" disabled={busy} onClick={() => void run()} className="rounded-lg px-4 py-2 font-semibold text-ink ring-1 ring-line hover:ring-ink/40 disabled:opacity-60">{t.backfill}</button>
      <p role="status">{message}</p>
    </div>
  );
}
