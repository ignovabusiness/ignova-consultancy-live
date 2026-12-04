import type { Category } from "./categories";
import { articleHref, type Article, INSIGHTS_PATH, lastChanged, longDate, ogImagePath, OG_SIZE } from "./insights";
import { searchEntry, type SearchEntry } from "./search";
import { SITE_URL } from "./site";

/**
 * What the Insights pages, the feed, the sitemap and the search share, built from the articles at build time:
 * the cards, the structured data (schema.org) and the preview pictures. No invented facts: only what the files say.
 */
export const INSIGHTS_TITLE = "Ignova Insights";
export const INSIGHTS_DESCRIPTION =
  "Articles on IT service management processes, platforms, automation and leadership, with a particular interest in joiners, movers, leavers and equipment returns.";

/** A card's picture: the article's own, or the plain Ignova picture (the generated preview repeats the title). */
export const entryFor = (a: Article): SearchEntry => searchEntry(a, longDate(a.date));

/** The preview picture of an article: its own featured picture, or the generated one. */
export const articleImage = (a: Article) => (a.image ? { url: a.image, alt: a.imageAlt, ...OG_SIZE } : { url: ogImagePath(a.slug), alt: a.title, ...OG_SIZE });

const abs = (p: string) => `${SITE_URL}${p}`;
const ORG = { "@id": `${SITE_URL}/#organization` };

/** An author as schema.org sees them; while the name is a placeholder, the article is credited to Ignova itself. */
const authorLd = (a: Article) => (/^\[.*\]$/.test(a.author.name) ? ORG : { "@type": "Person", name: a.author.name, ...(a.author.role ? { jobTitle: a.author.role } : {}) });

export const breadcrumbLd = (trail: { name: string; path: string }[]) => ({
  "@type": "BreadcrumbList",
  itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: abs(t.path) })),
});

export const articleLd = (a: Article) => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BlogPosting",
      "@id": `${abs(articleHref(a))}#article`,
      headline: a.title,
      description: a.summary,
      datePublished: a.date,
      dateModified: lastChanged(a),
      image: abs(articleImage(a).url),
      author: authorLd(a),
      publisher: ORG,
      mainEntityOfPage: abs(articleHref(a)),
      articleSection: a.category.name,
      ...(a.tags.length ? { keywords: a.tags.join(", ") } : {}),
      isPartOf: { "@id": `${abs(INSIGHTS_PATH)}#blog` },
      inLanguage: "en-GB",
    },
    breadcrumbLd([
      { name: INSIGHTS_TITLE, path: INSIGHTS_PATH },
      { name: a.category.name, path: `/insights/category/${a.category.slug}/` },
      { name: a.title, path: articleHref(a) },
    ]),
  ],
});

export const blogLd = (list: Article[]) => ({
  "@context": "https://schema.org",
  "@type": "Blog",
  "@id": `${abs(INSIGHTS_PATH)}#blog`,
  name: INSIGHTS_TITLE,
  description: INSIGHTS_DESCRIPTION,
  url: abs(INSIGHTS_PATH),
  publisher: ORG,
  inLanguage: "en-GB",
  blogPost: list.map((a) => ({ "@type": "BlogPosting", headline: a.title, url: abs(articleHref(a)), datePublished: a.date })),
});

export const categoryLd = (c: Category, list: Article[]) => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      name: `${c.name}: ${INSIGHTS_TITLE}`,
      description: c.description || undefined,
      url: abs(`/insights/category/${c.slug}/`),
      isPartOf: { "@id": `${abs(INSIGHTS_PATH)}#blog` },
      hasPart: list.map((a) => ({ "@type": "BlogPosting", headline: a.title, url: abs(articleHref(a)) })),
    },
    breadcrumbLd([
      { name: INSIGHTS_TITLE, path: INSIGHTS_PATH },
      { name: c.name, path: `/insights/category/${c.slug}/` },
    ]),
  ],
});
