import Link from "next/link";
import { notFound } from "next/navigation";
import Creator from "@/components/Creator";
import Logo from "@/components/Logo";
import { getDictionary, hasLocale } from "../dictionaries";

export default async function CreatePage({ params }: PageProps<"/[lang]/create">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = await getDictionary(lang);

  return (
    <>
      <header className="border-b border-ink/5">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href={`/${lang}`} aria-label="La Brique"><Logo /></Link>
          <span className="rounded-full bg-ochre/25 px-3 py-1 text-xs font-semibold text-brique-dark">{t.create.prototype}</span>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-12">
        <h1 className="font-display text-4xl font-semibold tracking-tight md:text-5xl">{t.create.title}</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted">{t.create.subtitle}</p>
        <div className="mt-10">
          <Creator t={t.create} lang={lang} />
        </div>
      </main>
    </>
  );
}
