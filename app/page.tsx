import type { Metadata } from "next";
import Link from "next/link";
import { HowWeWork } from "~/components/engagement-steps";
import { PageMotion } from "~/components/motion";
import { HandQuote, HeroPlaceholder, Label, Opener, Plate, reveal } from "~/components/plates";
import { seoMetadata } from "~/lib/seo";
import "./home.css";
import { Keep } from "~/components/keep";

// The search engine title and description: lib/seo.ts (DEC-392 item 7).
export const metadata: Metadata = seoMetadata("/");

/** The delay between the cards of one row as they arrive (motion only). */
const STAGGER = 110;

/**
 * Home, in the Founder's own wording of 3 December 2026 (DEC-394), aligned with the company documents of 4 December
 * (DEC-403, design 778ea2ee: the four service areas), with the PM's corrections. The
 * Founder's contractions and capitals are kept (DEC-386). The layout is design e7 (DEC-400; round 7's page, e6, which
 * round 8 left unchanged for Home): a dark hero, then full-width plates. Labels are typed in sentence case and shown in
 * capitals by the stylesheet, so screen readers read them as words. Styles: app/plates.css (shared) and app/home.css (Home's own layout); pieces: components/plates.tsx.
 */
export default function Home() {
  return (
    <main id="main" className="home">
      <PageMotion />

      <section className="home-hero dark dark-hero">
        <div className="wrap hero-grid">
          <div className="copy">
            <Label square={false}>Ignova IT Service Management Consultancy</Label>
            <h1 data-wipe="">
              <span className="w">
                We help SMEs <span className="ember">take control</span> of their IT services.
              </span>
            </h1>
            <p className="lede">
              Ignova helps businesses identify and address inefficiencies in their IT services and processes. We design better ways of working and help make improvements sustainable. We
              work with the tools you already have and recommend alternatives only where there is a clear business need.
            </p>
            <div className="actions">
              <Link className="btn primary big" href="/book/" data-forward>
                <span>
                  <Keep>Book a free 30-minute consultation</Keep>
                </span>
              </Link>
              <Link className="btn secondary big on-dark" href="/services/">
                Explore our services
              </Link>
            </div>
            <p className="note">
              <Keep>A free, 30-minute conversation over Teams. No obligation or commitment needed. Supporting UK businesses.</Keep>
            </p>
          </div>
          <HeroPlaceholder />
        </div>
      </section>

      <Plate theme="grey" id="what">
        <div className="wrap">
          <Opener
            label="What we do"
            labelSquare={false}
            heading="More control. Less administration."
            ledes={
              <>
                <p className="lede">
                  {"IT Service Management (ITSM) isn't about adding excessive controls or complex systems. It's about having the right processes, responsibilities and information in place so that the right things happen at the right time."}
                </p>
                <p className="lede">
                  We focus on practical expertise, straightforward advice and meaningful improvements. The aim is to make things better in a way that is achievable and proportionate to the
                  business.
                </p>
              </>
            }
          />
          <div className="rows">
            {WHAT.map((item, i) => (
              <div className="row" key={item.heading} {...reveal(i * STAGGER)}>
                <div className="t">
                  <h3>
                    <Link className="link" href={item.href}>
                      {item.heading}
                    </Link>
                  </h3>
                </div>
                <div className="d">
                  <p className="muted">{item.text}</p>
                  <ul className="offerings">
                    {item.offerings.map((o) => (
                      <li key={o}>{o}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Plate>

      <Plate theme="white" id="jml">
        <div className="wrap">
          <Opener
            label="Our specialism"
            labelSquare={false}
            heading="Joiners, movers, leavers and equipment returns"
            ledes={
              <p className="lede">
                We specialise in connecting joiners, movers, leavers and equipment returns into one coordinated, accountable process. Clear responsibilities, consistent hand-offs and
                better control at every stage.
              </p>
            }
          />
          <div className="cols-4">
            {JML.map((item, i) => (
              <div className="col" key={item.heading} {...reveal(i * STAGGER)}>
                <h3>{item.heading}</h3>
                <p className="muted">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </Plate>

      <HowWeWork id="work" />

      <Plate theme="white" id="do">
        <div className="wrap">
          <Opener
            heading="How we do it"
            ledes={
              <p className="lede">
                Our approach combines practical design, independent advice and knowledge sharing to deliver improvements that work for your business and the people within it.
              </p>
            }
          />
          <div className="cols-3">
            <div className="col stmt" {...reveal(0)}>
              <Label as="h3">Design</Label>
              <p className="muted">
                We assess existing processes and design practical improvements aligned with ITIL best practice. This may include workflows, service models, governance, roles and
                responsibilities, and opportunities for platform optimisation and automation.
              </p>
              <p className="muted">
                Our focus is on improvements that work for your business and the people who use them. We are independent of vendors and recommend the approach and technology that work
                best for your business.
              </p>
            </div>
            <div className="col stmt" {...reveal(STAGGER)}>
              <Label as="h3">Advise</Label>
              <p className="muted">
                We provide independent, practical advice to help you decide what needs to change, why it matters and how best to approach it. This includes prioritised recommendations,
                platform and technology options, implementation roadmaps, timescales, cost considerations and business cases.
              </p>
            </div>
            <div className="col stmt" {...reveal(2 * STAGGER)}>
              <Label as="h3">Empower</Label>
              <p className="muted">
                Sustainable improvement depends on people understanding and supporting change. We engage stakeholders, explain proposed improvements and share knowledge through
                practical guidance. Our aim is to give your teams the understanding and confidence to take ownership and sustain the changes.
              </p>
            </div>
          </div>
          <HandQuote before="We believe that technology enables change, but " underlined="people make it happen" after="." />
        </div>
      </Plate>

      <Plate theme="grey" id="why">
        <div className="wrap">
          <Opener
            heading="Why choose Ignova"
            ledes={
              <p className="lede">
                We offer practical expertise, straightforward advice and meaningful improvement. We focus on delivering realistic improvements rather than promises of perfection.
              </p>
            }
          />
          <div className="cols-3">
            {WHY.map((item, i) => (
              <div className="col stmt" key={item.label} {...reveal(i * STAGGER)}>
                <Label>{item.label}</Label>
                <h3>{item.heading}</h3>
                <p className="muted">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </Plate>

      <Plate theme="dark" className="end">
        <div className="wrap close">
          <h2 data-wipe="">
            <span className="w">What could your business do with fewer manual processes and more effective ways of working?</span>
          </h2>
          <p className="lede" {...reveal()}>
            You probably already know which processes take too much time, rely on too many people or never seem to run quite as smoothly as they should.
          </p>
          <p className="lede strong" {...reveal()}>
            {"Let's talk about making them better."}
          </p>
          <p className="lede" {...reveal()}>
            <Keep>A free, remote 30-minute consultation. No obligation. No sales push. Just a straightforward conversation about your business and how Ignova could help.</Keep>
          </p>
          <div className="actions">
            <Link className="btn primary big" href="/book/" data-forward>
              <span>
                <Keep>Book a free 30-minute consultation</Keep>
              </span>
            </Link>
            <Link className="btn secondary big on-dark" href="/contact/">
              Contact us
            </Link>
          </div>
          <p className="small">Remote consultations offered throughout the United Kingdom.</p>
        </div>
      </Plate>
    </main>
  );
}

/**
 * What we do: the four service areas, each named as its page is (08's title case, DEC-403 S7) and linked to it, with
 * 07's description and offerings (design 778ea2ee).
 */
const WHAT = [
  {
    heading: "ITSM Consultancy",
    href: "/services/itsm-consultancy/",
    text: "Practical IT service management consultancy focused on improving processes, service delivery and operational efficiency.",
    offerings: ["Process design and improvement", "Assessment and health checks", "Service desk implementation"],
  },
  {
    heading: "Employee Lifecycle Management",
    href: "/services/employee-lifecycle-management/",
    text: "Improve the management of the employee lifecycle, from joining the organisation to leaving and returning equipment.",
    offerings: ["Joiners", "Movers", "Leavers", "Equipment returns", "Full lifecycle"],
  },
  {
    heading: "Automation and Productivity",
    href: "/services/automation-and-productivity/",
    text: "Reduce manual work and make everyday processes easier to manage. We help you simplify how work gets done and make better use of the tools you already have.",
    offerings: ["Automation recommendations", "Workflow simplification", "Automation design and rollout", "Productivity tool optimisation", "Handover and ongoing improvement"],
  },
  {
    heading: "Leadership and Management",
    href: "/services/leadership-and-management/",
    text: "Support managers and leaders in developing effective teams, improving management practices and making informed business decisions.",
    offerings: ["Management coaching", "Culture assessment", "Business case generation"],
  },
];

/** The specialism: the four parts of the employee lifecycle, in 07's words (DEC-403; Movers without "ensure", F3). */
const JML = [
  {
    heading: "Joiners",
    text: "Design and improve processes for joiners to coordinate account creation, access, equipment and IT readiness. Establish clear responsibilities, hand-offs and timings so new starters have what they need from day one.",
  },
  {
    heading: "Movers",
    text: "Improve processes for managing changes in role, team or responsibilities. Access, permissions and equipment are reviewed, updated or removed as appropriate, with clear ownership and records.",
  },
  {
    heading: "Leavers",
    text: "Design and improve processes for leavers covering access removal, account closure, equipment recovery and outstanding actions. Establish clear deadlines, responsibilities and escalation routes to support a controlled exit.",
  },
  {
    heading: "Equipment returns",
    text: "Establish effective processes for tracking, recovering and recording company equipment. Define ownership, return methods, reminders and escalation for items that remain outstanding.",
  },
];

/** Why choose Ignova: three statements. */
const WHY = [
  {
    label: "Independent advice",
    heading: "Your business. Your tools. Your decisions.",
    text: "We don't push third-party platforms or vendors if they aren't needed. We look at what you already use and how it could work better, recommending alternatives only where there is a clear business need.",
  },
  {
    label: "People-focused",
    heading: "Technology and processes are only part of the answer.",
    text: "Technology can enable improvement, but people make it happen. We involve the people affected, share knowledge and help build understanding and ownership of new ways of working.",
  },
  {
    label: "Less administration, more control",
    heading: "Results you can see.",
    text: "Less manual administration and duplicated effort. Fewer missed activities and process failures. Better visibility, ownership and accountability. Improvements that people understand and continue to use.",
  },
];
