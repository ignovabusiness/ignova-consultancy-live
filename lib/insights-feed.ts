import { articleHref, type Article, FEED_PATH, INSIGHTS_PATH } from "./insights";
import { INSIGHTS_DESCRIPTION, INSIGHTS_TITLE } from "./insights-pages";

/** Text for XML: the five special characters escaped, and characters XML forbids removed. */
export const xml = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const rfc822 = (iso: string) => new Date(`${iso}T09:00:00Z`).toUTCString();

/** The RSS 2.0 feed of the newest articles (titles, summaries and links; the article itself stays on the site). */
export function feedXml(list: Article[], siteUrl: string, limit = 20): string {
  const items = list
    .slice(0, limit)
    .map((a) =>
      [
        "    <item>",
        `      <title>${xml(a.title)}</title>`,
        `      <link>${xml(siteUrl + articleHref(a))}</link>`,
        `      <guid isPermaLink="true">${xml(siteUrl + articleHref(a))}</guid>`,
        `      <description>${xml(a.summary)}</description>`,
        `      <category>${xml(a.category.name)}</category>`,
        `      <pubDate>${rfc822(a.date)}</pubDate>`,
        "    </item>",
      ].join("\n"),
    );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    <title>${xml(INSIGHTS_TITLE)}</title>`,
    `    <link>${xml(siteUrl + INSIGHTS_PATH)}</link>`,
    `    <description>${xml(INSIGHTS_DESCRIPTION)}</description>`,
    "    <language>en-GB</language>",
    `    <atom:link href="${xml(siteUrl + FEED_PATH)}" rel="self" type="application/rss+xml"/>`,
    ...(list.length ? [`    <lastBuildDate>${rfc822(list[0]!.date)}</lastBuildDate>`] : []),
    ...items,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}
