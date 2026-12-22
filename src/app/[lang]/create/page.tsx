import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Creator from "@/components/Creator";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { getCreation } from "@/lib/creations";
import { getJob, JOB_ID } from "@/lib/jobs";
import { publicResult } from "@/lib/pipeline";
import { getDictionary, hasLocale, type Dictionary } from "../dictionaries";

export async function generateMetadata({ params }: PageProps<"/[lang]/create">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = await getDictionary(lang);
  return { title: `${t.create.title} · Brique Brique`, robots: { index: false } };
}

export default async function CreatePage({ params, searchParams }: PageProps<"/[lang]/create">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = await getDictionary(lang);

  return (
    <>
      <SiteHeader t={t} lang={lang} home={false} path="/create" />
      <main className="mx-auto max-w-6xl px-5 pb-24 pt-14 md:px-8">
        <p className="label text-outremer">{t.create.prototype}</p>
        <h1 className="mt-5 font-display text-[48px] leading-[0.98] tracking-[-0.02em] md:text-[68px]">{t.create.title}</h1>
        <p className="mt-6 max-w-2xl text-xl leading-relaxed text-muted">{t.create.subtitle}</p>
        <div className="mt-12">
          <Suspense fallback={<div className="min-h-80" />}>
            <Loaded searchParams={searchParams} t={t} lang={lang} />
          </Suspense>
        </div>
      </main>
      <SiteFooter t={t} lang={lang} home={false} path="/create" />
    </>
  );
}

/** The creator, with a saved model already open when the address names one (?job=<id>). */
async function Loaded({ searchParams, t, lang }: { searchParams: PageProps<"/[lang]/create">["searchParams"]; t: Dictionary; lang: string }) {
  const { job: id } = await searchParams;
  const job = typeof id === "string" && JOB_ID.test(id) ? await getJob(id) : null;
  const props = { t: t.create, sizes: t.composer.sizes, sizeLabel: t.composer.sizeLabel, lang };
  if (typeof id !== "string" || job?.status !== "done") return <Creator {...props} />;
  // The customer may have renamed it.
  const title = (await getCreation(id, job.createdAt))?.title ?? job.result.title;
  return <Creator {...props} saved={{ jobId: id, result: { ...publicResult(job.result), title } }} />;
}
