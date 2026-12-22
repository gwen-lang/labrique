import { AdminShell, Denied, Filters, link, PageTitle, Panel, Table, text } from "@/components/admin/ui";
import { allUsers, format, groupBy, isSale, matches, sum } from "@/lib/admin";
import { adminText } from "@/lib/admin-text";
import { currentAdmin } from "@/lib/auth";
import { listCreations } from "@/lib/creations";
import { listOrders } from "@/lib/orders";

type Props = PageProps<"/[lang]/admin/users">;

export default async function Page(props: Props) {
  const { lang } = await props.params;
  return <AdminShell lang={lang} section="users"><Users lang={lang} searchParams={props.searchParams} /></AdminShell>;
}

async function Users({ lang, searchParams }: { lang: string; searchParams: Props["searchParams"] }) {
  const query = await searchParams;
  if (!(await currentAdmin())) return <Denied lang={lang} path="/users" retry={"retry" in query} />;
  const t = adminText(lang);
  const f = format(lang);
  const q = text(query.q);
  const [users, creations, orders] = await Promise.all([allUsers(), listCreations(), listOrders()]);
  const made = groupBy(creations, (c) => c.userId ?? "");
  const bought = groupBy(orders.filter(isSale), (o) => o.userId ?? "");
  const rows = (users ?? [])
    .filter((u) => !q || matches(q, u.name, u.email))
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  return (
    <>
      <PageTitle title={`${t.nav.users} (${rows.length})`} />
      <Filters t={t} q={q} placeholder={t.searchUsers} />
      <Panel>
        <Table
          empty={users ? t.none : t.usersFailed}
          head={[{ label: t.customer }, { label: t.signedUp }, { label: t.creations, right: true }, { label: t.aiCost, right: true }, { label: t.orders, right: true }, { label: t.spent, right: true }]}
          rows={rows.map((u) => {
            const c = made.get(u.id) ?? [];
            const o = bought.get(u.id) ?? [];
            return {
              key: u.id,
              cells: [
                <span key="u">
                  <a href={`/${lang}/admin/users/${u.id}`} className={link}>{u.name || u.email}</a>
                  <span className="block text-xs text-muted">{u.email}{u.confirmedAt ? "" : ` · ${t.unconfirmed}`}</span>
                </span>,
                u.createdAt ? f.date(Date.parse(u.createdAt)) : "–",
                f.int(c.length),
                f.usd(sum(c, (x) => x.ai?.costUsd)),
                f.int(o.length),
                f.eur(sum(o, (x) => x.quote.priceEur)),
              ],
            };
          })}
        />
      </Panel>
    </>
  );
}
