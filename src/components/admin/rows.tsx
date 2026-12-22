// Order and creation tables, shared by several admin pages.

import { format, tokensOf } from "@/lib/admin";
import type { AdminText } from "@/lib/admin-text";
import type { Creation } from "@/lib/creations";
import { isTestOrder, type Order } from "@/lib/orders";
import { Badge, link, Table } from "./ui";

export type Names = Map<string, string>;

export function OrdersTable({ orders, t, lang }: { orders: Order[]; t: AdminText; lang: string }) {
  const f = format(lang);
  return (
    <Table
      empty={t.none}
      head={[{ label: t.order }, { label: t.model }, { label: t.customer }, { label: t.status }, { label: t.cost, right: true }, { label: t.price, right: true }]}
      rows={orders.map((o) => ({
        key: o.id,
        cells: [
          <span key="o">
            <a href={`/${lang}/admin/orders/${o.id}`} className={`font-mono ${link}`}>{o.id.slice(0, 8).toUpperCase()}</a>
            <span className="block text-xs text-muted">{f.time(o.createdAt)}</span>
          </span>,
          <span key="m" className="block max-w-56 truncate">{o.title}<span className="block text-xs text-muted">{f.int(o.partCount)} {t.parts}</span></span>,
          <span key="c" className="block max-w-56 truncate">{o.shipping.name}<span className="block truncate text-xs text-muted">{o.shipping.email} · {o.shipping.country}</span></span>,
          <span key="s"><Badge status={o.status} label={t.statuses[o.status]} />{isTestOrder(o) && <span className="ml-2 text-xs text-muted">{t.test}</span>}</span>,
          f.eur(o.quote.costEur),
          f.eur(o.quote.priceEur),
        ],
      }))}
    />
  );
}

export function CreationsTable({ creations, names, t, lang }: { creations: Creation[]; names: Names; t: AdminText; lang: string }) {
  const f = format(lang);
  return (
    <Table
      empty={t.none}
      head={[{ label: t.model }, { label: t.customer }, { label: t.status }, { label: t.size }, { label: t.duration, right: true }, { label: t.tokens, right: true }, { label: t.aiCost, right: true }, { label: t.price, right: true }]}
      rows={creations.map((c) => {
        const gone = c.deletedAt && !c.orderIds?.length;
        const open = c.status === "done" && !gone;
        return {
          key: c.id,
          cells: [
            <div key="m" className="flex items-center gap-3">
              <div className="h-14 w-14 shrink-0 rounded-lg bg-paper">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {open && <img src={`/api/creations/${c.id}/thumb`} alt="" loading="lazy" width={56} height={56} className="h-14 w-14 object-contain" />}
              </div>
              <div className="max-w-72">
                {open ? (
                  <a href={`/${lang}/create?job=${c.id}`} className={`block truncate ${link}`}>{c.title}</a>
                ) : (
                  <span className="block truncate">{c.title ?? "–"}</span>
                )}
                <span className="block truncate text-xs text-muted" title={c.prompt}>
                  {[c.prompt, c.hasPhoto && t.photo, c.deletedAt && t.deleted].filter(Boolean).join(" · ")}
                </span>
                <span className="block text-xs text-muted">{f.time(c.createdAt)}</span>
              </div>
            </div>,
            c.userId ? (
              <a key="u" href={`/${lang}/admin/users/${c.userId}`} className={`block max-w-48 truncate ${link}`}>{names.get(c.userId) ?? c.userId.slice(0, 8)}</a>
            ) : (
              <span key="u" className="text-muted">{c.tester ? t.testLink : t.guest}</span>
            ),
            <span key="s"><Badge status={c.status} label={t.creationStatuses[c.status]} />{c.error && <span className="block text-xs text-muted">{t.errors[c.error]}</span>}</span>,
            <span key="z">{c.size ?? "–"}{c.partCount != null && <span className="block text-xs text-muted">{f.int(c.partCount)} {t.parts}</span>}</span>,
            c.ai ? `${Math.floor(c.ai.seconds / 60)} min ${String(c.ai.seconds % 60).padStart(2, "0")}` : "–",
            c.ai ? <span key="t" title={`${t.input}: ${f.int(c.ai.inputTokens)} · ${t.output}: ${f.int(c.ai.outputTokens)}`}>{f.int(tokensOf(c))}</span> : "–",
            f.usd(c.ai?.costUsd),
            f.eur(c.priceEur),
          ],
        };
      })}
    />
  );
}
