import type { Metadata } from "next";
import { seoMetadata } from "~/lib/seo";
import Link from "next/link";
import { Close } from "~/components/close";
import { ArticleCard, CardGrid } from "~/components/insights/article-card";
import { InsightsSearch } from "~/components/insights/insights-search";
import { CategoryChips, EmptyState, JsonLd } from "~/components/insights/parts";
import { PageMotion } from "~/components/motion";
import { PageHero } from "~/components/page-hero";
import { Label, Plate } from "~/components/plates";
import { categories } from "~/lib/categories";
import { articles, closeFor, FEED_PATH, featuredArticle, INSIGHTS_PATH, ogImagePath, OG_SIZE, SEARCH_INDEX_PATH } from "~/lib/insights";
import { blogLd, entryFor, INSIGHTS_TITLE } from "~/lib/insights-pages";

const seo = seoMetadata(INSIGHTS_PATH);
export const metadata: Metadata = {
  ...seo,
  alternates: { canonical: INSIGHTS_PATH, types: { "application/rss+xml": [{ url: FEED_PATH, title: INSIGHTS_TITLE }] } },
  openGraph: { ...seo.openGraph, images: [{ url: ogImagePath("insights"), alt: INSIGHTS_TITLE, ...OG_SIZE }] },
};

const HERO = {
  label: INSIGHTS_TITLE,
  title: "Plain advice on IT service management, written to be used",
  lede: "Our IT Service Management (ITSM) blog: articles on processes, platforms, automation, leadership and management, with a particular interest in joiners, movers, leavers and equipment returns. Written by the Founder.",
};

/**
 * The Insights list (DEC-402 batch 3, design ff533423): the dark hero; then, on grey, the featured article and every
 * other, newest first, with the search and the categories in the hero's panel; then the close, with the consultation
 * only. While no article is published the hero has no panel (nothing to search or filter) and the empty state sits
 * right under it.
 */
export default function Insights() {
  const list = articles();
  const lead = featuredArticle(list);
  const rest = list.filter((a) => a !== lead);
  const close = closeFor();
  return (
    <main id="main">
      <PageMotion />
      <JsonLd data={blogLd(list)} />
      {list.length === 0 ? (
        <>
          <PageHero {...HERO} buttons={false} note={false} />
          <Plate theme="grey" id="articles">
            <div className="wrap insights-list">
              <EmptyState
                title="No articles yet"
                action={
                  <Link className="btn secondary" href="/services/">
                    Explore our services
                  </Link>
                }
              >
                There are no articles yet. They will appear here when they are published. In the meantime, a free consultation is the quickest way to an answer.
              </EmptyState>
            </div>
          </Plate>
        </>
      ) : (
        <InsightsSearch hero={HERO} indexPath={SEARCH_INDEX_PATH} chips={<CategoryChips list={categories()} />}>
          {lead && (
            <div className="featured-wrap">
              <Label>Featured</Label>
              <ArticleCard entry={entryFor(lead)} featured byline={lead.author.name} />
            </div>
          )}
          {rest.length > 0 && <CardGrid entries={rest.map(entryFor)} />}
          <p className="small muted feed">
            New articles by RSS:{" "}
            <a className="link" href={FEED_PATH}>
              the Ignova Insights feed
            </a>
            .
          </p>
        </InsightsSearch>
      )}
      <Close title={close.title} text={close.text} contactUs={false} />
    </main>
  );
}
