import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { getDictionary, hasLocale } from "../dictionaries";

export async function generateMetadata({ params }: PageProps<"/[lang]/guide-prix">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = await getDictionary(lang);
  return {
    title: t.guide.metaTitle,
    description: t.guide.metaDescription,
    alternates: { languages: { fr: "/fr/guide-prix", en: "/en/guide-prix" } },
  };
}

export default async function PriceGuide({ params }: PageProps<"/[lang]/guide-prix">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = await getDictionary(lang);
  const g = t.guide;

  return (
    <>
      <SiteHeader t={t} lang={lang} home={false} path="/guide-prix" />
      <main>
        <article className="mx-auto max-w-3xl px-5 pb-24 pt-14 md:px-8">
          <p className="label text-outremer">{g.kicker}</p>
          <h1 className="mt-5 font-display text-[48px] leading-[0.98] tracking-[-0.02em] md:text-[68px]">{g.title}</h1>
          <p className="mt-6 text-xl leading-relaxed text-muted">{g.intro}</p>
          {g.sections.map((s, i) => (
            <section key={s.h} className="mt-14">
              <div className="flex items-center gap-3 text-outremer">
                <span className="font-mono text-sm">{String(i + 1).padStart(2, "0")}</span>
                <span className="cote flex-1 opacity-40" />
              </div>
              <h2 className="mt-4 font-display text-4xl leading-tight">{s.h}</h2>
              {"p" in s &&
                s.p?.map((para) => (
                  <p key={para} className="mt-4 text-lg leading-relaxed text-ink-soft">
                    {para}
                  </p>
                ))}
              {"list" in s && (
                <ul className="mt-5 flex flex-col gap-3">
                  {s.list?.map((li) => (
                    <li key={li} className="flex gap-3 text-lg leading-relaxed text-ink-soft">
                      <span aria-hidden="true" className="mt-2.5 h-2 w-2 shrink-0 rounded-full bg-outremer" />
                      {li}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          <div className="mt-16 rounded-[32px] bg-tenon p-8 md:p-10">
            <p className="text-lg text-ink-soft">{g.ctaText}</p>
            <Link href={`/${lang}#waitlist`} className="mt-5 inline-block rounded-full bg-ink px-6 py-3 font-semibold text-paper transition hover:bg-outremer">
              {g.cta} <span aria-hidden="true">→</span>
            </Link>
          </div>
        </article>
      </main>
      <SiteFooter t={t} lang={lang} home={false} path="/guide-prix" />
    </>
  );
}
