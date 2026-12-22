import BarChart from "@/components/admin/BarChart";
import { AdminShell, Denied, link, PageTitle, Panel, PeriodPicker, Stat, StatRow, Table } from "@/components/admin/ui";
import { allUsers, format, groupBy, readPeriod, since, sum, timeline } from "@/lib/admin";
import { adminText } from "@/lib/admin-text";
import { currentAdmin } from "@/lib/auth";
import { listCreations, type Creation } from "@/lib/creations";
import { quotaToday } from "@/lib/quota";

type Props = PageProps<"/[lang]/admin/costs">;

export default async function Page(props: Props) {
  const { lang } = await props.params;
  return <AdminShell lang={lang} section="costs"><Costs lang={lang} searchParams={props.searchParams} /></AdminShell>;
}

async function Costs({ lang, searchParams }: { lang: string; searchParams: Props["searchParams"] }) {
  const query = await searchParams;
  if (!(await currentAdmin())) return <Denied lang={lang} path="/costs" retry={"retry" in query} />;
  const t = adminText(lang);
  const f = format(lang);
  const days = readPeriod(query.d);
  const [creations, users, quota] = await Promise.all([listCreations(since(days)), allUsers(), quotaToday().catch(() => null)]);
  const names = new Map((users ?? []).map((u) => [u.id, u.name || u.email || u.id]));
  const known = creations.filter((c) => c.ai);
  const unknown = creations.filter((c) => !c.ai && c.status !== "running").length;
  const cost = (rows: Creation[]) => sum(rows, (c) => c.ai?.costUsd);

  const head = (first: string) => [{ label: first }, { label: t.creations, right: true }, { label: t.input, right: true }, { label: t.output, right: true }, { label: t.aiCost, right: true }, { label: t.average, right: true }];
  const cells = (rows: Creation[]) => [
    f.int(rows.length),
    f.int(sum(rows, (c) => c.ai!.inputTokens)),
    f.int(sum(rows, (c) => c.ai!.outputTokens)),
    f.usd(cost(rows)),
    f.usd(cost(rows) / rows.length),
  ];
  const bySize = groupBy(known, (c) => c.size ?? "–");
  const byUser = [...groupBy(known, (c) => c.userId ?? (c.tester ? "test" : "guest"))].sort((a, b) => cost(b[1]) - cost(a[1]));

  return (
    <>
      <PageTitle title={t.nav.costs}><PeriodPicker t={t} days={days} /></PageTitle>
      <StatRow>
        <Stat label={t.aiCost} value={f.usd(cost(creations))} detail={known.length ? `${f.usd(cost(known) / known.length)} ${t.perCreation}` : undefined} />
        <Stat label={t.input} value={f.compact(sum(known, (c) => c.ai!.inputTokens))} />
        <Stat label={t.output} value={f.compact(sum(known, (c) => c.ai!.outputTokens))} />
        <Stat label={t.failedCost} value={f.usd(cost(known.filter((c) => c.status === "error")))} detail={unknown ? `${f.int(unknown)} × ${t.noData}` : undefined} />
        {quota && <Stat label={t.today} value={`${quota.site} / ${quota.siteLimit}`} detail={`${quota.perVisitor} ${t.perVisitor} · ${t.testToday} ${quota.test} / ${quota.testLimit}`} />}
      </StatRow>
      <div className="mt-6 grid gap-6">
        <Panel>
          <BarChart lang={lang} asTable={t.asTable} dateLabel={t.date} rows={timeline(days, [], creations, [])} tabs={[{ id: "aiCost", label: t.aiCost, unit: "usd" }, { id: "tokens", label: t.tokens, unit: "int" }]} />
        </Panel>
        <Panel title={t.bySize}>
          <Table empty={t.none} head={head(t.size)} rows={["S", "M", "L", "XL", "–"].flatMap((s) => { const rows = bySize.get(s); return rows ? [{ key: s, cells: [s, ...cells(rows)] }] : []; })} />
        </Panel>
        <Panel title={t.byCustomer}>
          <Table
            empty={t.none}
            head={head(t.customer)}
            rows={byUser.map(([id, rows]) => ({
              key: id,
              cells: [id === "guest" ? t.guest : id === "test" ? t.testLink : <a key="u" href={`/${lang}/admin/users/${id}`} className={link}>{names.get(id) ?? id.slice(0, 8)}</a>, ...cells(rows)],
            }))}
          />
        </Panel>
      </div>
      <p className="mt-6 text-sm text-muted">{t.costNote}</p>
    </>
  );
}
