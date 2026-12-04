import type { Metadata } from "next";
import { articleTitle, notFoundMetadata, TITLE_MAX } from "~/lib/seo";
import { notFound } from "next/navigation";
import { Close } from "~/components/close";
import { CardGrid } from "~/components/insights/article-card";
import { Avatar, Crumbs, JsonLd, ShareOnLinkedIn } from "~/components/insights/parts";
import { PageMotion } from "~/components/motion";
import { Opener, Plate } from "~/components/plates";
import { ReadingBand } from "~/components/reading-band";
import { ReadingGrid } from "~/components/reading-grid";
import { isPlaceholder } from "~/lib/authors";
import { categoryHref } from "~/lib/categories";
import { articleBySlug, articleHref, articles, closeFor, INSIGHTS_PATH, inSentence, NO_ARTICLES, lastChanged, longDate, relatedArticles } from "~/lib/insights";
import { articleImage, articleLd, entryFor, INSIGHTS_TITLE } from "~/lib/insights-pages";

export const dynamicParams = false;
/** One page per published article; with none yet, the stand-in (NO_ARTICLES), never listed anywhere. */
export function generateStaticParams() {
  const list = articles();
  return list.length ? list.map((a) => ({ slug: a.slug })) : [{ slug: NO_ARTICLES }];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = articleBySlug((await params).slug);
  if (!a) return { ...notFoundMetadata, robots: { index: false, follow: false } };
  // DEC-392 item 7: the Founder's title stands; one over the limit is reported at build time, never refused.
  if (articleTitle(a.title).tooLong) console.warn(`Search engine title: "${articleTitle(a.title).full}" is longer than ${TITLE_MAX} characters (${a.slug}).`);
  const image = articleImage(a);
  return {
    title: a.title,
    description: a.summary,
    alternates: { canonical: articleHref(a) },
    openGraph: {
      type: "article",
      title: a.title,
      description: a.summary,
      url: articleHref(a),
      publishedTime: a.date,
      modifiedTime: lastChanged(a),
      section: a.category.name,
      tags: a.tags,
      images: [image],
    },
    twitter: { card: "summary_large_image", title: a.title, description: a.summary, images: [image.url] },
  };
}

/**
 * An article (DEC-402 batch 3, design ff533423), a reading page as the legal pages are: the reading band (the
 * breadcrumb, the title, the summary and the byline, with Share on LinkedIn on a phone); then on white the reading grid,
 * the text at 38rem a line with the author card and Share on LinkedIn beside it from 1024px (one share link shows at a
 * time); the picture only when the article has one of its own; then "Related articles" on grey, and the close.
 */
/** The first paragraph of the company documents' standard About text (03), used unchanged. */
const ABOUT_IGNOVA =
  "Ignova is an independent IT Service Management consultancy based in the UK, helping SMEs understand their IT services, identify opportunities for improvement and make practical changes. We specialise in employee lifecycle processes, including joiners, movers, leavers and equipment returns.";

export default async function ArticlePage({ params }: Props) {
  const list = articles();
  const a = articleBySlug((await params).slug, list);
  if (!a) notFound();
  const close = closeFor(a.category);
  const related = relatedArticles(a, list);
  const sameCategory = related.length > 0 && related.every((r) => r.category.slug === a.category.slug);
  const bio = [a.author.experience, a.author.bio].filter((s) => s && !isPlaceholder(s)).join(" ");
  return (
    <main id="main">
      <PageMotion />
      <JsonLd data={articleLd(a)} />
      <ReadingBand
        label={<Crumbs trail={[{ href: INSIGHTS_PATH, label: INSIGHTS_TITLE }, { href: categoryHref(a.category), label: a.category.name }]} />}
        title={a.title}
        lede={a.summary}
        meta={
          <div className="byline">
            <Avatar author={a.author} />
            <p className="small">
              <b>{a.author.name}</b>
              <span className="muted">
                {a.author.role ? `${a.author.role} · ` : ""}
                <time dateTime={a.date}>{longDate(a.date)}</time> · {a.minutes} min read
                {a.updated && a.updated > a.date && (
                  <>
                    {" "}
                    · Updated <time dateTime={a.updated}>{longDate(a.updated)}</time>
                  </>
                )}
              </span>
            </p>
            <ShareOnLinkedIn path={articleHref(a)} />
          </div>
        }
      />
      <Plate theme="white" className="read" id="article">
        <div className="wrap">
          <ReadingGrid
            side={
              <>
                <aside className="author-card" aria-label="About the author">
                  <Avatar author={a.author} size="large" />
                  <div>
                    <p className="name">{a.author.name}</p>
                    {a.author.role && <p className="small muted">{a.author.role}</p>}
                    {bio && <p className="small muted">{bio}</p>}
                  </div>
                </aside>
                {/* DEC-403 (03, "the end of articles"; C4): the first paragraph of 03's standard About text only, so the
                    side column stays shorter than the window at 1024x768. */}
                <p className="small about-ignova">
                  <b>About Ignova.</b> {ABOUT_IGNOVA}
                </p>
                <ShareOnLinkedIn path={articleHref(a)} />
              </>
            }
          >
            <article className="article">
              {a.image && (
                // eslint-disable-next-line @next/next/no-img-element -- a static export serves the picture as it is
                <img className="article-img" src={a.image} alt={a.imageAlt} width={1200} height={627} fetchPriority="high" />
              )}
              <div className="prose article-body" dangerouslySetInnerHTML={{ __html: a.html }} />
            </article>
          </ReadingGrid>
        </div>
      </Plate>
      {related.length > 0 && (
        <Plate theme="grey" id="related">
          <div className="wrap">
            <Opener label="Related articles" heading={sameCategory ? `More on ${inSentence(a.category.name)}` : "More from Ignova Insights"} />
            <CardGrid entries={related.map(entryFor)} />
          </div>
        </Plate>
      )}
      <Close title={close.title} text={close.text} contactUs={false} />
    </main>
  );
}
