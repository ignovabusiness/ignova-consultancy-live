import type { Metadata } from "next";
import Link from "next/link";
import { FounderProfile } from "~/components/founder-profile";
import { HeroPanel } from "~/components/hero-panel";
import { KeyValueList } from "~/components/key-value-list";
import { PageMotion } from "~/components/motion";
import { PageOpen } from "~/components/page-open";
import { Opener, Plate } from "~/components/plates";
import { founder } from "~/lib/authors";
import { seoMetadata } from "~/lib/seo";
import { Keep } from "~/components/keep";

// The search engine title and description: lib/seo.ts (DEC-392 item 7).
export const metadata: Metadata = seoMetadata("/about/");

/** The hero's "In short" panel: what, the specialism, the second service, how, and where from (DEC-403). */
const IN_SHORT = [
  ["What", "Independent IT Service Management (ITSM) consultancy"],
  ["Specialism", "Joiners, movers, leavers and equipment returns"],
  ["Also", "Leadership and management consultancy"],
  ["How", "Advice and guidance"],
  ["Delivered", "Remotely, throughout the United Kingdom, in UK working hours"],
] as const;

/** The areas of expertise behind the consultancy (02, DEC-403). */
const EXPERTISE = [
  "ITSM process design, service improvement and operational governance.",
  "Service desk management, IT operations and business systems ownership.",
  "Employee lifecycle processes and operational accountability.",
  "Team leadership, management and organisational improvement.",
  "Digital transformation, automation and technology-enabled change.",
  "Business case development, commercial evaluation and senior stakeholder engagement.",
];

/** The professional foundations, above the qualifications (02, DEC-403). */
const FOUNDATIONS =
  "The consultancy draws on advanced business management education, ITIL 4 Managing Professional knowledge and formal management and leadership training, supported by practical experience applying ITSM principles and improving operational environments.";

/**
 * About: what Ignova is, the Founder's profile and the approach, in the company documents' words (DEC-403, design
 * a88aea74: 03's standard About paragraph unchanged, in three paragraphs; 02's experience, expertise and foundations). The profile (name, photograph, bio) comes from
 * content/authors/founder.md, which the Founder fills in the blog editor (DEC-390 item 3); until then, placeholders.
 *
 * The layout is design 4e3d1101 (DEC-402 batch 2): the dark hero with its "In short" panel; white "The founder"; grey
 * "The approach"; chalk "How Ignova is run", which ends the page with Home's two buttons before the footer.
 */
export default function About() {
  return (
    <main id="main">
      <PageMotion />
      <PageOpen
        label="About"
        title="About Ignova"
        lede={
          <>
            <p className="lede">
              Ignova is an independent IT Service Management consultancy based in the UK, helping SMEs understand their IT services, identify opportunities for improvement and make
              practical changes. We specialise in employee lifecycle processes, including joiners, movers, leavers and equipment returns.
            </p>
            <p className="lede">
              Alongside ITSM, Ignova provides leadership and management consultancy to help businesses develop management capability, understand their working culture and make
              better-informed decisions.
            </p>
            <p className="lede">
              <Keep>We work remotely with UK businesses during UK working hours, starting with a free 30-minute conversation.</Keep>
            </p>
          </>
        }
        aside={
          <HeroPanel light title="In short">
            <KeyValueList items={IN_SHORT} />
          </HeroPanel>
        }
      />

      <Plate theme="white" id="the-founder">
        <div className="wrap">
          <Opener heading="The founder" />
          <FounderProfile author={founder()} expertise={EXPERTISE} foundations={FOUNDATIONS} />
        </div>
      </Plate>

      <Plate theme="grey" id="the-approach">
        <div className="wrap">
          <Opener
            heading="The approach"
            ledes={
              <>
                <p className="lede">
                  {"ITSM isn't about adding excessive controls or complex systems. It's about having the right processes, responsibilities and information in place so that the right things happen at the right time. We start with how the process runs today, from the people who run it, design the improvement with them, and give the team the understanding and confidence to own it."}
                </p>
                <p className="lede">
                  {"We advise and guide. We don't push a particular platform or vendor: we work with the tools you already have where possible and help you make informed decisions when something different is needed."}
                </p>
              </>
            }
          />
        </div>
      </Plate>

      <Plate theme="chalk" id="how-ignova-is-run">
        <div className="wrap">
          <Opener
            heading="How Ignova is run"
            ledes={
              <p className="lede">
                Ignova is run from the United Kingdom. Consultations and engagements are delivered remotely, in UK working hours. The company&apos;s legal details are on{" "}
                <Link className="link" href="/company/">
                  Company details
                </Link>
                .
              </p>
            }
          />
          <div className="actions">
            <Link className="btn primary big" href="/book/" data-forward>
              <span>
                <Keep>Book a free 30-minute consultation</Keep>
              </span>
            </Link>
            <Link className="btn secondary big" href="/contact/">
              Contact us
            </Link>
          </div>
        </div>
      </Plate>
    </main>
  );
}
