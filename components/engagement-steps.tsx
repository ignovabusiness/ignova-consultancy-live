import { Label, Opener, Plate, reveal } from "./plates";
import { Keep, keepTogether } from "./keep";

/** A stage; its cost is shown when a set gives one (on all of its stages, or none: DEC-403 C3). */
export type EngagementStep = { label: string; text: string; cost?: string };

/**
 * How we work with you: the four stages, in order, in the Founder's wording of 4 December 2026 (one description on every
 * page, the PM's ruling), with each stage's cost to the client from 07 (DEC-403 C3). The Services hub and Book show the
 * costs on every card; Home shows none (all or none per page).
 */
export const WORK_STEPS: readonly EngagementStep[] = [
  {
    label: "Engage",
    text: "Choose a time for a free 30-minute Teams consultation. Tell us what's happening and what you'd like to improve. If the conversation answers your question, we can leave it there.",
    cost: "Free",
  },
  {
    label: "Discover",
    text: "If a closer look would help, we'll offer a free one-hour discovery session to explore one piece of work. If you'd like to proceed, we'll send you a high-level Statement of Work within five working days of that session. It sets out the proposed scope, timings and estimated cost for you to review.",
    cost: "Free",
  },
  {
    label: "Delivery",
    text: "Once the Statement of Work is agreed and signed, we work with your team on the agreed activities. We keep you informed about progress and discuss any proposed changes to the scope with you.",
    cost: "As agreed in the Statement of Work",
  },
  {
    label: "Improvement",
    text: "At the end of the engagement, we summarise what we found, hand over the agreed work and set out any further improvements for you to consider.",
    cost: "Included",
  },
];

/**
 * The engagement steps as Home shows them ("How we work with you", design e7; shared by DEC-402): even white cards,
 * numbered, two by two from 768px and in a row from 1200px, arriving one after another. The numbers are decoration
 * (an ordered list already tells a screen reader the order). Styles: .steps-even in app/plates.css.
 */
export function EngagementSteps({ steps, stagger = 120 }: { steps: readonly EngagementStep[]; stagger?: number }) {
  return (
    <ol className="steps-even">
      {steps.map((step, i) => (
        <li className="step-card" key={step.label} {...reveal(i * stagger)}>
          <span className="step-num" aria-hidden="true">
            {i + 1}
          </span>
          <Label as="h3" square={false} className="small-label">
            {step.label}
          </Label>
          <p className="muted">{keepTogether(step.text)}</p>
          {step.cost && <p className="step-cost">Cost: {keepTogether(step.cost)}</p>}
        </li>
      ))}
    </ol>
  );
}

/** The hourly note's words (the Founder's wording of 4 December 2026; one description everywhere, the PM's ruling). */
export const HOURLY_TEXT =
  "If you need advice on a specific question or help with a small piece of work, consultancy is available by the hour. We agree the work and expected time with you before we start.";

/** The white strip after the steps: consultancy by the hour. */
export function HourlyNote({ text = HOURLY_TEXT }: { text?: string }) {
  return (
    <div className="hourly" {...reveal()}>
      <Label>Hourly consultancy</Label>
      <p className="muted">
        <Keep>{text}</Keep>
      </p>
    </div>
  );
}

/**
 * "How we work with you" as one chalk plate (Home, the Services hub and Book; DEC-402): the heading, the four steps and
 * the hourly note, the same words everywhere. Home passes the stages without their costs. A page may add a label above
 * the heading (the hub's "How it works").
 */
export function HowWeWork({ id, label, steps = WORK_STEPS, hourly = HOURLY_TEXT }: { id?: string; label?: string; steps?: readonly EngagementStep[]; hourly?: string }) {
  return (
    <Plate theme="chalk" id={id}>
      <div className="wrap">
        <Opener label={label} heading="How we work with you" />
        <EngagementSteps steps={steps} />
        <HourlyNote text={hourly} />
      </div>
    </Plate>
  );
}
