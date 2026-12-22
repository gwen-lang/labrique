import Link from "next/link";
import Logo from "@/components/Logo";

export default function NotFound() {
  return (
    <main className="plate flex min-h-screen flex-col items-center justify-center px-5 text-center">
      <Link href="/" aria-label="Brique Brique">
        <Logo />
      </Link>
      <p className="label mt-12 text-outremer">Erreur 404 · Error 404</p>
      <h1 className="mt-4 font-display text-6xl leading-none md:text-7xl">
        Il manque une <em className="text-outremer">pièce.</em>
      </h1>
      <p className="mt-4 max-w-md text-lg text-muted">
        Cette page n&apos;existe pas, ou plus. <span lang="en">This page doesn&apos;t exist.</span>
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/fr" className="rounded-full bg-outremer px-6 py-3 font-semibold text-white hover:bg-outremer-deep">
          Retour à l&apos;accueil
        </Link>
        <Link href="/en" lang="en" className="rounded-full px-6 py-3 font-semibold ring-1 ring-ink/20 hover:ring-ink">
          Back to home
        </Link>
      </div>
    </main>
  );
}
