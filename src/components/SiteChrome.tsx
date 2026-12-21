import Link from "next/link";
import type { Dictionary, Locale } from "@/app/[lang]/dictionaries";
import Logo from "./Logo";

export function SiteHeader({ t, lang, home = true }: { t: Dictionary; lang: Locale; home?: boolean }) {
  const other = lang === "fr" ? "en" : "fr";
  const h = (hash: string) => (home ? hash : `/${lang}${hash}`);
  return (
    <header className="sticky top-0 z-30 border-b border-ink/[0.07] bg-paper/80 backdrop-blur-md">
      <nav className="mx-auto flex max-w-[1200px] items-center justify-between px-5 py-3.5 md:px-8">
        <Link href={`/${lang}`} aria-label="La Brique">
          <Logo />
        </Link>
        <div className="hidden items-center gap-8 text-[15px] text-muted lg:flex">
          <a href={h("#ideas")} className="hover:text-ink">{t.nav.ideas}</a>
          <a href={h("#how")} className="hover:text-ink">{t.nav.how}</a>
          <a href={h("#pricing")} className="hover:text-ink">{t.nav.pricing}</a>
          <Link href={`/${lang}/exemple`} className="hover:text-ink">{t.nav.example}</Link>
          <a href={h("#faq")} className="hover:text-ink">{t.nav.faq}</a>
        </div>
        <div className="flex items-center gap-3">
          <Link href={`/${other}`} hrefLang={other} className="label rounded-full px-2.5 py-1.5 text-muted ring-1 ring-line hover:text-ink hover:ring-ink/30">
            {other}
          </Link>
          <a href={h("#waitlist")} className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-outremer">
            {t.nav.cta}
          </a>
        </div>
      </nav>
    </header>
  );
}

export function SiteFooter({ t, lang, home = true }: { t: Dictionary; lang: Locale; home?: boolean }) {
  const other = lang === "fr" ? "en" : "fr";
  const h = (hash: string) => (home ? hash : `/${lang}${hash}`);
  const L = t.footer.links;
  const col = "flex flex-col gap-2.5 text-[15px]";
  const a = "text-paper/75 hover:text-paper";
  return (
    <footer className="plate-light bg-ink text-paper">
      <div className="mx-auto max-w-[1200px] px-5 pb-10 pt-16 md:px-8">
        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo suffix suffixClass="text-tenon" className="text-paper" />
            <p className="mt-6 font-display text-5xl italic leading-none">{t.footer.tagline}</p>
            <p className="mt-3 max-w-xs text-paper/70">{t.footer.pitch}</p>
          </div>
          <div>
            <p className="label text-paper/50">{t.footer.product}</p>
            <div className={`mt-4 ${col}`}>
              <a className={a} href={h("#how")}>{L.how}</a>
              <a className={a} href={h("#ideas")}>{L.ideas}</a>
              <a className={a} href={h("#pricing")}>{L.pricing}</a>
              <Link className={a} href={`/${lang}/exemple`}>{L.example}</Link>
            </div>
          </div>
          <div>
            <p className="label text-paper/50">{t.footer.guides}</p>
            <div className={`mt-4 ${col}`}>
              <Link className={a} href={`/${lang}/guide-prix`}>{L.priceGuide}</Link>
              <a className={a} href={h("#faq")}>{L.faq}</a>
            </div>
          </div>
          <div>
            <p className="label text-paper/50">{t.footer.company}</p>
            <div className={`mt-4 ${col}`}>
              <a className={a} href={h("#waitlist")}>{L.waitlist}</a>
              <a className={a} href="mailto:bonjour@labrique.ai">{L.contact}</a>
              <Link className={a} href={`/${other}`} hrefLang={other}>{t.footer.switch}</Link>
            </div>
          </div>
        </div>
        <div className="mt-14 flex flex-col gap-3 border-t border-paper/15 pt-6 text-sm text-paper/55 md:flex-row md:justify-between">
          <p>{t.footer.soon}</p>
          <p className="max-w-xl md:text-right">{t.footer.legal}</p>
        </div>
      </div>
    </footer>
  );
}
