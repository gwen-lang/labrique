import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { getDictionary, hasLocale } from "../dictionaries";

export async function generateMetadata({ params }: PageProps<"/[lang]/login">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = await getDictionary(lang);
  return { title: `${t.login.title} · Brique Brique`, robots: { index: false } };
}

export default async function LoginPage({ params }: PageProps<"/[lang]/login">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <>
      <SiteHeader t={t} lang={lang} home={false} path="/login" />
      <main className="plate">
        <div className="mx-auto max-w-md px-5 pb-24 pt-14">
          <h1 className="font-display text-[48px] leading-[0.98] tracking-[-0.02em]">{t.login.title}</h1>
          <p className="mb-8 mt-4 text-lg leading-relaxed text-muted">{t.login.intro}</p>
          <AuthForm t={t.login} lang={lang} />
        </div>
      </main>
      <SiteFooter t={t} lang={lang} home={false} path="/login" />
    </>
  );
}
