import Link from "next/link";
import { notFound } from "next/navigation";
import BrickModel, { BlueprintModel, modelPalette, modelStats, type ModelName } from "@/components/BrickModel";
import Composer from "@/components/Composer";
import PrefillButton from "@/components/PrefillButton";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import Stamp from "@/components/Stamp";
import WaitlistForm from "@/components/WaitlistForm";
import { getDictionary, hasLocale } from "./dictionaries";

function Kicker({ children, className = "text-outremer" }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`label flex items-center gap-2 ${className}`}>
      <span aria-hidden="true" className="inline-flex gap-[3px]">
        <span className="h-[7px] w-[7px] rounded-full bg-current" />
        <span className="h-[7px] w-[7px] rounded-full bg-current" />
      </span>
      {children}
    </p>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0" aria-hidden="true">
      <circle cx="8" cy="8" r="8" fill="#2b37e8" />
      <path d="m4.8 8.2 2.1 2.1 4.3-4.5" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Swatches({ colors }: { colors: string[] }) {
  return (
    <span className="inline-flex -space-x-1">
      {colors.map((c) => (
        <span
          key={c}
          className="h-4 w-4 rounded-full ring-2 ring-paper-raised"
          style={{ background: modelPalette[c as keyof typeof modelPalette][1] }}
        />
      ))}
    </span>
  );
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = await getDictionary(lang);
  const cottage = modelStats("cottage");
  const dog = modelStats("dog");
  const lighthouse = modelStats("lighthouse");
  const boat = modelStats("boat");
  const q: [string, string] = lang === "fr" ? ["« ", " »"] : ["“", "”"];
  const stampText = lang === "fr" ? "PIÈCE UNIQUE · LA BRIQUE · N° 0001 · " : "ONE OF A KIND · LA BRIQUE · NO. 0001 · ";

  return (
    <>
      <SiteHeader t={t} lang={lang} />

      <main>
        {/* ── Hero ─────────────────────────────────────────── */}
        <section className="relative overflow-hidden">
          <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 pb-16 pt-12 md:px-8 lg:grid-cols-[1.08fr_1fr] lg:pb-24 lg:pt-16">
            <div>
              <span className="label inline-flex items-center gap-2 rounded-full bg-tenon px-3 py-1.5 text-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-ink" />
                {t.hero.badge}
              </span>
              <h1 className="mt-6 font-display text-[56px] leading-[0.95] tracking-[-0.02em] text-ink sm:text-[76px] lg:text-[92px]">
                {t.hero.title1}{" "}
                <em className="text-outremer">{t.hero.title2}</em>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">{t.hero.subtitle}</p>
              <div className="mt-8 max-w-xl">
                <Composer id="idea" labels={t.composer} />
                <p className="mt-3 px-1 text-sm text-muted">{t.composer.hint}</p>
              </div>
            </div>

            <div className="relative">
              <div className="plate flex aspect-square flex-col rounded-[32px] bg-paper-raised p-6 ring-1 ring-line">
                <div className="flex items-center justify-between pr-16 text-muted">
                  <span className="label">{t.value.card.ref} · {t.value.card.title}</span>
                </div>
                <div className="relative flex-1">
                  <BrickModel model="cottage" label={t.value.card.title} className="absolute inset-0 h-full w-full drop-shadow-[0_24px_24px_rgb(15_20_48/0.18)]" />
                </div>
                <div className="mx-[6%] text-outremer">
                  <div className="cote" />
                  <p className="label mt-2.5 flex justify-between">
                    <span>{cottage.width} × {cottage.depth} × {cottage.height} cm</span>
                    <span>{cottage.parts} {t.hero.parts}</span>
                  </p>
                </div>
              </div>
              <Stamp text={stampText} className="absolute -right-1 -top-6 h-24 w-24 sm:-right-4 sm:h-28 sm:w-28" />
              <div className="mt-4 grid grid-cols-2 gap-4">
                {([
                  ["dog", t.hero.fromPhoto, dog.parts],
                  ["lighthouse", t.hero.fromSentence, lighthouse.parts],
                ] as [ModelName, string, number][]).map(([m, label, parts]) => (
                  <div key={m} className="flex items-center gap-3 rounded-[22px] bg-paper-raised p-3 ring-1 ring-line">
                    <span className="plate flex h-16 w-16 shrink-0 items-center justify-center rounded-[14px] bg-paper-sunk">
                      <BrickModel model={m} animate={false} label={label} className="h-14 w-14" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{label}</span>
                      <span className="label text-muted">{parts} {t.hero.parts}</span>
                    </span>
                  </div>
                ))}
              </div>
              <Link href={`/${lang}/exemple`} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-outremer underline-offset-4 hover:underline">
                {t.hero.seeExample} <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </section>

        {/* ── Marquee of ideas ─────────────────────────────── */}
        <div className="overflow-hidden border-y border-outremer-deep bg-outremer py-4 text-white" aria-hidden="true">
          <div className="marquee flex w-max gap-8 whitespace-nowrap">
            {[...t.marquee, ...t.marquee].map((m, i) => (
              <span key={i} className="flex items-center gap-8 font-display text-2xl italic">
                {m}
                <span className="text-base not-italic text-tenon">✦</span>
              </span>
            ))}
          </div>
        </div>

        {/* ── Founders' offer ──────────────────────────────── */}
        <section className="mx-auto max-w-[1200px] px-5 pt-20 md:px-8">
          <div className="relative grid items-center gap-8 overflow-hidden rounded-[32px] bg-tenon p-8 text-ink md:grid-cols-[1fr_auto] md:p-12">
            <div className="relative z-10 max-w-2xl">
              <Kicker className="text-ink">{t.offer.kicker}</Kicker>
              <h2 className="mt-4 font-display text-4xl leading-[1] tracking-[-0.01em] md:text-6xl">{t.offer.title}</h2>
              <p className="mt-4 max-w-xl text-lg leading-relaxed text-ink-soft">{t.offer.text}</p>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <a href="#waitlist" className="rounded-full bg-ink px-6 py-3 font-semibold text-paper transition hover:bg-outremer">
                  {t.offer.cta} <span aria-hidden="true">→</span>
                </a>
                <span className="text-sm text-ink-soft">{t.offer.fine}</span>
              </div>
            </div>
            <p aria-hidden="true" className="font-display text-[130px] italic leading-[0.8] text-ink/90 md:text-[240px]">
              0€
            </p>
          </div>
        </section>

        {/* ── A real model, not a picture ──────────────────── */}
        <section className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 py-24 md:px-8 lg:grid-cols-2">
          <div>
            <Kicker>{t.value.kicker}</Kicker>
            <h2 className="mt-4 font-display text-5xl leading-[0.98] tracking-[-0.015em] md:text-[64px]">
              {t.value.title1}
              <br />
              <em className="text-outremer">{t.value.title2}</em>
            </h2>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">{t.value.text}</p>
            <ul className="mt-8 grid max-w-lg gap-3 sm:grid-cols-2">
              {t.value.checks.map((c) => (
                <li key={c} className="flex items-center gap-2.5 font-medium">
                  <Check />
                  {c}
                </li>
              ))}
            </ul>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#idea" className="rounded-full bg-outremer px-6 py-3 font-semibold text-white transition hover:bg-outremer-deep">
                {t.value.cta} <span aria-hidden="true">→</span>
              </a>
              <Link href={`/${lang}/exemple`} className="rounded-full px-6 py-3 font-semibold text-ink ring-1 ring-ink/20 transition hover:ring-ink">
                {t.value.secondary}
              </Link>
            </div>
          </div>

          {/* Spec card ("fiche") */}
          <article className="relative rounded-[32px] bg-paper-raised p-3 shadow-[0_1px_0_rgb(15_20_48/0.06),0_40px_80px_-40px_rgb(15_20_48/0.45)] ring-1 ring-line">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="label text-outremer">{t.value.card.kicker}</span>
              <span className="label text-muted">{t.value.card.ref}</span>
            </div>
            <div className="plate relative rounded-[22px] bg-outremer-tint/60 px-10 pb-6 pt-8">
              <BrickModel model="cottage" animate={false} label={t.value.card.title} className="mx-auto w-full max-w-sm" />
            </div>
            <div className="px-4 pb-3 pt-5">
              <h3 className="font-display text-4xl leading-none">{t.value.card.title}</h3>
              <p className="mt-2 font-display text-lg italic text-muted">
                {q[0]}{t.value.card.prompt}{q[1]}
              </p>
              <dl className="mt-5 grid grid-cols-3 divide-x divide-line border-t border-line pt-4">
                <div className="pr-3">
                  <dt className="label text-muted">{t.value.card.parts}</dt>
                  <dd className="mt-1 font-mono text-xl">{cottage.parts}</dd>
                </div>
                <div className="px-3">
                  <dt className="label text-muted">{t.value.card.size}</dt>
                  <dd className="mt-1 font-mono text-xl">{cottage.width}×{cottage.depth} cm</dd>
                </div>
                <div className="pl-3">
                  <dt className="label text-muted">{t.value.card.colors}</dt>
                  <dd className="mt-2"><Swatches colors={cottage.colors} /></dd>
                </div>
              </dl>
            </div>
          </article>
        </section>

        {/* ── Gift ideas ───────────────────────────────────── */}
        <section id="ideas" className="scroll-mt-20 border-t border-line bg-paper-sunk/60 py-24">
          <div className="mx-auto max-w-[1200px] px-5 md:px-8">
            <Kicker>{t.ideas.kicker}</Kicker>
            <h2 className="mt-4 max-w-2xl font-display text-5xl leading-[0.98] tracking-[-0.015em] md:text-[64px]">{t.ideas.title}</h2>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {t.ideas.items.map((item) => (
                <article key={item.for} className="group flex flex-col rounded-[32px] bg-paper-raised p-3 ring-1 ring-line transition hover:-translate-y-1 hover:shadow-[0_32px_64px_-32px_rgb(15_20_48/0.4)]">
                  <div className="plate relative aspect-[4/3] rounded-[22px] bg-paper-sunk">
                    <BrickModel model={item.model as ModelName} animate={false} label={item.title1} className="absolute inset-6 h-[calc(100%-48px)] w-[calc(100%-48px)]" />
                  </div>
                  <div className="flex flex-1 flex-col px-4 pb-4 pt-5">
                    <p className="label text-outremer">{item.for}</p>
                    <h3 className="mt-3 font-display text-[34px] leading-[1]">
                      {item.title1} <em className="text-outremer">{item.title2}</em>
                    </h3>
                    <p className="mt-3 leading-relaxed text-muted">{item.text}</p>
                    <p className="mt-5 rounded-[14px] bg-paper px-4 py-3 font-display text-lg italic text-ink ring-1 ring-line">
                      {q[0]}{item.prompt}{q[1]}
                    </p>
                    <PrefillButton
                      idea={item.prompt}
                      className="mt-4 inline-flex items-center gap-2 self-start rounded-full text-sm font-semibold text-outremer underline-offset-4 hover:underline"
                    >
                      {t.ideas.cta} <span aria-hidden="true">→</span>
                    </PrefillButton>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ── How it works ─────────────────────────────────── */}
        <section id="how" className="scroll-mt-20 py-24">
          <div className="mx-auto max-w-[1200px] px-5 md:px-8">
            <Kicker>{t.how.kicker}</Kicker>
            <h2 className="mt-4 max-w-3xl font-display text-5xl leading-[0.98] tracking-[-0.015em] md:text-[64px]">{t.how.title}</h2>
            <ol className="mt-14 grid gap-10 md:grid-cols-4 md:gap-6">
              {t.how.steps.map((s, i) => (
                <li key={s.title} className="relative">
                  <div className="cote text-outremer/40" />
                  <p className="mt-5 font-display text-[64px] italic leading-none text-outremer" aria-hidden="true">
                    {i + 1}.
                  </p>
                  <h3 className="mt-3 text-xl font-semibold">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── From plan to model ───────────────────────────── */}
        <section className="bg-ink py-24 text-paper">
          <div className="mx-auto max-w-[1200px] px-5 md:px-8">
            <Kicker className="text-tenon">{t.plan.kicker}</Kicker>
            <h2 className="mt-4 max-w-3xl font-display text-5xl leading-[0.98] tracking-[-0.015em] md:text-[64px]">{t.plan.title}</h2>
            <div className="mt-12 grid items-stretch gap-6 md:grid-cols-[1fr_auto_1fr]">
              <figure className="flex flex-col rounded-[32px] bg-paper p-3 text-ink">
                <div className="plate relative aspect-[4/3] rounded-[22px] bg-outremer-tint/50">
                  <BlueprintModel model="boat" label={t.plan.left.label} className="absolute inset-8 h-[calc(100%-64px)] w-[calc(100%-64px)]" />
                </div>
                <figcaption className="px-4 pb-3 pt-5">
                  <p className="label text-outremer">{t.plan.left.label}</p>
                  <p className="mt-2 leading-relaxed text-muted">{t.plan.left.text}</p>
                </figcaption>
              </figure>
              <div className="flex items-center justify-center text-tenon" aria-hidden="true">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tenon rotate-90 text-2xl text-ink md:rotate-0">→</span>
              </div>
              <figure className="flex flex-col rounded-[32px] bg-paper p-3 text-ink">
                <div className="plate relative aspect-[4/3] rounded-[22px] bg-paper-sunk">
                  <BrickModel model="boat" animate={false} label={t.plan.right.label} className="absolute inset-6 h-[calc(100%-48px)] w-[calc(100%-48px)]" />
                </div>
                <figcaption className="px-4 pb-3 pt-5">
                  <p className="label flex justify-between text-outremer">
                    <span>{t.plan.right.label}</span>
                    <span className="text-muted">{boat.parts} {t.hero.parts}</span>
                  </p>
                  <p className="mt-2 leading-relaxed text-muted">{t.plan.right.text}</p>
                </figcaption>
              </figure>
            </div>
            <p className="mt-6 text-sm text-paper/60">{t.plan.caption}</p>
          </div>
        </section>

        {/* ── Pricing ──────────────────────────────────────── */}
        <section id="pricing" className="scroll-mt-20 py-24">
          <div className="mx-auto max-w-[1200px] px-5 md:px-8">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <Kicker>{t.pricing.kicker}</Kicker>
                <h2 className="mt-4 max-w-2xl font-display text-5xl leading-[0.98] tracking-[-0.015em] md:text-[64px]">{t.pricing.title}</h2>
              </div>
              <p className="max-w-xs text-muted">{t.pricing.subtitle}</p>
            </div>
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {t.pricing.plans.map((p, i) => {
                const featured = i === 0;
                return (
                  <div
                    key={p.name}
                    className={`flex flex-col rounded-[32px] p-7 ${
                      featured ? "plate-light bg-outremer text-white" : "bg-paper-raised ring-1 ring-line"
                    }`}
                  >
                    <p className={`label ${featured ? "text-tenon" : "text-outremer"}`}>{p.name}</p>
                    <p className="mt-6 font-display text-6xl leading-none">{p.price}</p>
                    <p className={`label mt-2 ${featured ? "text-white/70" : "text-muted"}`}>{p.unit}</p>
                    <p className={`mt-6 leading-relaxed ${featured ? "text-white/85" : "text-muted"}`}>{p.text}</p>
                    <ul className={`mt-6 flex flex-col gap-2.5 border-t pt-6 text-[15px] ${featured ? "border-white/20" : "border-line"}`}>
                      {p.features.map((f) => (
                        <li key={f} className="flex items-center gap-2.5">
                          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${featured ? "bg-tenon" : "bg-outremer"}`} />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
            <Link href={`/${lang}/guide-prix`} className="mt-8 inline-flex items-center gap-2 font-semibold text-outremer underline-offset-4 hover:underline">
              {t.pricing.guide} <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>

        {/* ── FAQ ──────────────────────────────────────────── */}
        <section id="faq" className="scroll-mt-20 border-t border-line py-24">
          <div className="mx-auto grid max-w-[1200px] gap-10 px-5 md:px-8 lg:grid-cols-[1fr_1.6fr]">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <Kicker>{t.faq.kicker}</Kicker>
              <h2 className="mt-4 font-display text-5xl leading-[0.98] tracking-[-0.015em] md:text-[64px]">{t.faq.title}</h2>
            </div>
            <div className="divide-y divide-line border-y border-line">
              {t.faq.items.map((f) => (
                <details key={f.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-medium [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-outremer ring-1 ring-line transition group-open:rotate-45 group-open:bg-outremer group-open:text-white group-open:ring-outremer">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 max-w-2xl leading-relaxed text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── Final call + waitlist ────────────────────────── */}
        <section id="waitlist" className="scroll-mt-20 px-5 pb-24 md:px-8">
          <div className="plate-light relative mx-auto grid max-w-[1200px] items-center gap-10 overflow-hidden rounded-[32px] bg-outremer p-8 text-white md:grid-cols-[1.1fr_1fr] md:p-14">
            <div>
              <Kicker className="text-tenon">{t.final.kicker}</Kicker>
              <h2 className="mt-4 font-display text-5xl leading-[0.95] tracking-[-0.015em] md:text-[72px]">{t.final.title}</h2>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-white/85">{t.final.subtitle}</p>
            </div>
            <div className="rounded-[22px] bg-paper p-5 text-ink md:p-6">
              <WaitlistForm labels={t.waitlist} lang={lang} />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter t={t} lang={lang} />
    </>
  );
}
