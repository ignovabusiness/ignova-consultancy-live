import type { Metadata } from "next";
import { seoMetadata } from "~/lib/seo";
import { notFound } from "next/navigation";
import { HeroPanel } from "~/components/hero-panel";
import { PageMotion } from "~/components/motion";
import { PageContents } from "~/components/page-contents";
import { Plate } from "~/components/plates";
import { ReadingBand } from "~/components/reading-band";
import { ReadingGrid } from "~/components/reading-grid";
import { CONTENTS_FROM, legalDoc, legalDocs, legalSections, longDate } from "~/lib/legal";

export const dynamicParams = false;
export const generateStaticParams = () => legalDocs().map((d) => ({ doc: d.slug }));

type Props = { params: Promise<{ doc: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const doc = legalDoc((await params).doc);
  if (!doc) return {};
  // The search engine title and description: lib/seo.ts (DEC-392 item 7); the heading stays doc.title.
  return seoMetadata(`/${doc.slug}/`);
}

/**
 * A legal or policy page, from its Markdown file (DEC-402 batch 2): the reading band with the "Draft for legal review"
 * marker until the lawyer step and the date it was last updated, then the document in the reading grid, with "On
 * this page" in the side column when it has four or more sections (before the text on a phone).
 */
export default async function LegalPage({ params }: Props) {
  const doc = legalDoc((await params).doc);
  if (!doc) notFound();
  const sections = legalSections(doc.html);
  const meta =
    doc.draftForReview || doc.updated ? (
      <>
        {doc.draftForReview && <p className="draft-marker">Draft for legal review</p>}
        {doc.updated && <p className="small muted">Last updated {longDate(doc.updated)}</p>}
      </>
    ) : undefined;
  return (
    <main id="main">
      <PageMotion />
      <ReadingBand label="Legal" title={doc.title} meta={meta} />
      <Plate theme="white" className="read" id="document">
        <div className="wrap">
          <ReadingGrid
            sideFirst
            side={
              sections.length >= CONTENTS_FROM ? (
                <HeroPanel title="On this page" light>
                  <PageContents sections={sections} numbered={false} />
                </HeroPanel>
              ) : undefined
            }
          >
            <div className="prose" dangerouslySetInnerHTML={{ __html: doc.html }} />
          </ReadingGrid>
        </div>
      </Plate>
    </main>
  );
}
