import BarChart from "@/components/admin/BarChart";
import { CreationsTable, OrdersTable, type Names } from "@/components/admin/rows";
import { AdminShell, Denied, link, PageTitle, Panel, PeriodPicker, Stat, StatRow } from "@/components/admin/ui";
import { allUsers, format, isSale, needsAction, readPeriod, since, sum, timeline, tokensOf } from "@/lib/admin";
import { adminText } from "@/lib/admin-text";
import { currentAdmin } from "@/lib/auth";
import { listCreations } from "@/lib/creations";
import { listOrders } from "@/lib/orders";

type Props = PageProps<"/[lang]/admin">;

export default async function Page(props: Props) {
  const { lang } = await props.params;
  return <AdminShell lang={lang} section="overview"><Overview lang={lang} searchParams={props.searchParams} /></AdminShell>;
}

async function Overview({ lang, searchParams }: { lang: string; searchParams: Props["searchParams"] }) {
  const query = await searchParams;
  if (!(await currentAdmin())) return <Denied lang={lang} path="" retry={"retry" in query} />;
  const t = adminText(lang);
  const f = format(lang);
  const days = readPeriod(query.d);
  const from = since(days);
  const [orders, creations, accounts] = await Promise.all([listOrders(), listCreations(from), allUsers()]);
  const users = accounts ?? [];
  const names: Names = new Map(users.map((u) => [u.id, u.name || u.email || u.id]));

  const sales = orders.filter((o) => isSale(o) && o.createdAt >= from);
  const costed = sales.filter((o) => o.quote.costEur != null);
  const failed = creations.filter((c) => c.status === "error").length;
  const aiCost = sum(creations, (c) => c.ai?.costUsd);
  const withCost = creations.filter((c) => c.ai).length;
  const todo = orders.filter(needsAction);

  return (
    <>
      <PageTitle title={t.title}><PeriodPicker t={t} days={days} /></PageTitle>
      <StatRow>
        <Stat label={t.revenue} value={f.eur(sum(sales, (o) => o.quote.priceEur))} detail={`${f.int(sales.length)} ${t.paidOrders}`} />
        <Stat label={t.margin} title={t.marginHint} value={f.eur(sum(costed, (o) => o.quote.priceEur - o.quote.costEur!))} detail={t.marginHint} />
        <Stat label={t.creations} value={f.int(creations.length)} detail={`${f.int(failed)} ${t.failed}`} />
        <Stat label={t.newUsers} value={accounts ? f.int(users.filter((u) => Date.parse(u.createdAt ?? "") >= from).length) : "–"} detail={accounts ? `${f.int(users.length)} ${t.totalUsers}` : t.usersFailed} />
        <Stat label={t.aiCost} value={f.usd(aiCost)} detail={`${f.compact(sum(creations, tokensOf))} tokens${withCost ? ` · ${f.usd(aiCost / withCost)} ${t.perCreation}` : ""}`} />
      </StatRow>
      <div className="mt-6 grid gap-6">
        <Panel>
          <BarChart
            lang={lang}
            asTable={t.asTable}
            dateLabel={t.date}
            rows={timeline(days, orders, creations, users)}
            tabs={[
              { id: "revenue", label: t.revenue, unit: "eur" },
              { id: "creations", label: t.creations, unit: "int" },
              { id: "users", label: t.newUsers, unit: "int" },
              { id: "aiCost", label: t.aiCost, unit: "usd" },
            ]}
          />
        </Panel>
        <Panel title={`${t.waiting}${todo.length ? ` (${todo.length})` : ""}`}>
          {todo.length ? (
            <>
              <p className="-mt-3 mb-4 text-sm text-muted">{t.waitingHint}</p>
              <OrdersTable orders={todo} t={t} lang={lang} />
            </>
          ) : (
            <p className="text-sm text-muted">{t.waitingNone}</p>
          )}
        </Panel>
        <Panel title={t.recentOrders} action={<a href={`/${lang}/admin/orders`} className={`text-sm ${link}`}>{t.all}</a>}>
          <OrdersTable orders={orders.slice(0, 5)} t={t} lang={lang} />
        </Panel>
        <Panel title={t.recentCreations} action={<a href={`/${lang}/admin/creations`} className={`text-sm ${link}`}>{t.all}</a>}>
          <CreationsTable creations={creations.slice(0, 5)} names={names} t={t} lang={lang} />
        </Panel>
      </div>
    </>
  );
}
