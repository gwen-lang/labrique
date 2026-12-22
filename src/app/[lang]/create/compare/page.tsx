import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Bricks3D from "@/components/Bricks3D";
import { jobStore, JOB_ID, type Job } from "@/lib/jobs";
import { getDictionary, hasLocale } from "../../dictionaries";

// Side-by-side view of finished generations: /fr/create/compare?jobs=id,id,...
// Unlisted, for comparing sizes or prompts.

export const metadata: Metadata = { title: "Comparaison · Brique Brique", robots: { index: false } };

export default async function ComparePage({ params, searchParams }: PageProps<"/[lang]/create/compare">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="mx-auto max-w-[1600px] px-5 py-10">
      <Suspense fallback={null}>
        <Jobs searchParams={searchParams} pieces={t.create.pieces} />
      </Suspense>
    </main>
  );
}

async function Jobs({ searchParams, pieces }: { searchParams: Promise<Record<string, string | string[] | undefined>>; pieces: string }) {
  const raw = (await searchParams).jobs;
  const ids = (typeof raw === "string" ? raw.split(",") : []).filter((id) => JOB_ID.test(id)).slice(0, 6);
  const jobs = await Promise.all(ids.map(async (id) => (await jobStore().get(id, { type: "json" })) as Job | null));
  const labels = (typeof (await searchParams).labels === "string" ? ((await searchParams).labels as string).split(",") : []);
  return (
    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
      {jobs.map((job, i) =>
        job?.status === "done" ? (
          <section key={ids[i]} className="flex flex-col rounded-[22px] bg-paper-raised p-5 ring-1 ring-line">
            <p className="label text-outremer">{labels[i] ?? ""}</p>
            <h2 className="mt-1 font-display text-2xl leading-tight">{job.result.title}</h2>
            <div className="flex flex-1 items-end">
              <Bricks3D bricks={job.result.bricks} colours={job.result.colours} label={job.result.title} className="my-4 h-[340px] w-full cursor-grab" />
            </div>
            <p className="font-mono text-sm">
              {job.result.partCount} {pieces} · {job.result.parts.length} réf. · {job.result.priceEur.toFixed(2).replace(".", ",")} €
            </p>
          </section>
        ) : null,
      )}
    </div>
  );
}
