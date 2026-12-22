"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ensureSession } from "@/components/session";

type Labels = { changeStatus: string; changeStatusHint: string; addNote: string; save: string; saving: string; saved: string; saveFailed: string };

export default function OrderActions({ id, status, statuses, t }: { id: string; status: string; statuses: Record<string, string>; t: Labels }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");

  async function send(body: object) {
    setState("saving");
    try {
      await ensureSession();
      const res = await fetch(`/api/admin/orders/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error(String(res.status));
      setState("saved");
      router.refresh();
      return true;
    } catch {
      setState("failed");
      return false;
    }
  }

  const field = "w-full rounded-lg bg-paper px-3 py-2 text-sm outline-none ring-1 ring-line focus:ring-2 focus:ring-outremer";
  const button = "rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-paper hover:bg-outremer disabled:opacity-60";
  const busy = state === "saving";
  return (
    <div className="grid gap-6">
      <form
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          void send({ status: new FormData(e.currentTarget).get("status") });
        }}
      >
        <label className="block text-sm font-medium" htmlFor="status">{t.changeStatus}</label>
        <div className="mt-2 flex gap-2">
          <select id="status" name="status" key={status} defaultValue={status} className={field}>
            {Object.entries(statuses).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button disabled={busy} className={button}>{t.save}</button>
        </div>
        <p className="mt-2 text-xs text-muted">{t.changeStatusHint}</p>
      </form>
      <form
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          const form = e.currentTarget;
          void send({ note: new FormData(form).get("note") }).then((ok) => ok && form.reset());
        }}
      >
        <label className="block text-sm font-medium" htmlFor="note">{t.addNote}</label>
        <textarea id="note" name="note" rows={2} required maxLength={1000} className={`mt-2 ${field}`} />
        <button disabled={busy} className={`mt-2 ${button}`}>{t.save}</button>
      </form>
      <p role="status" className={`text-sm ${state === "failed" ? "text-red-800" : "text-muted"}`}>
        {state === "saving" ? t.saving : state === "saved" ? t.saved : state === "failed" ? t.saveFailed : ""}
      </p>
    </div>
  );
}
