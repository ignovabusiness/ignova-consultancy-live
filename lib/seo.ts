import type { Metadata } from "next";

/**
 * The search engine titles and descriptions of every page (DEC-392 item 7, approved by the PM on 2 December 2026).
 * Each page targets one phrase UK buyers search for. The rules, checked by lib/seo.test.ts:
 *   title        the phrase first, then " | Ignova"; 60 characters or fewer in all
 *   description  150 to 160 characters, the benefit, ending with the free consultation (the legal and company pages
 *                describe themselves instead)
 *   both         unique across the site
 *   check        where the phrase must appear, every word of it, ignoring case and punctuation (e2e/seo.spec.ts):
 *                "lede" the first paragraph, "label" the label above the heading (Home, whose heading and
 *                paragraph are the Founder's own), or none (category pages and legal texts: their text is the
 *                Founder's content or the lawyer's)
 * Articles take their own titles from the blog editor; one over the limit gives a build warning, never a failure.
 */
export type PageSeo = { path: string; phrase: string; title: string; description: string; check: "lede" | "label" | "none"; consultation: boolean };

export const SUFFIX = " | Ignova";
export const TITLE_MAX = 60;
export const DESCRIPTION_MIN = 150;
export const DESCRIPTION_MAX = 160;

const page = (path: string, phrase: string, title: string, description: string, check: PageSeo["check"] = "lede", consultation = true): PageSeo => ({
  path,
  phrase,
  title,
  description,
  check,
  consultation,
});

export const SEO: PageSeo[] = [
  page(
    "/",
    "IT service management consultancy",
    "IT service management consultancy UK",
    "Independent IT service management consultancy for UK businesses: better processes, automation and leadership in the tools you use. Book a free consultation.",
    "label",
  ),
  page(
    "/services/",
    "ITSM consultancy",
    "ITSM consultancy: processes, automation, leadership",
    "ITSM consultancy services for process design, employee lifecycle, automation and leadership, with your team owning the change. Book a free consultation.",
  ),
  page(
    "/services/itsm-consultancy/",
    "practical ITSM consultancy",
    "Practical ITSM consultancy: processes, service desk",
    "ITSM consultancy for UK teams: IT service management health checks, process design to ITIL best practice and service desk improvement. Book a free consultation.",
  ),
  page(
    "/services/automation-and-productivity/",
    "reduce manual work",
    "Reduce manual work: automation and productivity",
    "Automation and productivity advice that starts from the process: simpler workflows, approvals on time and better use of your tools. Book a free consultation.",
  ),
  page(
    "/services/leadership-and-management/",
    "management coaching",
    "Management coaching, culture and business cases",
    "Management coaching, culture assessment and business cases, to help leaders build effective teams and make informed decisions. Book a free consultation.",
  ),
  page(
    "/services/employee-lifecycle-management/",
    "joiners movers leavers process",
    "Joiners, movers, leavers process and returns",
    "A joiners, movers and leavers process without the chasing: accounts ready on day one, access removed and equipment returned. Book a free consultation today.",
  ),
  page(
    "/about/",
    "independent ITSM consultancy",
    "Independent ITSM consultancy, run from the UK",
    "Ignova is an independent ITSM consultancy run from the UK, with a specialism in joiners, movers, leavers and equipment returns. Book a free consultation.",
  ),
  page(
    "/book/",
    "free ITSM consultation",
    "Free ITSM consultation: 30 minutes, remote",
    "A free ITSM consultation: 30 minutes, remote, about one IT service or process, how it runs today and where it breaks. No obligation. Book a free consultation.",
    // DEC-411 (design a01a772c, C3): Book's only line under the heading is the approved reassurance line, so the
    // phrase is carried by the title and description only.
    "none",
  ),
  page(
    "/contact/",
    "contact an ITSM consultant",
    "Contact an ITSM consultant",
    "Contact an ITSM consultant at Ignova about your IT services and processes: email hello@ignova.co.uk, or choose a time and book a free consultation online.",
  ),
  page(
    "/insights/",
    "IT service management blog",
    "IT service management blog: Ignova Insights",
    "An IT service management blog with practical advice on ITSM processes, automation, leadership, joiners and leavers. Prefer to talk? Book a free consultation.",
  ),
  page(
    "/insights/category/itsm-consultancy/",
    "ITSM best practice articles",
    "ITSM best practice articles: processes and tools",
    "ITSM best practice articles on service management processes, platforms and the service desk, written for IT teams. Prefer to talk? Book a free consultation.",
    "none",
  ),
  page(
    "/insights/category/automation-and-productivity/",
    "IT automation articles",
    "IT automation articles: workflows and tools",
    "IT automation articles on less manual work, simpler workflows and the tools you already have, written for IT teams. Prefer to talk? Book a free consultation.",
    "none",
  ),
  page(
    "/insights/category/leadership-and-management/",
    "leadership and management articles",
    "Leadership and management articles",
    "Leadership and management articles on management coaching, working culture and the business case for change. For your situation, book a free consultation.",
    "none",
  ),
  page(
    "/insights/category/employee-lifecycle-management/",
    "employee offboarding",
    "Employee offboarding and onboarding articles for IT",
    "Employee offboarding and onboarding articles for IT teams: joiners ready on day one, leavers closed out, equipment returned. Book a free consultation.",
    "none",
  ),
  page(
    "/company/",
    "Ignova company details",
    "Ignova company details",
    "Ignova company details: the registered company name, company number and registered office address of the business behind this website and its consultancy work.",
    "lede",
    false,
  ),
  page(
    "/privacy/",
    "privacy notice",
    "Privacy notice",
    "The Ignova privacy notice: what personal data this website and consultancy enquiries involve, why we use it, who else handles it, and your rights over it.",
    "none",
    false,
  ),
  page(
    "/cookies/",
    "cookie policy",
    "Cookie policy",
    "The Ignova cookie policy: this website sets no cookies for visitors, shows no consent banner and counts visits without cookies, so there is nothing to accept.",
    "none",
    false,
  ),
  page(
    "/terms/",
    "website terms of use",
    "Website terms of use",
    "The terms of use for the Ignova website: using its pages and articles, copyright in what it publishes, and why its articles are general information, not advice.",
    "none",
    false,
  ),
  page(
    "/accessibility/",
    "accessibility statement",
    "Accessibility statement",
    "The Ignova accessibility statement: what we do to make it usable by everyone, how we check it, the limits we know of, and how to tell us about a problem.",
    "none",
    false,
  ),
  page(
    "/security/",
    "security reporting policy",
    "Security reporting policy",
    "The Ignova security reporting policy: how to tell us about a security problem in this website, what to include, what we do next, and how we keep you informed.",
    "none",
    false,
  ),
];

