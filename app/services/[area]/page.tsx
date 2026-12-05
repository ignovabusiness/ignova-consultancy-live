import type { Metadata } from "next";
import { seoMetadata } from "~/lib/seo";
import { notFound } from "next/navigation";
import { ChipSet } from "~/components/chip-set";
import { Close } from "~/components/close";
import { EngagementSteps } from "~/components/engagement-steps";
import { HeroPanel } from "~/components/hero-panel";
import { PageMotion } from "~/components/motion";
import { NumberedOpener } from "~/components/numbered-opener";
import { PageContents, sectionNumber } from "~/components/page-contents";
import { PageOpen } from "~/components/page-open";
import { Opener, Plate } from "~/components/plates";
import { StatementList } from "~/components/statement-list";
import { AREA_CONTENT, areaContent } from "~/lib/area-content";
import { areaBySlug } from "~/lib/services";
import { keepTogether } from "~/components/keep";

export const dynamicParams = false;
export const generateStaticParams = () => AREA_CONTENT.map((a) => ({ area: a.slug }));

type Props = { params: Promise<{ area: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const content = areaContent((await params).area);
  if (!content) return {};
  // The search engine title and description: lib/seo.ts (DEC-392 item 7); content.title stays the page's label.
  return seoMetadata(`/services/${content.slug}/`);
}

/**
 * An area page (one template for the three areas and the specialism), in Home's design (DEC-402, design b76197b1): the
 * dark hero with "On this page" as a panel of numbered links to the sections; a plate per offering, white and grey in
 * turn, each a numbered opener with the lede and the two blocks as statement lists (and the processes as chips); any
 * bands on chalk (the specialism's with three step cards); and the dark close.
 */
export default async function AreaPage({ params }: Props) {
  const { area: slug } = await params;
  const content = areaContent(slug);
  const area = areaBySlug(slug);
  if (!content || !area) notFound();
  const name = (id: string) => area.offerings.find((o) => o.id === id)!.name;
  return (
    <main id="main">
      <PageMotion />
      <PageOpen
        label={content.title}
        title={content.h1}
        lede={content.lede}
        aside={
          <HeroPanel light title="On this page">
            <PageContents sections={content.sections.map((s) => ({ id: s.id, name: name(s.id) }))} />
          </HeroPanel>
        }
      />

      {content.sections.map((s, i) => (
        <Plate theme={i % 2 === 0 ? "white" : "grey"} id={s.id} key={s.id}>
          {s.oldId && <span id={s.oldId} className="old-anchor" />}
          <div className="wrap">
            <NumberedOpener
              number={sectionNumber(i)}
              heading={name(s.id)}
              ledes={
                <>
                  <p className="lede">{keepTogether(s.lede)}</p>
                  {s.more && <p>{keepTogether(s.more)}</p>}
                </>
              }
            />
            {s.chips && <ChipSet label={s.chips.label} items={s.chips.items} />}
            {/* DEC-403 (the PM's ruling on F5): drafted blocks say so until the Founder confirms them. */}
            {s.draft && <p className="draft-marker">Draft for the Founder&apos;s review</p>}
            <div className="stmts two">
              {s.cards.map((c, j) => (
                <StatementList key={c.title} label={c.title} points={c.points} delayMs={j * 110} />
              ))}
            </div>
          </div>
        </Plate>
      ))}

      {content.bands?.map((b) => (
        <Plate theme="chalk" id={b.id} key={b.id}>
          {b.oldId && <span id={b.oldId} className="old-anchor" />}
          <div className="wrap">
            <Opener
              label={b.eyebrow}
              labelSquare={false}
              heading={b.title}
              ledes={b.ledes.map((l) => (
                <p className="lede" key={l}>
                  {keepTogether(l)}
                </p>
              ))}
            />
            {/* No picture placeholder until the Founder chooses a picture (the UX Consultant, batch 1). */}
            {b.steps && (
              <div className="steps-three">
                <EngagementSteps steps={b.steps.map((st) => ({ label: st.title, text: st.text }))} />
              </div>
            )}
          </div>
        </Plate>
      ))}

      <Close title={content.close.title} text={content.close.text} />
    </main>
  );
}
