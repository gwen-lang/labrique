// Building blocks of the admin pages (server components).

import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import Logo from "@/components/Logo";
import AccountLink from "@/components/AccountLink";
import { currentUser } from "@/lib/auth";
import { adminText, type AdminText } from "@/lib/admin-text";
import { PERIODS } from "@/lib/admin";
import type { OrderStatus } from "@/lib/orders";

export type Section = keyof AdminText["nav"];
const PATHS: Record<Section, string> = { overview: "", orders: "/orders", creations: "/creations", users: "/users", costs: "/costs" };

export function AdminShell({ lang, section, children }: { lang: string; section: Section; children: ReactNode }) {
  const t = adminText(lang);
  const other = lang === "fr" ? "en" : "fr";
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-paper-raised">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-5 pt-3.5 md:px-8">
          <a href={`/${lang}`} aria-label="Brique Brique"><Logo /></a>
          <div className="flex items-center gap-4">
            <a href={`/${other}/admin${PATHS[section]}`} hrefLang={other} lang={other} className="label text-muted hover:text-ink">{other}</a>
            <AccountLink lang={lang} labels={{ login: lang === "fr" ? "Se connecter" : "Sign in", account: lang === "fr" ? "Mon compte" : "My account" }} className="text-sm font-medium hover:text-outremer" />
          </div>
        </div>
        <nav aria-label={t.title} className="mx-auto mt-2 flex max-w-[1320px] gap-6 overflow-x-auto px-5 md:px-8">
          {(Object.keys(PATHS) as Section[]).map((s) => (
            <a
              key={s}
              href={`/${lang}/admin${PATHS[s]}`}
              aria-current={s === section ? "page" : undefined}
              className={`shrink-0 border-b-2 py-3 text-sm font-medium ${s === section ? "border-outremer text-ink" : "border-transparent text-muted hover:text-ink"}`}
            >
              {t.nav[s]}
            </a>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-[1320px] px-5 pb-24 pt-8 md:px-8">
        <Suspense fallback={<p className="label text-muted">…</p>}>{children}</Suspense>
      </main>
    </div>
  );
}

/** What someone who isn't the admin gets instead of a page. */
export async function Denied({ lang, path, retry }: { lang: string; path: string; retry: boolean }) {
  const user = await currentUser();
  if (!user) redirect(`/${lang}/login?next=/${lang}/admin${path}${retry ? "&retry=1" : ""}`);
  const t = adminText(lang);
  return (
    <div className="max-w-xl py-16">
      <h1 className="font-display text-4xl">{t.denied}</h1>
      <p className="mt-4 text-muted">{t.deniedHint.replace("{email}", user.email)}</p>
    </div>
  );
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <h1 className="font-display text-4xl leading-none">{title}</h1>
      {children}
    </div>
  );
}

export function PeriodPicker({ t, days }: { t: AdminText; days: number }) {
  return (
    <nav aria-label={t.period} className="flex gap-1 rounded-full bg-paper-sunk p-1">
      {PERIODS.map((d) => (
        <a
          key={d}
          href={`?d=${d}`}
          aria-current={d === days ? "true" : undefined}
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${d === days ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
        >
          {t.days[d]}
        </a>
      ))}
    </nav>
  );
}

export function Stat({ label, value, detail, title }: { label: string; value: string; detail?: string; title?: string }) {
  return (
    <div className="bg-paper-raised p-5" title={title}>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-2 text-[28px] font-semibold leading-none tracking-tight">{value}</p>
      {detail && <p className="mt-2 text-sm text-muted">{detail}</p>}
    </div>
  );
}

export const StatRow = ({ children }: { children: ReactNode }) => (
  <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] bg-line ring-1 ring-line lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">{children}</div>
);

export const Panel = ({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) => (
  <section className="min-w-0 rounded-[14px] bg-paper-raised ring-1 ring-line">
    {title && (
      <div className="flex items-center justify-between gap-4 px-5 pt-4">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
    )}
    <div className="p-5">{children}</div>
  </section>
);

export function Table({ head, rows, empty }: { head: { label: string; right?: boolean }[]; rows: { key: string; cells: ReactNode[] }[]; empty: string }) {
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full min-w-max text-left text-sm">
        <thead>
          <tr className="border-b border-line text-muted">
            {head.map((h) => (
              <th key={h.label} scope="col" className={`px-3 pb-2 font-medium first:pl-5 last:pr-5 ${h.right ? "text-right" : ""}`}>{h.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-line/60 last:border-0 hover:bg-paper/60">
              {r.cells.map((c, i) => (
                <td key={i} className={`px-3 py-2.5 align-middle first:pl-5 last:pr-5 ${head[i].right ? "text-right tabular-nums" : ""}`}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const TONE: Record<string, string> = {
  awaiting_payment: "bg-paper-sunk text-muted",
  paid: "bg-tenon-tint text-ink",
  submitted: "bg-outremer-tint text-outremer-deep",
  processing: "bg-outremer-tint text-outremer-deep",
  shipped: "bg-green-100 text-green-900",
  done: "bg-green-100 text-green-900",
  running: "bg-outremer-tint text-outremer-deep",
  cancelled: "bg-paper-sunk text-muted",
  needs_attention: "bg-red-100 text-red-900",
  error: "bg-red-100 text-red-900",
};
export const Badge = ({ status, label }: { status: OrderStatus | "running" | "done" | "error"; label: string }) => (
  <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE[status]}`}>{label}</span>
);

export function Filters({ t, q, placeholder, children }: { t: AdminText; q: string; placeholder: string; children?: ReactNode }) {
  return (
    <form className="mb-5 flex flex-wrap gap-2">
      <input name="q" type="search" defaultValue={q} placeholder={placeholder} aria-label={t.search} className="w-full max-w-xs rounded-lg bg-paper-raised px-3 py-2 text-sm outline-none ring-1 ring-line focus:ring-2 focus:ring-outremer" />
      {children}
      <button className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-paper hover:bg-outremer">{t.filter}</button>
    </form>
  );
}

export const link = "font-medium text-outremer hover:underline";
export const text = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
