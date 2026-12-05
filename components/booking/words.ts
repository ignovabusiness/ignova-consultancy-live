import type { Question, QuestionKey } from "~/lib/booking-contract";

/**
 * The booking form's words (DEC-409), word for word from the design (a4697e4f, site/booking.py's T, and the Designer's
 * rulings of 5 December on optional and unknown questions; DEC-411/412, a01a772c, light/journey.py's W). Contractions are
 * allowed on this site (DEC-386).
 */
export const W = {
  fallbackHeading: "Online booking isn't available right now",
  /** The fallback's sentence; the email address is the mailto link (design a01a772c, (d): one wording for every cause). */
  fallbackWithMicrosoft: ["Email ", " and we'll send you a time, or book on Microsoft's page (it opens on Microsoft Bookings, in a new tab)."],
  fallbackEmailOnly: ["Email ", " and we'll send you a time."],
  fallbackEmail: "Email us for a time",
  fallbackMicrosoft: "Book on Microsoft's page",
  /** The fallback email's subject once a time was chosen (the UX Consultant's C5). */
  subject: (day: string, time: string) => `Booking request: ${day}, ${time}`,
  steps: ["Date and time", "About you", "Check and confirm"],
  headings: ["Choose a date and time", "About you and your organisation", "Check and confirm"],
  daysCaption: "The next 14 days. Crossed-out days have no free times.",
  today: "Today",
  noFreeTimes: "no free times",
  timesLegend: (day: string, zone: string) => `Times on ${day}, UK time (${zone})`,
  timesHint: "Each call is 30 minutes.",
  noTimes: (day: string) => `No free times on ${day}. Please choose another day.`,
  loading: (day: string) => `Checking free times for ${day}…`,
  pickDay: "Choose a day to see its free times.",
  checking: "Checking free times…",
  continue: "Continue",
  back: "Back",
  chooseTimeFirst: "Choose a time first",
  required: "Every answer is needed to make the booking.",
  optional: " (optional)",
  choose: "Choose…",
  summaryTitle: "Your booking",
  summaryEmpty: "Choose a day, then a time.",
  /** The card with the first free day preselected and no time yet (the PM). */
  summaryPickTime: "Choose a time.",
  changeTime: "Change date or time",
  edit: "Edit",
  where: "Over Microsoft Teams",
  length: "30 minutes",
  groups: { call: "The call", details: "Your details", organisation: "Your organisation", discuss: "What to discuss", other: "Other questions" },
  notAnswered: "Not answered",
  turnstileCaption: "A quick security check by Cloudflare may appear here.",
  confirm: "Confirm booking",
  booking: "Booking…",
  confirmNote: (email: string) => `Microsoft Bookings will send the confirmation, with the calendar invitation and the Teams link, to ${email}.`,
  formPrivacy: "Your name, work email and answers are held by Microsoft Bookings, in Ignova's own Microsoft 365, and used to run the call. The ",
  formPrivacyEnd: " says so in its own section.",
  bookedLabel: "Booked",
  bookedHeading: (day: string, time: string, end: string) => `You're booked: ${day}, ${time} to ${end} UK time`,
  bookedText: (email: string) =>
    `Microsoft Bookings is sending a confirmation to ${email}, with the calendar invitation and the Teams link. If it hasn't arrived in a few minutes, check your junk folder.`,
  bookedChange: (hello: string) => `To change or cancel, use the link in that email, or reply to it: it reaches ${hello}.`,
  bookedNext: "In the meantime",
  gone: "That time has just gone. Please choose another.",
  goneKept: "Your answers are saved.",
  /** The times were loaded more than two hours ago (the server's expired; DEC-412). */
  refreshed: "The free times have been refreshed",
  refreshedKept: "Please choose your time again. Your answers are saved.",
  turnstileFailed: "Please try again.",
  problem: "There is a problem",
  problemCount: (n: number) => (n === 1 ? "1 answer needs attention:" : `${n} answers need attention:`),
} as const;

/** The name and email fields, which Bookings holds outside its questions; then the questions, in Bookings' order. */
export const NAME_FIELD = { id: "name", label: "Name", autoComplete: "name", error: "Enter your name" } as const;
export const EMAIL_FIELD = {
  id: "email",
  label: "Email",
  hint: "Your work email address. Microsoft Bookings sends the confirmation to it.",
  autoComplete: "email",
  error: "Enter your work email address, like name@company.co.uk",
} as const;

/** Where a known question's answer sits on the check step. */
export type Group = "details" | "organisation" | "discuss";

/**
 * The design's words for each known question (its key, set by the booking function from Bookings' own question):
 * the label, the hint, the autocomplete token, its row on the check step and the message when it is missing or wrong.
 * A question with no key keeps Bookings' own text and the generic words below.
 */
export const KNOWN: Record<QuestionKey, { label: string; hint?: string; autoComplete?: string; row: string; group: Group; error: string }> = {
  organisation: { label: "Organisation name", autoComplete: "organization", row: "Organisation", group: "organisation", error: "Enter your organisation name" },
  sector: { label: "Sector", row: "Sector", group: "organisation", error: "Choose your sector" },
  size: { label: "Organisation size (employees)", row: "Size", group: "organisation", error: "Choose your organisation size" },
  department: { label: "Your department", row: "Department", group: "details", error: "Choose your department" },
  job_title: { label: "Your job title", autoComplete: "organization-title", row: "Job title", group: "details", error: "Enter your job title" },
  discuss: {
    label: "What would you like to discuss?",
    hint: "One example is enough: a process, a service or a question. Up to 1,000 characters.",
    row: "",
    group: "discuss",
    error: "Tell us what you would like to discuss",
  },
};

/** The generic error for a question the form does not know (the Designer, 5 December). */
export const unknownError = (q: Question) => (q.type === "choice" ? "Choose an answer" : "Answer this question");

/** A question's label as shown: the design's for a known one, else Bookings' own; " (optional)" when it is. */
export const questionLabel = (q: Question) => `${q.key ? KNOWN[q.key].label : q.label}${q.required ? "" : W.optional}`;

/** A question's error message. */
export const questionError = (q: Question) => (q.key ? KNOWN[q.key].error : unknownError(q));

/** "Up to 100" becomes "Up to 100 employees" in the check step's Size row, as the design shows. */
export const sizeText = (value: string) => (/employee/i.test(value) ? value : `${value} employees`);
