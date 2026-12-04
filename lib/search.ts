import type { Article } from "./insights";

/**
 * The Insights search (DEC-390): an index written at build time (/insights/search-index.json) and filtered in the
 * visitor's browser, with no search service. It covers what the page says it covers: titles, summaries, categories
 * and tags. This file has no Node imports, so the browser can use it.
 */
export type SearchEntry = {
  href: string;
  title: string;
  summary: string;
  category: string;
  categoryHref: string;
  date: string;
  dateText: string;
  minutes: number;
  image: string;
  imageAlt: string;
  tags: string[];
};

/** Lower case, accents and punctuation removed, so "Movers'" finds "movers". */
export const normalise = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** The words of a query, each to be found; at most 12, so a pasted paragraph cannot slow the page. */
export const queryWords = (query: string) => normalise(query).split(" ").filter(Boolean).slice(0, 12);

const haystack = (e: SearchEntry) => ` ${normalise([e.title, e.summary, e.category, ...e.tags].join(" "))} `;

/** The entries holding every word of the query (a word may be the start of a longer one), in the index's order. */
export function search(index: SearchEntry[], query: string): SearchEntry[] {
  const words = queryWords(query);
  if (!words.length) return index;
  return index.filter((e) => {
    const hay = haystack(e);
    return words.every((w) => hay.includes(` ${w}`));
  });
}

/** The index entry for an article. A card shows a picture only when the article has one of its own (no stand-in: DEC-402
 * batch 3, the UX Consultant); then image is its address, otherwise empty. */
export function searchEntry(a: Article, dateText: string): SearchEntry {
  return {
    href: `/insights/${a.slug}/`,
    title: a.title,
    summary: a.summary,
    category: a.category.name,
    categoryHref: `/insights/category/${a.category.slug}/`,
    date: a.date,
    dateText,
    minutes: a.minutes,
    image: a.image,
    imageAlt: a.image ? a.imageAlt : "",
    tags: a.tags,
  };
}
