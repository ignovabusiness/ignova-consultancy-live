import type { Metadata } from "next";
import { categorySeo } from "~/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Close } from "~/components/close";
import { CardGrid } from "~/components/insights/article-card";
import { HeroPanel } from "~/components/hero-panel";
import { CategoryChips, Crumbs, EmptyState, JsonLd } from "~/components/insights/parts";
import { PageMotion } from "~/components/motion";
import { PageOpen } from "~/components/page-open";
import { Plate } from "~/components/plates";
import { categories } from "~/lib/categories";
import { articles, closeFor, inCategory, INSIGHTS_PATH, inSentence, ogImagePath, OG_SIZE } from "~/lib/insights";
import { categoryLd, entryFor, INSIGHTS_TITLE } from "~/lib/insights-pages";

export const dynamicParams = false;
export const generateStaticParams = () => categories().map((c) => ({ slug: c.slug }));

type Props = { params: Promise<{ slug: string }> };
const find = (slug: string) => categories().find((c) => c.slug === slug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = find((await params).slug);
  if (!c) return {};
  const seo = categorySeo(c);
  return { ...seo, openGraph: { ...seo.openGraph, images: [{ url: ogImagePath(`category-${c.slug}`), alt: `${c.name}: ${INSIGHTS_TITLE}`, ...OG_SIZE }] } };
}

/**
 * A category's page (DEC-402 batch 3, design ff533423): the dark hero with the breadcrumb, the category's name and its
 * description, and the categories in the hero's panel (the current one marked); its articles, newest first, on grey,
 * or a plain empty state; then the close, with the consultation only.
 */
export default async function CategoryPage({ params }: Props) {
  const all = categories();
  const { slug } = await params;
  const c = all.find((x) => x.slug === slug);
  if (!c) notFound();
  const list = inCategory(articles(), c);
  const close = closeFor();
  return (
    <main id="main">
      <PageMotion />
      <JsonLd data={categoryLd(c, list)} />
      <PageOpen
        label={<Crumbs trail={[{ href: INSIGHTS_PATH, label: INSIGHTS_TITLE }, { label: "Category" }]} />}
        title={c.name}
        lede={c.description}
        buttons={false}
        note={false}
        aside={
          <HeroPanel light title="Categories" className="find">
            <CategoryChips list={all} current={c.slug} />
          </HeroPanel>
        }
      />
      <Plate theme="grey" id="articles">
        <div className="wrap insights-list">
          {list.length ? (
            <>
              <h2 className="visually-hidden">Articles</h2>
              <CardGrid entries={list.map(entryFor)} />
              <p className="small muted">{list.length === 1 ? "1 article in this category." : `${list.length} articles in this category.`}</p>
            </>
          ) : (
            <EmptyState
              title="No articles in this category yet"
              action={
                <Link className="btn secondary" href={INSIGHTS_PATH}>
                  All articles
                </Link>
              }
            >
              Articles on {inSentence(c.name)} will appear here. In the meantime, the other categories are above, and a free consultation is the
              quickest way to an answer.
            </EmptyState>
          )}
        </div>
      </Plate>
      <Close title={close.title} text={close.text} contactUs={false} />
    </main>
  );
}
