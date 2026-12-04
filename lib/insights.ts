import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { authors as readAuthors, type Author } from "./authors";
import { categories as readCategories, type Category } from "./categories";
import { splitFrontmatter } from "./frontmatter";
import { markdownToHtml, plainWords } from "./markdown";

/**
 * Ignova Insights (DEC-390): the articles, from content/insights/<slug>.md, written in the blog editor (Decap CMS).
 * Everything is read at build time; nothing here runs in a visitor's browser.
 *
 * The article schema (the Decap config in public/admin/ matches it):
 *   title      required, at most 120 characters
 *   summary    required, at most 300 characters: the standfirst, the card text and the meta description
 *   date       required, YYYY-MM-DD: the publication date
 *   updated    optional, YYYY-MM-DD
 *   category   required: a category's slug (content/categories/<slug>.md)
 *   author     required: an author's slug (content/authors/<slug>.md)
 *   image      optional: a picture under /insights/, 1200×627 (also the LinkedIn preview)
 *   image_alt  required when there is an image
 *   featured   optional, default false: the newest featured article leads the list
 *   draft      optional, default false: a draft is left out of every page, the feed, the sitemap and the search
 *   tags       optional list: used by the search only (tags have no pages)
 * The file name is the slug and the address: /insights/<slug>/. The body is Markdown.
 */
export type Article = {
  slug: string;
  title: string;
  summary: string;
  date: string;
  updated: string;
  category: Category;
  author: Author;
  image: string;
  imageAlt: string;
  featured: boolean;
  draft: boolean;
  tags: string[];
  html: string;
  minutes: number;
};

export const TITLE_MAX = 120;
export const SUMMARY_MAX = 300;
/** Words a minute, for the reading time. */
const WORDS_PER_MINUTE = 200;

const DIR = path.join(process.cwd(), "content", "insights");
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
/** YAML may read an unquoted date as a Date; the editor writes YYYY-MM-DD. Either way, the day as YYYY-MM-DD. */
function isoDate(v: unknown): string {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v.toISOString().slice(0, 10);
  const s = text(v);
  if (!ISO_DATE.test(s) || Number.isNaN(new Date(`${s}T00:00:00Z`).getTime())) return "";
  return new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s ? s : "";
}

export const readingMinutes = (markdown: string) => Math.max(1, Math.ceil(plainWords(markdown).length / WORDS_PER_MINUTE));

/** One article from its file, checked. A mistake stops the build with the file's name, never a half-built page. */
export function parseArticle(file: string, source: string, known: { categories: Category[]; authors: Author[] }): Article {
  const slug = file.replace(/\.md$/, "");
  const fail = (problem: string) => new Error(`The article ${file} ${problem}.`);
  if (!SLUG.test(slug)) throw fail("has a file name that is not a web address (use lower-case letters, numbers and hyphens)");
  const { data, body } = splitFrontmatter(source);
  const title = text(data.title);
  const summary = text(data.summary);
  if (!title) throw fail("has no title");
  if (title.length > TITLE_MAX) throw fail(`has a title longer than ${TITLE_MAX} characters`);
  if (!summary) throw fail("has no summary");
  if (summary.length > SUMMARY_MAX) throw fail(`has a summary longer than ${SUMMARY_MAX} characters`);
  const date = isoDate(data.date);
  if (!date) throw fail("has no publication date (YYYY-MM-DD)");
  const updated = data.updated === undefined || data.updated === null || data.updated === "" ? "" : isoDate(data.updated);
  if (updated === "" && data.updated) throw fail("has an updated date that is not YYYY-MM-DD");
  const category = known.categories.find((c) => c.slug === text(data.category));
  if (!category) throw fail(`has a category that does not exist ("${text(data.category)}")`);
  const author = known.authors.find((a) => a.slug === text(data.author));
  if (!author) throw fail(`has an author that does not exist ("${text(data.author)}")`);
  const image = text(data.image);
  const imageAlt = text(data.image_alt);
  if (image && !/^\/insights\/[^?#]+$/.test(image)) throw fail("has a picture outside /insights/");
  if (image && !imageAlt) throw fail("has a picture with no description (image_alt)");
  const tags = Array.isArray(data.tags) ? data.tags.map(text).filter(Boolean) : [];
  return {
    slug,
    title,
    summary,
    date,
    updated,
    category,
    author,
    image,
    imageAlt: image ? imageAlt : "",
    featured: data.featured === true,
    draft: data.draft === true,
    tags,
    html: markdownToHtml(body),
    minutes: readingMinutes(body),
  };
}

/** Newest first; on the same day, by title. */
const newestFirst = (a: Article, b: Article) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title);

/** Every published article (drafts left out), newest first. */
export function articles(dir = DIR, known = { categories: readCategories(), authors: readAuthors() }): Article[] {
  let files: string[];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith(".md"));
  } catch {
    return [];
  }
  return files
    .map((f) => parseArticle(f, readFileSync(path.join(dir, f), "utf8"), known))
    .filter((a) => !a.draft)
    .sort(newestFirst);
}

