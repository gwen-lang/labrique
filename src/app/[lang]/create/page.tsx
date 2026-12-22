import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Creator from "@/components/Creator";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { getDictionary, hasLocale } from "../dictionaries";

export async function generateMetadata({ params }: PageProps<"/[lang]/create">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = await getDictionary(lang);
  return { title: `${t.create.title} · Brique Brique`, robots: { index: false } };
}

export default async function CreatePage({ params }: PageProps<"/[lang]/create">) {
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
          <Creator t={t.create} sizes={t.composer.sizes} sizeLabel={t.composer.sizeLabel} lang={lang} />
        </div>
      </main>
      <SiteFooter t={t} lang={lang} home={false} path="/create" />
    </>
  );
}
