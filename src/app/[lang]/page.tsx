import Link from "next/link";
import { notFound } from "next/navigation";
import BrickModel from "@/components/BrickModel";
import Logo from "@/components/Logo";
import PromptTicker from "@/components/PromptTicker";
import WaitlistForm from "@/components/WaitlistForm";
import { getDictionary, hasLocale } from "./dictionaries";

const ideaColors = ["bg-brique", "bg-sage", "bg-slate", "bg-ochre"];

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = await getDictionary(lang);
  const other = lang === "fr" ? "en" : "fr";
  const quotes: [string, string] = lang === "fr" ? ["« ", " »"] : ["“", "”"];

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-ink/5 bg-cream/85 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href={`/${lang}`} aria-label="La Brique">
            <Logo />
          </Link>
          <div className="hidden items-center gap-7 text-sm text-muted md:flex">
            <a href="#how" className="hover:text-ink">{t.nav.how}</a>
            <a href="#ideas" className="hover:text-ink">{t.nav.ideas}</a>
            <a href="#pricing" className="hover:text-ink">{t.nav.pricing}</a>
            <a href="#faq" className="hover:text-ink">{t.nav.faq}</a>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href={`/${other}`}
              className="text-sm font-medium uppercase text-muted hover:text-ink"
              hrefLang={other}
            >
              {other}
            </Link>
            <a
              href="#waitlist"
              className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-cream hover:bg-brique"
            >
              {t.nav.cta}
            </a>
          </div>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-20 pt-14 md:grid-cols-2 md:pt-20">
          <div>
            <span className="inline-block rounded-full bg-ochre/25 px-3 py-1 text-sm font-semibold text-brique-dark">
              {t.hero.badge}
            </span>
            <h1 className="mt-5 font-display text-5xl font-semibold leading-[1.05] tracking-tight md:text-7xl">
              {t.hero.title1}
              <br />
              <span className="text-brique">{t.hero.title2}</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
              {t.hero.subtitle}
            </p>
            <div className="mt-8 rounded-2xl border border-ink/10 bg-white/70 p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                {t.hero.promptLabel}
              </p>
              <p className="mt-1 min-h-7 font-display text-xl italic text-ink">
                <PromptTicker prompts={t.hero.prompts} quotes={quotes} />
              </p>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#waitlist"
                className="rounded-xl bg-brique px-6 py-3.5 font-semibold text-white shadow-sm hover:bg-brique-dark"
              >
                {t.hero.cta}
              </a>
              <span className="text-sm text-muted">{t.hero.note}</span>
            </div>
          </div>
          <div className="relative">
            <div className="absolute inset-6 -z-10 rounded-full bg-sand blur-2xl" />
            <BrickModel className="mx-auto w-full max-w-lg drop-shadow-xl" />
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-20 bg-white/60 py-20">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
              {t.how.title}
            </h2>
            <ol className="mt-10 grid gap-6 md:grid-cols-3">
              {t.how.steps.map((s, i) => (
                <li key={s.title} className="rounded-2xl bg-cream p-6">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brique font-display text-lg font-semibold text-white">
                    {i + 1}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Ideas */}
        <section id="ideas" className="scroll-mt-20 py-20">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
              {t.ideas.title}
            </h2>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {t.ideas.items.map((item, i) => (
                <div key={item.title} className="rounded-2xl border border-ink/10 bg-white/70 p-6">
                  <div className="flex gap-1.5" aria-hidden="true">
                    {[0, 1, 2].map((k) => (
                      <span key={k} className={`h-3 w-6 rounded-sm ${ideaColors[i]}`} style={{ opacity: 1 - k * 0.25 }} />
                    ))}
                  </div>
                  <h3 className="mt-5 text-lg font-semibold">{item.title}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-20 bg-ink py-20 text-cream">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
              {t.pricing.title}
            </h2>
            <p className="mt-2 text-cream/60">{t.pricing.subtitle}</p>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {t.pricing.plans.map((p, i) => (
                <div
                  key={p.name}
                  className={`rounded-2xl p-6 ${i === 0 ? "bg-brique" : "bg-white/5 ring-1 ring-white/10"}`}
                >
                  <h3 className="text-sm font-semibold uppercase tracking-wider opacity-80">{p.name}</h3>
                  <p className="mt-3 font-display text-3xl font-semibold">{p.price}</p>
                  <p className="mt-3 leading-relaxed opacity-80">{p.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 py-20">
          <div className="mx-auto max-w-3xl px-5">
            <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
              {t.faq.title}
            </h2>
            <div className="mt-8 divide-y divide-ink/10 border-y border-ink/10">
              {t.faq.items.map((f) => (
                <details key={f.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-lg font-medium">
                    {f.q}
                    <span className="ml-4 text-brique transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 leading-relaxed text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Waitlist */}
        <section id="waitlist" className="scroll-mt-20 px-5 pb-24">
          <div className="mx-auto grid max-w-5xl gap-10 rounded-3xl bg-sand p-8 md:grid-cols-2 md:p-14">
            <div>
              <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
                {t.waitlist.title}
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-muted">{t.waitlist.subtitle}</p>
            </div>
            <WaitlistForm labels={t.waitlist} lang={lang} />
          </div>
        </section>
      </main>

      <footer className="border-t border-ink/10 py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 text-sm text-muted md:flex-row md:items-center md:justify-between">
          <div>
            <Logo className="text-ink" />
            <p className="mt-2">{t.footer.tagline}</p>
          </div>
          <p className="max-w-md">{t.footer.legal}</p>
          <Link href={`/${other}`} hrefLang={other} className="font-medium hover:text-ink">
            {t.footer.switch}
          </Link>
        </div>
      </footer>
    </>
  );
}