export const articleBySlug = (slug: string, list = articles()) => list.find((a) => a.slug === slug);
export const inCategory = (list: Article[], category: Pick<Category, "slug">) => list.filter((a) => a.category.slug === category.slug);

/** The article that leads the list: the newest featured one, if any. */
export const featuredArticle = (list: Article[]) => list.find((a) => a.featured);

/** Up to three others: the same category first, then the newest of the rest. */
export function relatedArticles(article: Article, list: Article[], count = 3): Article[] {
  const others = list.filter((a) => a.slug !== article.slug);
  const same = others.filter((a) => a.category.slug === article.category.slug);
  return [...same, ...others.filter((a) => a.category.slug !== article.category.slug)].slice(0, count);
}

/** The latest date an article (or the list) changed, for the sitemap and the feed. */
export const lastChanged = (a: Pick<Article, "date" | "updated">) => (a.updated && a.updated > a.date ? a.updated : a.date);

/** The addresses. */
export const INSIGHTS_PATH = "/insights/";
export const articleHref = (a: Pick<Article, "slug">) => `/insights/${a.slug}/`;
export const FEED_PATH = "/insights/rss.xml";
export const SEARCH_INDEX_PATH = "/insights/search-index.json";
/** The generated preview pictures (Open Graph), one per page that has none of its own. */
export const ogImagePath = (key: string) => `/insights/og/${key}.png`;
export const OG_SIZE = { width: 1200, height: 627 } as const;

/**
 * A category's name inside a sentence (DEC-403: formal names in title case, sentence case in prose): "Employee Lifecycle
 * Management" becomes "employee lifecycle management", but the capitals of "ITSM" and "IT" stay.
 */
export const inSentence = (name: string) => name.replace(/\b[A-Z][a-z]+/g, (w) => w.toLowerCase());

/** With no articles yet the export still needs one article address: a stand-in that is never linked and says "not found". */
export const NO_ARTICLES = "no-articles-yet";

/** The day as people read it: "2 December 2026". */
export const longDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/**
 * The closing band under an article: the general question, or the category's own where the mock-ups give one
 * (round 5). Marketing copy, so DEC-386 allows contractions; these use none. "Over Teams": the Product Manager's tier 1
 * alignment with Home (DEC-402 batch 3).
 */
const CLOSE_DEFAULT = { title: "Rather talk it through?", text: "A free, 30-minute consultation over Teams about the process you have in mind." };
const CLOSE_BY_CATEGORY: Record<string, { title: string; text: string }> = {
  "employee-lifecycle-management": {
    title: "Is this your leaver process?",
    text: "A free, 30-minute consultation over Teams about how it runs in your organisation today. No obligation, no hard sell.",
  },
};
export const closeFor = (category?: Pick<Category, "slug">) => (category && CLOSE_BY_CATEGORY[category.slug]) || CLOSE_DEFAULT;
