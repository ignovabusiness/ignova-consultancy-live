import type { Metadata } from "next";
import Link from "next/link";
import { HowWeWork, WORK_STEPS } from "~/components/engagement-steps";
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
 * Home, in the Founder's own wording of 4 December 2026 (project/design/consultancy-home/HOME-WORDING-FOUNDER-2026-12-04.md
 * in the platform repository), word for word, with the PM's one change ("more than 10 years", 04 Tone of Voice).
 * Apostrophes are typed straight, as everywhere on the site; the Founder's contractions are kept (DEC-386). The layout
 * is design e7 (DEC-400; round 7's page, e6, which round 8 left unchanged for Home): a dark hero, then full-width plates.
 * Labels are typed in sentence case and shown in capitals by the stylesheet, so screen readers read them as words.
 * Styles: app/plates.css (shared) and app/home.css (Home's own layout); pieces: components/plates.tsx.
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
              {"Ignova is an independent IT Service Management (ITSM) consultancy for small and medium-sized businesses across the UK. We help you reduce manual work, make better use of the tools you already have and agree who's responsible when work passes between teams."}
            </p>
            <p className="lede">Our specialism is employee lifecycle management, from getting a new starter ready for day one to recovering equipment when someone leaves.</p>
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
            <p className="note">{"A conversation over Teams about one thing you'd like to improve. No obligation."}</p>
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
              <p className="lede">
                A request sits in a queue because two teams each think the other owns it. A manager updates a spreadsheet, then enters the same details into a service management
                platform. We work with the people doing those jobs to understand where the extra work comes from and how to make the process simpler.
              </p>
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
            heading="From new hire to final equipment return"
            ledes={
              <p className="lede">
                {"A new starter needs a laptop and the right access on their first day. When they change role, some of that access may need to change too. When they leave, someone needs to close their accounts and check their equipment comes back. We help HR, IT and line managers connect those steps so each action has an owner and everyone can see what's outstanding."}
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
          <div className="actions jml-more" {...reveal()}>
            <Link className="btn secondary" href="/services/employee-lifecycle-management/">
              Explore Employee Lifecycle Management
            </Link>
          </div>
        </div>
      </Plate>

      <HowWeWork id="work" steps={WORK_STEPS.map(({ label, text }) => ({ label, text }))} />

      <Plate theme="white" id="do">
        <div className="wrap">
          <Opener heading="How we help your team make a change" />
          <div className="cols-3">
            {HOW.map((item, i) => (
              <div className="col stmt" key={item.label} {...reveal(i * STAGGER)}>
                <Label as="h3">{item.label}</Label>
                <p className="muted">{item.text}</p>
              </div>
            ))}
          </div>
          <HandQuote before="We believe that technology enables change, but " underlined="people make it happen" after="." />
        </div>
      </Plate>

      <Plate theme="grey" id="why">
        <div className="wrap">
          <Opener heading="Why choose Ignova?" />
          <div className="cols-3">
            {WHY.map((item, i) => (
              <div className="col stmt" key={item.heading} {...reveal(i * STAGGER)}>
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
            <span className="w">Which process takes more chasing than it should?</span>
          </h2>
          <p className="lede" {...reveal()}>
            <Keep>
              {"Perhaps it's the laptop that hasn't come back, the approval sitting in someone's inbox or the request that keeps moving between teams. Bring one example to a free 30-minute Teams call. We'll talk through what happens today and where a change might help."}
            </Keep>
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
          <p className="small">We work remotely with businesses throughout the UK.</p>
        </div>
      </Plate>
    </main>
  );
}

/** What we do: the four service areas, each named as its page is (DEC-403 S7) and linked to it. */
const WHAT = [
  {
    heading: "ITSM Consultancy",
    href: "/services/itsm-consultancy/",
    text: "Understand how your IT services run today and decide what to improve first. We review existing services, redesign processes and help teams set up or improve their service desk.",
  },
  {
    heading: "Employee Lifecycle Management",
    href: "/services/employee-lifecycle-management/",
    text: "Connect HR, IT and line managers so they know what needs to happen when someone joins, changes role or leaves, including who follows up on equipment returns.",
  },
  {
    heading: "Automation and Productivity",
    href: "/services/automation-and-productivity/",
    text: "Reduce time spent copying information, routing requests and chasing approvals. We help you simplify the work, then design and test automations for the steps that need them.",
  },
  {
    heading: "Leadership and Management",
    href: "/services/leadership-and-management/",
    text: "Give managers practical support with the challenges their teams face. We offer management coaching, assess how people work together and help build business cases for proposed changes.",
  },
];

/** The specialism: the four parts of the employee lifecycle. */
const JML = [
  {
    heading: "Joiners",
    text: "Work back from the start date. Agree who requests equipment and access, who approves them and who checks everything is ready for the new starter.",
  },
  {
    heading: "Movers",
    text: "When someone changes role, review what they need to gain, keep or give up. Agree who will make the changes and check they're complete.",
  },
  {
    heading: "Leavers",
    text: "Agree when accounts should close and access should end. Record what's been done and who will follow up on anything still open.",
  },
  {
    heading: "Equipment returns",
    text: "Confirm what needs to come back and give the employee a practical way to return it. Agree who will follow up if collection falls through and who will confirm the equipment has arrived.",
  },
];

/** How we help your team make a change: Design, Advise and Empower. */
const HOW = [
  {
    label: "Design",
    text: "We ask the people doing the work to walk us through a recent example. Where did the request start? Who picked it up? Where did it wait? Together, we work out which steps need to change and who should own them.",
  },
  {
    label: "Advise",
    text: "We explain what we'd change first, why it matters and what it would take. Where there's more than one sensible option, we set out the costs, effort and trade-offs so you can decide.",
  },
  {
    label: "Empower",
    text: "We involve the people who'll use the new process and give them practical guidance on running it. Your team should know who looks after it, what to do when something goes wrong and how to adjust it as the business changes.",
  },
];

/** Why choose Ignova? Three statements. */
const WHY = [
  {
    heading: "Independent advice",
    text: "We start with the tools you already use. If a different platform would serve your business better, we explain why. Our advice is independent of software vendors.",
  },
  {
    heading: "Experience across IT and operations",
    text: "Ignova draws on more than 10 years of professional experience in IT service management, IT operations and strategic delivery across multi-site and remote organisations.",
  },
  {
    heading: "An approach that fits your business",
    text: "A process has to work with the people, time and tools you have. We distinguish changes your team can make now from improvements that need more planning or investment.",
  },
];
