import type { Metadata } from "next";
import { HowWeWork } from "~/components/engagement-steps";
import { Booking } from "~/components/booking/booking";
import { PageMotion } from "~/components/motion";
import { HERO_NOTE } from "~/components/page-open";
import { PageOpen } from "~/components/page-open";
import { Plate } from "~/components/plates";
import { StatementList } from "~/components/statement-list";
import { seoMetadata } from "~/lib/seo";

// The search engine title and description: lib/seo.ts (DEC-392 item 7).
export const metadata: Metadata = seoMetadata("/book/");

/** The delay between the statement lists as they arrive (motion only). */
const STAGGER = 110;

/**
 * Book: the free consultation, booking only (DEC-411, design a01a772c). A white opener (the page label, the heading and
 * the approved reassurance line, C3), the booking form straight after it (components/booking, DEC-409 and DEC-412),
 * then the three statement lists, then Home's "How we work with you" on chalk, and the footer. The page's server HTML
 * is the form's fallback (no JavaScript, no Turnstile site key, or the booking function unable to book): email first,
 * and Microsoft's own Bookings page second when the build has its address (DEC-388: a link, never an embed). A
 * pre-launch build with no address offers email alone (DEC-392, DEC-402 batch 2). The statement lists' labels are h2s,
 * styled as labels. The words are main's, with the Product Manager's tier 1 alignment with Home and DEC-403's alignment
 * with the company documents.
 */
export default function Book() {
  return (
    <main id="main">
      <PageMotion />
      <PageOpen
        label="Book a free consultation"
        title="A free 30-minute consultation about one of your services or processes"
        lede={HERO_NOTE}
        buttons={false}
        note={false}
        className="book"
      />

      <Booking />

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
