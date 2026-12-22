import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Checkout from "@/components/Checkout";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { getJob, JOB_ID } from "@/lib/jobs";
import { paymentsEnabled } from "@/lib/payments";
import { getDictionary, hasLocale } from "../../dictionaries";

// Checkout for a finished model: /fr/create/order?job=<id>

export async function generateMetadata({ params }: PageProps<"/[lang]/create/order">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = await getDictionary(lang);
  return { title: `${t.checkout.title} · Brique Brique`, robots: { index: false } };
}

export default async function OrderPage({ params, searchParams }: PageProps<"/[lang]/create/order">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <>
      <SiteHeader t={t} lang={lang} home={false} path="/create" />
      <main className="mx-auto max-w-6xl px-5 pb-24 pt-14 md:px-8">
        <p className="label text-outremer">{t.checkout.title}</p>
        <h1 className="mt-4 mb-10 font-display text-[40px] leading-[1] tracking-[-0.02em] md:text-[56px]">{t.checkout.heading}</h1>
        <Suspense fallback={null}>
          <Loaded searchParams={searchParams} t={t.checkout} lang={lang} />
        </Suspense>
      </main>
      <SiteFooter t={t} lang={lang} home={false} path="/create" />
    </>
  );
}

async function Loaded({
  searchParams,
  t,
  lang,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  t: Awaited<ReturnType<typeof getDictionary>>["checkout"];
  lang: "fr" | "en";
}) {
  const job = (await searchParams).job;
  if (typeof job !== "string" || !JOB_ID.test(job)) return <p>{t.notFound}</p>;
  const data = await getJob(job);
  if (data?.status !== "done") return <p>{t.notFound}</p>;
  const { title, partCount, priceEur } = data.result;
  return <Checkout t={t} lang={lang} jobId={job} summary={{ title, partCount, priceEur }} paymentsEnabled={paymentsEnabled()} />;
}
