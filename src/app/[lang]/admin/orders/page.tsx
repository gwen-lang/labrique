import { OrdersTable } from "@/components/admin/rows";
import { AdminShell, Denied, Filters, PageTitle, Panel, text } from "@/components/admin/ui";
import { matches } from "@/lib/admin";
import { adminText } from "@/lib/admin-text";
import { currentAdmin } from "@/lib/auth";
import { listOrders, ORDER_STATUSES } from "@/lib/orders";

type Props = PageProps<"/[lang]/admin/orders">;

export default async function Page(props: Props) {
  const { lang } = await props.params;
  return <AdminShell lang={lang} section="orders"><Orders lang={lang} searchParams={props.searchParams} /></AdminShell>;
}

async function Orders({ lang, searchParams }: { lang: string; searchParams: Props["searchParams"] }) {
  const query = await searchParams;
  if (!(await currentAdmin())) return <Denied lang={lang} path="/orders" retry={"retry" in query} />;
  const t = adminText(lang);
  const q = text(query.q);
  const status = text(query.status);
  const orders = (await listOrders()).filter(
    (o) => (!status || o.status === status) && (!q || matches(q, o.id, o.title, o.shipping.name, o.shipping.email)),
  );
  return (
    <>
      <PageTitle title={`${t.nav.orders} (${orders.length})`}>
        {/* A file download, not a page: no client-side navigation. */}
        <a href="/api/admin/orders/export" download className="rounded-lg px-4 py-2 text-sm font-semibold ring-1 ring-line hover:ring-ink/40">{t.exportCsv}</a>
      </PageTitle>
      <Filters t={t} q={q} placeholder={t.searchOrders}>
        <select name="status" defaultValue={status} aria-label={t.status} className="rounded-lg bg-paper-raised px-3 py-2 text-sm ring-1 ring-line">
          <option value="">{t.allStatuses}</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{t.statuses[s]}</option>)}
        </select>
      </Filters>
      <Panel><OrdersTable orders={orders} t={t} lang={lang} /></Panel>
    </>
  );
}
