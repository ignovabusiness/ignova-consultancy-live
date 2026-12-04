import { describe, expect, it } from "vitest";
import { parseArticle } from "./insights";
import { articleImage, articleLd, blogLd, categoryLd, entryFor } from "./insights-pages";
import { article, CATEGORIES, KNOWN } from "./insights.test-helpers";
import { SITE_URL } from "./site";

describe("the Insights structured data and previews", () => {
  const placeholderAuthor = parseArticle("a.md", article({ updated: "2026-11-09", tags: ["leavers", "returns"] }), KNOWN);
  const namedAuthor = parseArticle("b.md", article({ author: "writer", image: "/insights/b.png", image_alt: "A desk" }), KNOWN);

  it("describe an article as a BlogPosting, with its breadcrumb", () => {
    const ld = articleLd(placeholderAuthor);
    const [post, crumbs] = ld["@graph"] as unknown as [Record<string, unknown>, { itemListElement: { name: string; item: string }[] }];
    expect(post).toMatchObject({
      "@type": "BlogPosting",
      headline: "Test article",
      description: "A test summary.",
      datePublished: "2026-11-01",
      dateModified: "2026-11-09",
      image: `${SITE_URL}/insights/og/a.png`,
      mainEntityOfPage: `${SITE_URL}/insights/a/`,
      articleSection: "ITSM Consultancy",
      keywords: "leavers, returns",
      publisher: { "@id": `${SITE_URL}/#organization` },
    });
    expect(crumbs.itemListElement.map((i) => i.name)).toEqual(["Ignova Insights", "ITSM Consultancy", "Test article"]);
  });

  it("credit Ignova, never a placeholder name, until the author's real name is in", () => {
    expect((articleLd(placeholderAuthor)["@graph"][0] as { author: unknown }).author).toEqual({ "@id": `${SITE_URL}/#organization` });
    expect((articleLd(namedAuthor)["@graph"][0] as { author: unknown }).author).toEqual({ "@type": "Person", name: "Test Writer", jobTitle: "Consultant" });
  });

  it("use an article's own picture as its preview, or else its generated one; a card has a picture only of its own", () => {
    expect(articleImage(namedAuthor)).toEqual({ url: "/insights/b.png", alt: "A desk", width: 1200, height: 627 });
    expect(articleImage(placeholderAuthor)).toEqual({ url: "/insights/og/a.png", alt: "Test article", width: 1200, height: 627 });
    expect(entryFor(placeholderAuthor)).toMatchObject({ image: "", dateText: "1 November 2026" });
    expect(entryFor(namedAuthor)).toMatchObject({ image: "/insights/b.png", imageAlt: "A desk" });
  });

  it("list the posts on the blog and on a category page", () => {
    expect(blogLd([namedAuthor]).blogPost).toEqual([{ "@type": "BlogPosting", headline: "Test article", url: `${SITE_URL}/insights/b/`, datePublished: "2026-11-01" }]);
    expect(blogLd([]).blogPost).toEqual([]);
    const page = categoryLd(CATEGORIES[0]!, [namedAuthor])["@graph"][0] as { url: string; hasPart: unknown[] };
    expect(page.url).toBe(`${SITE_URL}/insights/category/itsm-consultancy/`);
    expect(page.hasPart).toHaveLength(1);
  });
});
