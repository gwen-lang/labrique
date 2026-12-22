import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import PayButton from "@/components/PayButton";
import { getOrder, tokenMatches, type OrderStatus } from "@/lib/orders";
import { confirmReturn, paymentsEnabled } from "@/lib/payments";
import { getDictionary, hasLocale } from "../../dictionaries";

// The customer's order and its tracking: /fr/order/<id>?k=<token>

export async function generateMetadata({ params }: PageProps<"/[lang]/order/[id]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = await getDictionary(lang);
  return { title: `${t.order.title} · Brique Brique`, robots: { index: false } };
}

const STEPS: OrderStatus[] = ["awaiting_payment", "paid", "processing", "shipped"];

export default function OrderStatusPage({ params, searchParams }: PageProps<"/[lang]/order/[id]">) {
  // The order id is only known at request time, so everything that reads
  // params sits inside Suspense.
  return (
    <Suspense fallback={null}>
      <Page params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Page({ params, searchParams }: PageProps<"/[lang]/order/[id]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <>
      <SiteHeader t={t} lang={lang} home={false} path="/create" />
      <main className="mx-auto max-w-3xl px-5 pb-24 pt-14 md:px-8">
        <Loaded params={params} searchParams={searchParams} t={t.order} tc={t.checkout} lang={lang} />
      </main>
      <SiteFooter t={t} lang={lang} home={false} path="/create" />
    </>
  );
}

async function Loaded({
  params,
  searchParams,
  t,
  tc,
  lang,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  t: Awaited<ReturnType<typeof getDictionary>>["order"];
  tc: Awaited<ReturnType<typeof getDictionary>>["checkout"];
  lang: "fr" | "en";
}) {
  const { id } = await params;
  const { k, session_id: sessionId } = await searchParams;
  let order = await getOrder(id);
  if (!order || !tokenMatches(order, typeof k === "string" ? k : null)) return <p>{t.notFound}</p>;
  // Back from Stripe: confirm with Stripe itself, then read the order again.
  if (typeof sessionId === "string" && order.status === "awaiting_payment") {
    try {
      await confirmReturn(order, sessionId);
      order = (await getOrder(id)) ?? order;
    } catch (e) {
      console.error("payment confirmation failed", e);
    }
  }

  const money = new Intl.NumberFormat(lang === "fr" ? "fr-FR" : "en-GB", { style: "currency", currency: "EUR" }).format(order.quote.priceEur);
  const date = (ms: number) => new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(ms);
  // "submitted" shows as paid; cancelled and needs_attention get their own note.
  const shown = order.status === "submitted" ? "paid" : order.status;
  const reached = STEPS.indexOf(shown as OrderStatus);
  const s = order.shipping;

  return (
    <div>
      <p className="label text-outremer">{t.title}</p>
      <h1 className="mt-4 font-display text-[40px] leading-[1] tracking-[-0.02em]">{order.title}</h1>
      <p className="mt-3 font-mono text-sm text-muted">
        {t.number} {order.id.slice(0, 8).toUpperCase()} · {date(order.createdAt)}
      </p>

      {order.status === "cancelled" || order.status === "needs_attention" ? (
        <p className="mt-8 rounded-xl bg-red-50 p-4 text-red-900 ring-1 ring-red-200">{t.status[order.status]}</p>
      ) : (
        <ol className="mt-10 grid grid-cols-4 gap-2">
          {STEPS.map((step, i) => (
            <li key={step} className="text-sm">
              <div className={`h-1.5 rounded-full ${i <= reached ? "bg-outremer" : "bg-line"}`} />
              <p className={`mt-2 ${i <= reached ? "font-semibold" : "text-muted"}`}>{t.status[step]}</p>
            </li>
          ))}
        </ol>
      )}

      {order.status === "awaiting_payment" && (
        <div className="mt-8 max-w-sm">
          <PayButton t={tc} lang={lang} orderId={order.id} token={order.token} priceEur={order.quote.priceEur} enabled={paymentsEnabled()} />
        </div>
      )}
      {order.payment?.paidAt && <p className="mt-8 rounded-xl bg-tenon/30 p-4 font-medium">✓ {t.thanks}</p>}

      {order.tracking && (order.tracking.url || order.tracking.number) && (
        <div className="mt-8 rounded-[18px] bg-paper-raised p-5 ring-1 ring-line">
          <p className="text-sm font-medium">{t.tracking}</p>
          <p className="mt-1 font-mono">
            {order.tracking.carrier} {order.tracking.number}
          </p>
          {order.tracking.url?.startsWith("https://") && (
            <a href={order.tracking.url} className="mt-2 inline-block text-sm font-semibold text-outremer hover:underline" rel="noopener noreferrer">
              {t.follow} →
            </a>
          )}
        </div>
      )}

      <div className="mt-8 grid gap-6 rounded-[18px] bg-paper-raised p-5 ring-1 ring-line sm:grid-cols-2">
        <div>
          <p className="text-sm font-medium">{t.deliverTo}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {s.name}<br />{s.line1}{s.line2 && <><br />{s.line2}</>}<br />{s.postalCode} {s.city}{s.state ? `, ${s.state}` : ""}<br />
            {new Intl.DisplayNames([lang], { type: "region" }).of(s.country)}
          </p>
        </div>
        <div>
          <p className="text-sm font-medium">{t.total}</p>
          <p className="mt-1 font-mono text-2xl">{money}</p>
          <p className="text-sm text-muted">{order.partCount} {t.pieces}</p>
          <a href={`/${lang}/create/instructions?job=${order.jobId}`} className="mt-3 inline-block text-sm font-semibold text-outremer hover:underline">
            📘 {t.instructions}
          </a>
        </div>
      </div>
      <p className="mt-6 text-xs text-muted">{t.keepLink}</p>
    </div>
  );
}
