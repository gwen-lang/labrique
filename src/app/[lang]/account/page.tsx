import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import AccountSettings from "@/components/AccountSettings";
import CreationCard from "@/components/CreationCard";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { currentUser } from "@/lib/auth";
import { userCreations } from "@/lib/creations";
import { userOrders } from "@/lib/orders";
import { getDictionary, hasLocale, type Dictionary, type Locale } from "../dictionaries";

export async function generateMetadata({ params }: PageProps<"/[lang]/account">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = await getDictionary(lang);
  return { title: `${t.account.title} · Brique Brique`, robots: { index: false } };
}

export default async function AccountPage({ params, searchParams }: PageProps<"/[lang]/account">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <>
      <SiteHeader t={t} lang={lang} home={false} path="/account" />
      <main className="mx-auto min-h-[60vh] max-w-6xl px-5 pb-24 pt-14 md:px-8">
        <Suspense fallback={<p className="label text-muted">…</p>}>
          <Account searchParams={searchParams} t={t} lang={lang} />
        </Suspense>
      </main>
      <SiteFooter t={t} lang={lang} home={false} path="/account" />
    </>
  );
}

async function Account({ searchParams, t, lang }: { searchParams: PageProps<"/[lang]/account">["searchParams"]; t: Dictionary; lang: Locale }) {
  const retry = "retry" in (await searchParams) ? "&retry=1" : "";
  const user = await currentUser();
  if (!user) redirect(`/${lang}/login?next=/${lang}/account${retry}`);
  const [creations, orders] = await Promise.all([userCreations(user.id), userOrders(user.id)]);
  const a = t.account;
  const locale = lang === "fr" ? "fr-FR" : "en-GB";
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" });
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "Europe/Paris" });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="label text-outremer">{a.title}</p>
          <h1 className="mt-4 font-display text-[44px] leading-[1] tracking-[-0.02em] md:text-[56px]">
            {a.hello}{user.name ? <> <em className="text-outremer">{user.name}</em></> : null}
          </h1>
        </div>
        <a href={`/${lang}/create`} className="rounded-full bg-outremer px-6 py-3 font-semibold text-white hover:bg-outremer-deep">{a.new}</a>
      </div>

      <section className="mt-12" aria-labelledby="creations">
        <h2 id="creations" className="font-display text-3xl">{a.creations} <span className="font-mono text-sm text-muted">{creations.length}</span></h2>
        {creations.length === 0 ? (
          <p className="plate mt-5 rounded-[22px] p-10 text-center text-muted ring-1 ring-line">{a.empty}</p>
        ) : (
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {creations.map((c) => (
              <CreationCard
                key={c.id}
                t={a}
                lang={lang}
                creation={{ id: c.id, status: c.status, title: c.title ?? c.prompt ?? a.photo, size: c.size, partCount: c.partCount }}
                date={day.format(c.createdAt)}
                price={c.priceEur != null ? money.format(c.priceEur) : undefined}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="mt-16" aria-labelledby="orders">
        <h2 id="orders" className="font-display text-3xl">{a.orders} <span className="font-mono text-sm text-muted">{orders.length}</span></h2>
        {orders.length === 0 ? (
          <p className="mt-5 text-muted">{a.emptyOrders}</p>
        ) : (
          <ul className="mt-5 divide-y divide-line rounded-[22px] bg-paper-raised px-5 ring-1 ring-line">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
                <div className="min-w-48 flex-1">
                  <p className="font-medium">{o.title}</p>
                  <p className="font-mono text-xs text-muted">{t.order.number} {o.id.slice(0, 8).toUpperCase()} · {day.format(o.createdAt)}</p>
                </div>
                <p className="text-sm">{t.order.status[o.status]}</p>
                <p className="font-mono">{money.format(o.quote.priceEur)}</p>
                <a href={`/${lang}/order/${o.id}?k=${o.token}`} className="text-sm font-semibold text-outremer hover:underline">{a.follow} →</a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-16" aria-labelledby="settings">
        <h2 id="settings" className="font-display text-3xl">{a.settings}</h2>
        <AccountSettings t={a} lang={lang} name={user.name ?? ""} email={user.email} />
      </section>
    </>
  );
}
