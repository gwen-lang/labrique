import type { MetadataRoute } from "next";

const base = "https://la-brique.netlify.app";
const paths = ["", "/exemple", "/guide-prix"];

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.flatMap((p) =>
    (["fr", "en"] as const).map((lang) => ({
      url: `${base}/${lang}${p}`,
      changeFrequency: "weekly" as const,
      priority: p === "" ? 1 : 0.7,
      alternates: { languages: { fr: `${base}/fr${p}`, en: `${base}/en${p}` } },
    })),
  );
}