/**
 * The 404 page's title (WCAG 2.4.2, the PM, DEC-402 batch 3): it says what the page is, so it follows no search phrase
 * and has no description of its own; it is not in the sitemap, and Next marks it noindex.
 */
export const NOT_FOUND_TITLE = `Page not found${SUFFIX}`;
export const notFoundMetadata: Metadata = { title: { absolute: NOT_FOUND_TITLE } };

/** A page's entry; a page missing from the list stops the build, so no page ships without its title. */
export function seoFor(path: string): PageSeo {
  const entry = SEO.find((p) => p.path === path);
  if (!entry) throw new Error(`The page ${path} has no search engine title and description in lib/seo.ts.`);
  return entry;
}

/**
 * A category the Founder adds later in the blog editor has no entry above: its page still builds, with its name and
 * description (the build warns, so the PM can give it a phrase).
 */
export function categorySeo(c: { slug: string; name: string; description: string }): Metadata {
  const path = `/insights/category/${c.slug}/`;
  if (SEO.some((p) => p.path === path)) return seoMetadata(path);
  console.warn(`Search engine title: the category ${c.slug} has no entry in lib/seo.ts; its name and description are used.`);
  const title = `${c.name} articles${SUFFIX}`;
  const description = c.description || `Ignova Insights articles on ${c.name}.`;
  return { title: { absolute: title }, description, alternates: { canonical: path }, openGraph: { ...OPEN_GRAPH, title, description, url: path } };
}

/** What the layout's Open Graph would give, kept when a page sets its own (Next replaces it whole). */
const OPEN_GRAPH = { siteName: "Ignova", locale: "en_GB", type: "website" } as const;

/** A page's title, description, address and Open Graph, from the list. */
export function seoMetadata(path: string): Metadata {
  const s = seoFor(path);
  const title = `${s.title}${SUFFIX}`;
  return { title: { absolute: title }, description: s.description, alternates: { canonical: path }, openGraph: { ...OPEN_GRAPH, title, description: s.description, url: path } };
}

/** The full title of an article, and whether it is over the limit (a warning at build time, DEC-392 item 7). */
export function articleTitle(title: string): { full: string; tooLong: boolean } {
  const full = `${title}${SUFFIX}`;
  return { full, tooLong: full.length > TITLE_MAX };
}

/** The words of a phrase, lower case, without punctuation: what "carries the phrase" means (D1). */
export const phraseWords = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
export const carries = (text: string, phrase: string) => {
  const words = new Set(phraseWords(text));
  return phraseWords(phrase).every((w) => words.has(w));
};
