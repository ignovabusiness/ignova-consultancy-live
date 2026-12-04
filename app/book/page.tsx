import type { Metadata } from "next";
import Link from "next/link";
import { HowWeWork } from "~/components/engagement-steps";
import { HeroPanel } from "~/components/hero-panel";
import { PageMotion } from "~/components/motion";
import { PageHero } from "~/components/page-hero";
import { Plate } from "~/components/plates";
import { StatementList } from "~/components/statement-list";
import { seoMetadata } from "~/lib/seo";
import { BOOKING_URL, HELLO_EMAIL } from "~/lib/site";

// The search engine title and description: lib/seo.ts (DEC-392 item 7).
export const metadata: Metadata = seoMetadata("/book/");

/** The delay between the statement lists as they arrive (motion only). */
const STAGGER = 110;

/**
 * Book: the free consultation, booked on Microsoft Bookings by a link (DEC-388; never embedded, so this site sets no
 * cookies for it). The link is required for a launch build (scripts/check-launch.mjs, DEC-392); only a pre-launch build,
 * with no link yet, says to email instead, with an "Email us for a time" button in the Bookings button's place (the
 * Product Manager, DEC-402 batch 2).
 *
 * The layout is design b76197b1 (DEC-402 batch 1): the dark hero with no buttons of its own, because the "Choose a time"
 * panel beside it carries the page's one action; the three statement lists on white; then Home's "How we work with you"
 * on chalk, and the footer (no close: the page's action is already in the hero). The statement lists' labels are h2s,
 * styled as labels, so they do not sit under the panel's "Choose a time" (the UX Consultant's review; no new words). The words are main's, with the Product
 * Manager's tier 1 alignment with Home (over Teams; the discovery session and Statement of Work; "Contact us"), and DEC-403's alignment with the company documents.
 */
export default function Book() {
  return (
    <main id="main">
      <PageMotion />
      <PageHero
        label="Book a free consultation"
        title="A free 30-minute consultation about one of your services or processes"
        lede="A free, 30-minute IT Service Management (ITSM) consultation over Teams about a service or process you want to improve: how it runs today, where it breaks, and whether Ignova can help. It costs nothing and commits you to nothing."
        buttons={false}
        aside={
          <HeroPanel title="Choose a time" className="book">
            {BOOKING_URL ? (
              <>
                <p className="small">{"The calendar opens on Microsoft Bookings, in a new tab. Ignova's website sets no cookies for this."}</p>
                <a className="btn primary" href={BOOKING_URL} target="_blank" rel="noreferrer" data-forward>
                  Choose a time on Microsoft Bookings
                </a>
              </>
            ) : (
              <>
                <p className="small">
                  Online booking opens soon. Until then, email{" "}
                  <a className="link" href={`mailto:${HELLO_EMAIL}`}>
                    {HELLO_EMAIL}
                  </a>{" "}
                  and we will send you a time.
                </p>
                <a className="btn primary" href={`mailto:${HELLO_EMAIL}`}>
                  Email us for a time
                </a>
              </>
            )}
            <p className="small">
              Prefer to write first?{" "}
              <Link className="link" href="/contact/">
                Contact us
              </Link>
              .
            </p>
            <p className="small fine">
              {"Your name, work email and the time you choose are held by Microsoft Bookings, in Ignova's own Microsoft 365, and used to run the call. The "}
              <Link className="link" href="/privacy/">
                privacy notice
              </Link>{" "}
              says so in its own section.
            </p>
          </HeroPanel>
        }
      />

      <Plate theme="white" id="the-call">
        <div className="wrap">
          <div className="stmts three">
            <StatementList
              label="What the call covers"
              level={2}
              points={[
                "How the service or process runs in your organisation today: a joiner, mover or leaver process, equipment returns, request fulfilment, incident, problem or change, or the service desk itself, or a management or culture question",
                "Where the time goes, and where the records stop",
                "Whether Ignova can help, and what the next step would be",
              ]}
            />
            <StatementList
              label="The practical details"
              level={2}
              delayMs={STAGGER}
              points={[
                <>
                  <b>Length:</b> 30 minutes
                </>,
                <>
                  <b>Where:</b> over Teams
                </>,
                <>
                  <b>Who:</b> you and whoever runs the process with you; no preparation needed
                </>,
              ]}
            />
            <StatementList
              label="What happens after you book"
              level={2}
              delayMs={2 * STAGGER}
              points={[
                "A confirmation email with the call link and a calendar invitation, from Microsoft Bookings",
                "If it is useful, a free 60-minute discovery session about one piece of work, then a high-level Statement of Work within five working days",
              ]}
            />
          </div>
        </div>
      </Plate>

      <HowWeWork id="how-it-works" />
    </main>
  );
}
