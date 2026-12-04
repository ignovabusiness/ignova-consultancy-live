import type { MetadataRoute } from "next";
import { categories, categoryHref } from "~/lib/categories";
import { articleHref, articles, INSIGHTS_PATH, lastChanged } from "~/lib/insights";
import { SITE_URL, STATIC_PAGES } from "~/lib/site";

// Written once at build time (static export): every page of the site, the static ones from lib/site.ts.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const list = articles();
  const newest = list[0] ? lastChanged(list[0]) : undefined;
  return [
    ...STATIC_PAGES.map((p) => ({ url: `${SITE_URL}${p.path}`, priority: p.priority })),
    { url: `${SITE_URL}${INSIGHTS_PATH}`, priority: 0.8, ...(newest ? { lastModified: newest } : {}) },
    ...categories().map((c) => {
      const latest = list.find((a) => a.category.slug === c.slug);
      return { url: `${SITE_URL}${categoryHref(c)}`, priority: 0.6, ...(latest ? { lastModified: lastChanged(latest) } : {}) };
    }),
    ...list.map((a) => ({ url: `${SITE_URL}${articleHref(a)}`, priority: 0.7, lastModified: lastChanged(a) })),
  ];
}
