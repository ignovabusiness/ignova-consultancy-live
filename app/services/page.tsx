import type { Metadata } from "next";
import { seoMetadata } from "~/lib/seo";
import Link from "next/link";
import { Close } from "~/components/close";
import { HowWeWork } from "~/components/engagement-steps";
import { HeroPanel } from "~/components/hero-panel";
import { KeyValueList } from "~/components/key-value-list";
import { PageMotion } from "~/components/motion";
import { PageOpen } from "~/components/page-open";
import { Label, Opener, Plate, reveal } from "~/components/plates";
import { AREAS, areaHref } from "~/lib/services";

// The search engine title and description: lib/seo.ts (DEC-392 item 7).
export const metadata: Metadata = seoMetadata("/services/");

/** The delay between the rows as they arrive (motion only). */
const STAGGER = 110;

const IN_SHORT = [
  ["Areas", "ITSM consultancy · Employee lifecycle management · Automation and productivity · Leadership and management"],
  ["Specialism", "Joiners, movers, leavers and equipment returns"],
  ["How", "Advice and guidance; your team owns the change"],
  ["Starts with", "A free 30-minute consultation over Teams"],
] as const;

/**
 * The Services hub (DEC-402 batch 1; the four areas of DEC-403): the inner hero with "In short" beside it, the four areas as Home's rows, the
 * shared "How we work with you" steps and the dark close.
 */
export default function Services() {
  return (
    <main id="main">
      <PageMotion />
      <PageOpen
        label="Services"
        title="Advice and guidance on IT service management, automation and leadership"
        lede="Our IT Service Management (ITSM) consultancy in four service areas, with employee lifecycle management as our specialism. Each page sets out the offerings as sections, with what we look at and how we help. We advise and guide; your team keeps ownership of the change."
        aside={
          <HeroPanel light title="In short">
            <KeyValueList items={IN_SHORT} />
          </HeroPanel>
        }
      />

      <Plate theme="white" id="areas">
        <div className="wrap">
          <Opener heading="The service areas" />
          <div className="rows">
            {AREAS.map((area, i) => (
              <div className="row" key={area.slug} {...reveal(i * STAGGER)}>
                <div className="t">
                  <Label square={false} className="small-label">
                    {area.name}
                  </Label>
                  <h3>
                    <Link href={areaHref(area)}>{area.headline}</Link>
                  </h3>
                </div>
                <div className="x">
                  <ul className="plain">
                    {area.offerings.map((o) => (
                      <li key={o.id}>{o.name}</li>
                    ))}
                  </ul>
                  {/* The area name for screen readers, so the four links do not all read "See the page" (the UX Consultant, batch 1). */}
                  <Link className="more" href={areaHref(area)}>
                    See the page<span className="visually-hidden"> on {area.name}</span> →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Plate>

      <HowWeWork id="how-it-works" label="How it works" />

      <Close title="Not sure where to start?" text="One process that everyone complains about is often the best place to start. The consultation is the place to work out which." />
    </main>
  );
}
