import { Suspense } from "react";
import OrderActions from "@/components/admin/OrderActions";
import { AdminShell, Badge, Denied, link, Panel, Stat, StatRow, Table } from "@/components/admin/ui";
import { format } from "@/lib/admin";
import { adminText } from "@/lib/admin-text";
import { currentAdmin } from "@/lib/auth";
import { BY_HAND, getOrder, isTestOrder } from "@/lib/orders";

type Props = PageProps<"/[lang]/admin/orders/[id]">;

// The id is only known at request time, so everything that reads params sits
// inside Suspense.
export default function Page(props: Props) {
  return <Suspense fallback={null}><Shell {...props} /></Suspense>;
}

async function Shell(props: Props) {
  const { lang } = await props.params;
  return <AdminShell lang={lang} section="orders"><OrderDetail lang={lang} params={props.params} searchParams={props.searchParams} /></AdminShell>;
}

async function OrderDetail({ lang, params, searchParams }: { lang: string } & Pick<Props, "params" | "searchParams">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!(await currentAdmin())) return <Denied lang={lang} path={`/orders/${encodeURIComponent(id)}`} retry={"retry" in query} />;
  const t = adminText(lang);
  const f = format(lang);
  const o = await getOrder(id);
  if (!o) return <p>{t.notFound}</p>;
  const s = o.shipping;
  const country = new Intl.DisplayNames([lang], { type: "region" }).of(s.country);
  return (
    <>
      <a href={`/${lang}/admin/orders`} className={`text-sm ${link}`}>← {t.nav.orders}</a>
      <div className="mb-6 mt-3 flex flex-wrap items-center gap-4">
        <h1 className="font-display text-4xl leading-tight">{o.title}</h1>
        <Badge status={o.status} label={t.statuses[o.status]} />
        {isTestOrder(o) && <span className="text-sm text-muted">{t.test}</span>}
      </div>
      <StatRow>
        <Stat label={t.price} value={f.eur(o.quote.priceEur)} detail={f.time(o.createdAt)} />
        <Stat label={t.cost} value={f.eur(o.quote.costEur)} />
        <Stat label={t.margin} title={t.marginHint} value={o.quote.costEur == null ? "–" : f.eur(o.quote.priceEur - o.quote.costEur)} detail={t.marginHint} />
        <Stat label={t.partCount} value={f.int(o.partCount)} detail={`${f.int(o.items.length)} ${t.items.toLowerCase()}`} />
      </StatRow>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="grid min-w-0 gap-6">
          <Panel title={t.delivery}>
            <div className="grid gap-6 sm:grid-cols-2">
              <address className="not-italic leading-relaxed">
                {s.name}<br />{s.line1}{s.line2 && <><br />{s.line2}</>}<br />{s.postalCode} {s.city}{s.state ? `, ${s.state}` : ""}<br />{country}
              </address>
              <div className="leading-relaxed">
                <a href={`mailto:${s.email}`} className={link}>{s.email}</a><br />{s.phone}<br />
                {o.userId ? <a href={`/${lang}/admin/users/${o.userId}`} className={link}>{t.customer}</a> : <span className="text-muted">{t.guest}</span>}
              </div>
            </div>
            {o.tracking && (
              <p className="mt-4 border-t border-line pt-4">
                {t.tracking} : {o.tracking.carrier}{" "}
                {o.tracking.url?.startsWith("https://") ? <a href={o.tracking.url} rel="noopener noreferrer" className={link}>{o.tracking.number ?? o.tracking.url}</a> : o.tracking.number}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-5 border-t border-line pt-4 text-sm">
              <a href={`/${lang}/order/${o.id}?k=${o.token}`} className={link}>{t.customerPage}</a>
              <a href={`/${lang}/create?job=${o.jobId}`} className={link}>{t.view3d}</a>
              <a href={`/${lang}/create/instructions?job=${o.jobId}`} className={link}>{t.instructions}</a>
            </div>
          </Panel>
          <Panel>
            <details>
              <summary className="cursor-pointer font-semibold">{t.itemList} ({o.items.length})</summary>
              <div className="mt-4">
                <Table empty={t.none} head={[{ label: t.items }, { label: t.quantity, right: true }]} rows={o.items.map((i) => ({ key: i.itemId, cells: [<span key="i" className="font-mono">{i.itemId}</span>, i.quantity] }))} />
              </div>
            </details>
          </Panel>
        </div>
        <div className="grid min-w-0 gap-6">
          <Panel>
            <OrderActions
              id={o.id}
              status={o.status}
              statuses={t.statuses}
              t={{ changeStatus: t.changeStatus, changeStatusHint: t.changeStatusHint, addNote: t.addNote, save: t.save, saving: t.saving, saved: t.saved, saveFailed: t.saveFailed }}
            />
          </Panel>
          {o.adminNotes && (
            <Panel title={t.notes}>
              <ul className="grid gap-3 text-sm">
                {[...o.adminNotes].reverse().map((n) => <li key={n.at}><p className="whitespace-pre-wrap">{n.text}</p><p className="text-xs text-muted">{f.time(n.at)}</p></li>)}
              </ul>
            </Panel>
          )}
          <Panel title={t.history}>
            <ul className="grid gap-3 text-sm">
              {[...o.history].reverse().map((h, i) => (
                <li key={i}>{t.statuses[h.status]}<span className="block text-xs text-muted">{f.time(h.at)}{h.note ? ` · ${h.note === BY_HAND ? t.byHand : h.note}` : ""}</span></li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
