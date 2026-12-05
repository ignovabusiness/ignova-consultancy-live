import type { Metadata } from "next";
import Link from "next/link";
import { HeroPanel } from "~/components/hero-panel";
import { PageMotion } from "~/components/motion";
import { PageOpen } from "~/components/page-open";
import { seoMetadata } from "~/lib/seo";
import { HELLO_EMAIL, PRIVACY_EMAIL } from "~/lib/site";
import "./contact.css";
import { Keep } from "~/components/keep";

// The search engine title and description: lib/seo.ts (DEC-392 item 7).
export const metadata: Metadata = seoMetadata("/contact/");

/**
 * Contact: the consultation first, then the email addresses (DEC-390 item 5). No form (DEC-207).
 *
 * The layout is design 4e3d1101 (DEC-402 batch 2): the dark hero with the consultation only (this is the contact
 * page, so no "Contact us" beside it), the company-details line and Home's note; the "Write to us" panel beside it,
 * its address on a line of its own in the display face (design 3292f31c, the UX Consultant's review); then the footer. The one wording change is the Product Manager's: "a call over Teams".
 */
export default function Contact() {
  return (
    <main id="main">
      <PageMotion />
      <PageOpen
        label="Contact"
        title="Talk to Ignova"
        lede="To contact an IT Service Management (ITSM) consultant, the quickest way is a free 30-minute consultation: a call over Teams at a time you choose. Or write to us and we reply by email."
        actions={
          <Link className="btn primary big" href="/book/" data-forward>
            <span>
              <Keep>Book a free 30-minute consultation</Keep>
            </span>
          </Link>
        }
        extra={
          <p className="small company-line">
            {"The company's registered name, number and address are on "}
            <Link className="link" href="/company/">
              Company details
            </Link>
            .
          </p>
        }
        aside={
          <HeroPanel light title="Write to us" className="write">
            <p className="small">Email</p>
            <p className="email-line">
              <a className="email" href={`mailto:${HELLO_EMAIL}`}>
                {HELLO_EMAIL}
              </a>
              .
            </p>
            <h3>What to include</h3>
            <ul>
              <li>Your organisation and roughly how many people it employs</li>
              <li>Which service or process you are asking about</li>
              <li>Whether you would like a call: we send a booking link</li>
            </ul>
            <p className="small fine">
              Questions about your data go to{" "}
              <a className="link" href={`mailto:${PRIVACY_EMAIL}`}>
                {PRIVACY_EMAIL}
              </a>
              .
            </p>
          </HeroPanel>
        }
      />
    </main>
  );
}
