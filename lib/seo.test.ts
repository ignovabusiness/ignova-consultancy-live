import { afterEach, describe, expect, it, vi } from "vitest";
import { categories, categoryHref } from "./categories";
import { articleTitle, carries, categorySeo, DESCRIPTION_MAX, DESCRIPTION_MIN, NOT_FOUND_TITLE, notFoundMetadata, phraseWords, SEO, seoFor, seoMetadata, SUFFIX, TITLE_MAX } from "./seo";
import { STATIC_PAGES } from "./site";

const full = (t: string) => `${t}${SUFFIX}`;

describe("the search engine titles and descriptions (DEC-392 item 7)", () => {
  it.each(SEO.map((p) => [p.path, p] as const))("%s: a title of 60 characters or fewer with the phrase first, and a description of 150 to 160", (_, p) => {
    expect(full(p.title).length, full(p.title)).toBeLessThanOrEqual(TITLE_MAX);
    expect(full(p.title).endsWith(" | Ignova")).toBe(true);
    expect(phraseWords(p.title).slice(0, phraseWords(p.phrase).length), "the phrase comes first").toEqual(phraseWords(p.phrase));
    expect(p.description.length, p.description).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
    expect(p.description.length, p.description).toBeLessThanOrEqual(DESCRIPTION_MAX);
    const last = p.description.split(/(?<=[.?!])\s+/).at(-1)!;
    if (p.consultation) expect(last.toLowerCase(), "it ends with the free consultation").toContain("free consultation");
    else expect(p.description.toLowerCase(), "the legal and company pages describe themselves (D3)").not.toContain("book a free consultation");
    expect(`${p.title} ${p.description}`, "DEC-041").not.toMatch(/n't|'re|'ll|'ve|\bIT team's\b/);
  });

  it("are unique: no two pages share a title, a description or a phrase", () => {
    for (const key of ["title", "description", "phrase"] as const) {
      const values = SEO.map((p) => p[key].toLowerCase());
      expect(new Set(values).size, key).toBe(values.length);
    }
  });

  it("cover every page in the sitemap, and nothing that is not a page", () => {
    const pages = [...STATIC_PAGES.map((p) => p.path), "/insights/", ...categories().map(categoryHref)].sort();
    expect(SEO.map((p) => p.path).sort()).toEqual(pages);
  });

  it("check the phrase where the PM said: the first paragraph, Home's label, and never a category or legal text", () => {
    expect(seoFor("/").check).toBe("label");
    for (const p of SEO.filter((x) => x.path.startsWith("/insights/category/") || ["/privacy/", "/cookies/", "/terms/", "/accessibility/", "/security/"].includes(x.path))) expect(p.check, p.path).toBe("none");
    expect(SEO.filter((p) => p.check === "lede").map((p) => p.path)).toContain("/services/employee-lifecycle-management/");
  });

  it("become each page's title, description, address and Open Graph", () => {
    expect(seoMetadata("/book/")).toEqual({
      title: { absolute: "Free ITSM consultation: 30 minutes, remote | Ignova" },
      description: seoFor("/book/").description,
      alternates: { canonical: "/book/" },
      openGraph: { siteName: "Ignova", locale: "en_GB", type: "website", title: "Free ITSM consultation: 30 minutes, remote | Ignova", description: seoFor("/book/").description, url: "/book/" },
    });
    expect(() => seoFor("/nowhere/")).toThrow("has no search engine title");
  });
});

describe("the 404 page's title (WCAG 2.4.2)", () => {
  it("says what the page is, ends with the suffix and is no other page's title", () => {
    expect(NOT_FOUND_TITLE).toBe("Page not found | Ignova");
    expect(notFoundMetadata).toEqual({ title: { absolute: "Page not found | Ignova" } });
    expect(SEO.map((p) => full(p.title))).not.toContain(NOT_FOUND_TITLE);
  });
});

describe("pages the list cannot know in advance", () => {
  afterEach(() => vi.restoreAllMocks());

  it("a category added later in the editor still builds, with its name and description, and a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(categorySeo({ slug: "new-one", name: "Service catalogues", description: "Catalogues that people use." })).toMatchObject({
      title: { absolute: "Service catalogues articles | Ignova" },
      description: "Catalogues that people use.",
      alternates: { canonical: "/insights/category/new-one/" },
    });
    expect(warn).toHaveBeenCalledOnce();
    expect(categorySeo({ slug: "employee-lifecycle-management", name: "x", description: "" })).toEqual(seoMetadata("/insights/category/employee-lifecycle-management/"));
  });

  it("an article title over the limit is reported, never refused", () => {
    expect(articleTitle("Short")).toEqual({ full: "Short | Ignova", tooLong: false });
    expect(articleTitle("x".repeat(TITLE_MAX - SUFFIX.length + 1)).tooLong).toBe(true);
  });
});

describe("carrying the phrase (D1: every word, ignoring case and punctuation)", () => {
  it("counts the words, not their order or punctuation", () => {
    expect(carries("Our specialism: the joiners, movers and leavers process.", "joiners movers leavers process")).toBe(true);
    expect(carries("Ignova is an independent IT Service Management (ITSM) consultancy.", "independent ITSM consultancy")).toBe(true);
    expect(carries("ITSM-led automation: the routine run by your platform", "ITSM automation")).toBe(true);
    expect(carries("Independent advice on the processes", "ITSM consultancy UK")).toBe(false);
  });
});
