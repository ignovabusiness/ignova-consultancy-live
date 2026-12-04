import { describe, expect, it } from "vitest";
import { categories, categoryHref } from "~/lib/categories";
import { NO_ARTICLES } from "~/lib/insights";
import { SITE_URL, STATIC_PAGES } from "~/lib/site";
import robots from "../robots";
import sitemap from "../sitemap";
import { generateStaticParams as articleParams } from "./[slug]/page";
import { generateStaticParams as categoryParams } from "./category/[slug]/page";
import { generateStaticParams as previewParams } from "./og/[image]/route";
import { GET as feed } from "./rss.xml/route";
import { GET as searchIndex } from "./search-index.json/route";

// The Insights files written at build time, with the content as it ships: categories, and no articles yet.
describe("the Insights build output", () => {
  it("lists every page in the sitemap: the static pages, Insights and each category, and never the stand-in", () => {
    const urls = sitemap().map((u) => u.url);
    expect(urls).toEqual([
      ...STATIC_PAGES.map((p) => `${SITE_URL}${p.path}`),
      `${SITE_URL}/insights/`,
      ...categories().map((c) => `${SITE_URL}${categoryHref(c)}`),
    ]);
    expect(urls.join(" ")).not.toContain(NO_ARTICLES);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("turns every crawler away until launch", () => {
    expect(robots()).toEqual({ rules: [{ userAgent: "*", disallow: "/" }] });
  });

  it("builds one page per category, and only the never-listed stand-in while there are no articles", () => {
    expect(categoryParams()).toEqual(categories().map((c) => ({ slug: c.slug })));
    expect(articleParams()).toEqual([{ slug: NO_ARTICLES }]);
    expect(previewParams()).toEqual([{ image: "insights.png" }, ...categories().map((c) => ({ image: `category-${c.slug}.png` }))]);
  });

  it("writes an empty search index and an empty feed", async () => {
    expect(await searchIndex().json()).toEqual([]);
    const response = feed();
    expect(response.headers.get("content-type")).toBe("application/rss+xml; charset=utf-8");
    expect(await response.text()).not.toContain("<item>");
  });
});
