import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Image from "next/image";
import ModelShot from "@/components/ModelShot";
import { models } from "@/data/models";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import Stamp from "@/components/Stamp";
import { getDictionary, hasLocale } from "../dictionaries";

export async function generateMetadata({ params }: PageProps<"/[lang]/exemple">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = await getDictionary(lang);
  return {
    title: t.example.metaTitle,
    description: t.example.metaDescription,
    alternates: { languages: { fr: "/fr/exemple", en: "/en/exemple" } },
  };
}

export default async function Example({ params }: PageProps<"/[lang]/exemple">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = await getDictionary(lang);
  const e = t.example;
  const dog = models.dog;
  const parts = dog.partsList;
  const q = lang === "fr" ? ["« ", " »"] : ["“", "”"];
  const stampText = lang === "fr" ? "PIÈCE UNIQUE · BRIQUE BRIQUE · N° 0002 · " : "ONE OF A KIND · BRIQUE BRIQUE · NO. 0002 · ";

  return (
    <>
      <SiteHeader t={t} lang={lang} home={false} path="/exemple" />
      <main>
        <section className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 pb-20 pt-14 md:px-8 lg:grid-cols-2">
          <div>
            <p className="label text-outremer">{e.kicker}</p>
            <h1 className="mt-5 font-display text-[52px] leading-[0.95] tracking-[-0.02em] md:text-[80px]">
              {e.title1} <em className="text-outremer">{e.title2}</em>
            </h1>
            <div className="mt-8 rounded-[22px] bg-paper-raised p-5 ring-1 ring-line">
              <p className="label text-muted">{e.promptLabel}</p>
              <p className="mt-2 font-display text-2xl italic">{q[0]}{e.prompt}{q[1]}</p>
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-[22px] bg-line ring-1 ring-line sm:grid-cols-4">
              {[
                [e.specs.parts, String(dog.parts)],
                [e.specs.colors, String(dog.colors.length)],
                [e.specs.size, `${dog.widthCm}×${dog.depthCm}×${dog.heightCm} cm`],
                [e.specs.steps, String(dog.steps)],
              ].map(([k, v]) => (
                <div key={k} className="bg-paper-raised p-4">
                  <dt className="label text-muted">{k}</dt>
                  <dd className="mt-1 font-mono text-lg">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="relative">
            <div className="plate rounded-[32px] bg-paper-raised p-6 ring-1 ring-line">
              <ModelShot model="dog" priority alt={e.prompt} className="mx-auto w-full max-w-lg" />
            </div>
            <Stamp text={stampText} className="absolute -right-4 -top-5 h-24 w-24" />
          </div>
        </section>

        <section className="border-t border-line bg-paper-sunk/60 py-20">
          <div className="mx-auto max-w-[1200px] px-5 md:px-8">
            <h2 className="font-display text-5xl leading-none md:text-6xl">{e.stepsTitle}</h2>
            <p className="mt-3 max-w-xl text-muted">{e.stepsText}</p>
            <ol className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {dog.stepImages.map((img, i) => (
                <li key={img.src} className="rounded-[22px] bg-paper-raised p-3 ring-1 ring-line">
                  <div className="plate rounded-[14px] bg-paper p-2">
                    <Image src={img.src} width={img.width} height={img.height} alt={`${e.step} ${i + 1}`} sizes="(min-width: 640px) 280px, 50vw" className="w-full" />
                  </div>
                  <p className="label mt-3 px-1 text-outremer">
                    {e.step} {String(i + 1).padStart(2, "0")}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="py-20">
          <div className="mx-auto grid max-w-[1200px] gap-10 px-5 md:px-8 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <h2 className="font-display text-5xl leading-none md:text-6xl">{e.partsTitle}</h2>
              <p className="mt-3 max-w-sm text-muted">{e.partsText}</p>
            </div>
            <table className="w-full text-left">
              <thead>
                <tr className="label border-b border-ink text-muted">
                  <th className="py-3 font-normal">{e.color}</th>
                  <th className="py-3 font-normal">{lang === "fr" ? "Réf." : "Ref."}</th>
                  <th className="py-3 text-right font-normal">{e.qty}</th>
                </tr>
              </thead>
              <tbody>
                {parts.map((p) => {
                  const [kind, dims] = p.part.split(" ");
                  return (
                  <tr key={`${p.part}-${p.color}`} className="border-b border-line">
                    <td className="py-3">
                      <span className="flex items-center gap-3">
                        <span className="h-5 w-8 rounded-[4px] ring-1 ring-ink/10" style={{ background: p.hex }} />
                        <span>
                          {e.partTypes[kind as keyof typeof e.partTypes]} {dims.replace("x", "×")} · {e.colorNames[p.color as keyof typeof e.colorNames]}
                        </span>
                      </span>
                    </td>
                    <td className="py-3 font-mono text-sm text-muted">LB-{kind.slice(0, 2).toUpperCase()}{dims.replace("x", "")}-{p.color.slice(0, 3).toUpperCase()}</td>
                    <td className="py-3 text-right font-mono">{p.qty}</td>
                  </tr>
                  );
                })}
                <tr>
                  <td className="pt-4 font-semibold" colSpan={2}>Total</td>
                  <td className="pt-4 text-right font-mono font-semibold">{dog.parts}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mx-auto mt-8 max-w-[1200px] px-5 text-sm text-muted md:px-8">{e.note}</p>
        </section>

        <section className="px-5 pb-24 md:px-8">
          <div className="plate-light mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-6 rounded-[32px] bg-outremer p-10 text-white md:flex-row md:items-center md:p-14">
            <div>
              <h2 className="font-display text-5xl leading-none md:text-6xl">{e.makeYours}</h2>
              <p className="mt-3 text-white/85">{e.makeYoursText}</p>
            </div>
            <Link href={`/${lang}#idea`} className="rounded-full bg-tenon px-6 py-3 font-semibold text-ink transition hover:bg-white">
              {t.nav.cta} <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter t={t} lang={lang} home={false} path="/exemple" />
    </>
  );
}
