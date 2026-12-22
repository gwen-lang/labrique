import { Suspense } from "react";
import { CreationsTable, OrdersTable } from "@/components/admin/rows";
import { AdminShell, Denied, link, Panel, Stat, StatRow } from "@/components/admin/ui";
import { allUsers, format, isSale, sum, tokensOf } from "@/lib/admin";
import { adminText } from "@/lib/admin-text";
import { currentAdmin } from "@/lib/auth";
import { listCreations } from "@/lib/creations";
import { listOrders } from "@/lib/orders";

type Props = PageProps<"/[lang]/admin/users/[id]">;

// The id is only known at request time, so everything that reads params sits
// inside Suspense.
export default function Page(props: Props) {
  return <Suspense fallback={null}><Shell {...props} /></Suspense>;
}

async function Shell(props: Props) {
  const { lang } = await props.params;
  return <AdminShell lang={lang} section="users"><UserDetail lang={lang} params={props.params} searchParams={props.searchParams} /></AdminShell>;
}

async function UserDetail({ lang, params, searchParams }: { lang: string } & Pick<Props, "params" | "searchParams">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!(await currentAdmin())) return <Denied lang={lang} path={`/users/${encodeURIComponent(id)}`} retry={"retry" in query} />;
  const t = adminText(lang);
  const f = format(lang);
  const [users, allCreations, allOrders] = await Promise.all([allUsers(), listCreations(), listOrders()]);
  const user = users?.find((u) => u.id === id);
  if (!user) return <p>{users ? t.notFound : t.usersFailed}</p>;
  const creations = allCreations.filter((c) => c.userId === id);
  const orders = allOrders.filter((o) => o.userId === id);
  const sales = orders.filter(isSale);
  return (
    <>
      <a href={`/${lang}/admin/users`} className={`text-sm ${link}`}>← {t.nav.users}</a>
      <h1 className="mt-3 font-display text-4xl leading-tight">{user.name || user.email}</h1>
      <p className="mb-6 mt-1 text-muted">
        <a href={`mailto:${user.email}`} className={link}>{user.email}</a>
        {user.confirmedAt ? "" : ` · ${t.unconfirmed}`}
        {user.createdAt ? ` · ${t.signedUp} ${f.date(Date.parse(user.createdAt))}` : ""}
      </p>
      <StatRow>
        <Stat label={t.spent} value={f.eur(sum(sales, (o) => o.quote.priceEur))} detail={`${f.int(sales.length)} ${t.paidOrders}`} />
        <Stat label={t.creations} value={f.int(creations.length)} />
        <Stat label={t.tokens} value={f.compact(sum(creations, tokensOf))} />
        <Stat label={t.aiCost} value={f.usd(sum(creations, (c) => c.ai?.costUsd))} />
      </StatRow>
      <div className="mt-6 grid gap-6">
        <Panel title={t.orders}><OrdersTable orders={orders} t={t} lang={lang} /></Panel>
        <Panel title={t.creations}><CreationsTable creations={creations} names={new Map([[id, user.name || user.email || id]])} t={t} lang={lang} /></Panel>
      </div>
    </>
  );
}
