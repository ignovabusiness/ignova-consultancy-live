import type { Metadata } from "next";
import { HowWeWork } from "~/components/engagement-steps";
import { BookingPanel, BookingProvider, BookingSection } from "~/components/booking/booking";
import { PageMotion } from "~/components/motion";
import { PageHero } from "~/components/page-hero";
import { Plate } from "~/components/plates";
import { StatementList } from "~/components/statement-list";
import { seoMetadata } from "~/lib/seo";

// The search engine title and description: lib/seo.ts (DEC-392 item 7).
export const metadata: Metadata = seoMetadata("/book/");

/** The delay between the statement lists as they arrive (motion only). */
const STAGGER = 110;

/**
 * Book: the free consultation. The booking itself is the form (DEC-409, design a4697e4f; components/booking): the hero
 * panel leads to it, and the #booking section under the hero holds its three steps. The page's server HTML is the
 * form's fallback (no JavaScript, no Turnstile site key, or the booking function unable to book): email first, and
 * Microsoft's own Bookings page second when the build has its address (DEC-388: a link, never an embed). A pre-launch
 * build with no address offers email alone (DEC-392, DEC-402 batch 2).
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
      <BookingProvider>
        <PageMotion />
        <PageHero
          label="Book a free consultation"
          title="A free 30-minute consultation about one of your services or processes"
          lede="A free, 30-minute IT Service Management (ITSM) consultation over Teams about a service or process you want to improve: how it runs today, where it breaks, and whether Ignova can help. It costs nothing and commits you to nothing."
          buttons={false}
          aside={<BookingPanel />}
        />

        <BookingSection />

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
      </BookingProvider>
    </main>
  );
}
