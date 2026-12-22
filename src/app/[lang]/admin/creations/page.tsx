import Backfill from "@/components/admin/Backfill";
import { CreationsTable, type Names } from "@/components/admin/rows";
import { AdminShell, Denied, Filters, link, PageTitle, Panel, text } from "@/components/admin/ui";
import { allUsers, matches } from "@/lib/admin";
import { adminText } from "@/lib/admin-text";
import { currentAdmin } from "@/lib/auth";
import { listCreations } from "@/lib/creations";

type Props = PageProps<"/[lang]/admin/creations">;
const PER_PAGE = 50;

export default async function Page(props: Props) {
  const { lang } = await props.params;
  return <AdminShell lang={lang} section="creations"><Creations lang={lang} searchParams={props.searchParams} /></AdminShell>;
}

async function Creations({ lang, searchParams }: { lang: string; searchParams: Props["searchParams"] }) {
  const query = await searchParams;
  if (!(await currentAdmin())) return <Denied lang={lang} path="/creations" retry={"retry" in query} />;
  const t = adminText(lang);
  const q = text(query.q);
  const status = text(query.status);
  const [all, users] = await Promise.all([listCreations(), allUsers()]);
  const names: Names = new Map((users ?? []).map((u) => [u.id, u.name || u.email || u.id]));
  const emails = new Map((users ?? []).map((u) => [u.id, u.email]));
  const rows = all.filter(
    (c) =>
      (!status || c.status === status) &&
      (!q || matches(q, c.id, c.title, c.prompt, c.userId && names.get(c.userId), c.userId && emails.get(c.userId))),
  );
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(text(query.page)) || 1));
  const to = (p: number) => `?${new URLSearchParams({ q, status, page: String(p) })}`;
  return (
    <>
      <PageTitle title={`${t.nav.creations} (${rows.length})`} />
      <Filters t={t} q={q} placeholder={t.searchCreations}>
        <select name="status" defaultValue={status} aria-label={t.status} className="rounded-lg bg-paper-raised px-3 py-2 text-sm ring-1 ring-line">
          <option value="">{t.allStatuses}</option>
          {(["done", "running", "error"] as const).map((s) => <option key={s} value={s}>{t.creationStatuses[s]}</option>)}
        </select>
      </Filters>
      <Panel>
        <CreationsTable creations={rows.slice((page - 1) * PER_PAGE, page * PER_PAGE)} names={names} t={t} lang={lang} />
      </Panel>
      {pages > 1 && (
        <div className="mt-4 flex justify-center gap-6 text-sm">
          {page > 1 && <a href={to(page - 1)} className={link} rel="prev">←</a>}
          <span>{page} / {pages}</span>
          {page < pages && <a href={to(page + 1)} className={link} rel="next">→</a>}
        </div>
      )}
      <Backfill t={{ backfill: t.backfill, backfillHint: t.backfillHint, backfilling: t.backfilling, backfilled: t.backfilled, saveFailed: t.saveFailed }} />
    </>
  );
}
