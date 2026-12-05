/**
 * The booking form's contract with its server function (DEC-409): the three addresses under /api/book, what each
 * answers, the error codes, and the validation rules. One file both sides import, so the form (Dev 2) and the function
 * (the Lead) cannot drift. The function enforces every rule; the form mirrors them only for a friendly message.
 *
 * Agreed with Dev 2 (5 December 2026):
 *  1. /slots answers all 14 days; a day with no times ([]) is shown as unavailable.
 *  2. /questions gives each question's id, label, type, whether it is required, its length limit and its choices, in
 *     Bookings' own order.
 *  3. A refused booking says why with one code; "invalid" names the fields, never their values.
 *  4. A booking answers with its reference and the time it booked.
 *  5. "not_configured" (the preview, no secret) and "unavailable" both mean: show the email fallback.
 *  6. The Turnstile site key is a build setting; with none the page shows the fallback and never loads the form.
 *
 * DEC-412 (6 December 2026; platform plan part 8): when Turnstile cannot load, the form books without it (the "basic
 * path"). /slots also gives a signed form token; the booking sends it back, with the hidden field `leaveBlank` empty.
 * A booking WITH a Turnstile token must pass Cloudflare's check (a failure never falls back). A booking WITHOUT one
 * takes the basic path: the form token must be valid, unused and at least MIN_FILL_MS old, and lower daily limits apply.
 */

export const BOOKING_API = {
  slots: "/api/book/slots",
  questions: "/api/book/questions",
  book: "/api/book",
} as const;

/** How many days /slots answers, starting at `from`. */
export const BOOKING_DAYS = 14;
/** Every booking is 30 minutes. */
export const SLOT_MINUTES = 30;
/** The function refuses a POST body over this many bytes. */
export const MAX_BODY_BYTES = 8 * 1024;
/** The form gives up on any call after this long and shows the fallback (the function's own Microsoft limit is 8 s). */
export const CLIENT_TIMEOUT_MS = 10_000;
/** DEC-412: the basic path's minimum time from the form token's issue to the booking (measured by the server). */
export const MIN_FILL_MS = 15_000;
/** DEC-412: a form token is refused after this long; the form reloads the times, which gives a new one. */
export const FORM_TOKEN_MAX_AGE_MS = 2 * 60 * 60_000;
/** DEC-412: the form treats Turnstile as blocked if it has given no token after this long (or failed to load). */
export const TURNSTILE_GIVE_UP_MS = 10_000;
/** UK time, for every label. */
export const UK_TIME_ZONE = "Europe/London";

/** One bookable start. `start` is ISO 8601 with its UK offset ("2026-12-11T10:00:00+00:00"); `label` is "10:00". */
export type Slot = { start: string; label: string };
/** One day of the 14. `date` is "2026-12-11"; `label` is "Friday 11 December"; `times` is [] on a day that is off. */
export type SlotDay = { date: string; label: string; times: Slot[] };
/** GET /api/book/slots?from=YYYY-MM-DD → 200. `formToken` is opaque to the form: keep it in memory, send it back. */
export type SlotsResponse = { days: SlotDay[]; formToken: string };

/**
 * The meaning of a question the design knows, so the form can give it the design's own words, hint, error, group and
 * autocomplete without knowing Bookings' ids. The function sets it by matching the question's text in Bookings at run
 * time. A question with no key (one added later in Bookings) still works: the form shows its label with a generic
 * hint and error, in an "Other questions" group after the known ones (the Designer's words).
 */
export const QUESTION_KEYS = ["organisation", "job_title", "sector", "size", "department", "discuss"] as const;
export type QuestionKey = (typeof QUESTION_KEYS)[number];

/**
 * A booking question, as Bookings holds it. `choices` is present (and non-empty) only when `type` is "choice".
 * `multiline` is true for a text question answered in a text area (line breaks allowed); false for a single line, and
 * always false for a choice. Bookings' own question types do not say, so the function decides and the form follows.
 */
export type Question = {
  id: string;
  key?: QuestionKey;
  label: string;
  type: "text" | "choice";
  required: boolean;
  maxLength: number;
  multiline: boolean;
  choices?: string[];
};
/** GET /api/book/questions → 200. */
export type QuestionsResponse = { questions: Question[] };

/**
 * POST /api/book: the body. `answers` is keyed by question id; every value is a string.
 * `turnstileToken` is left out when Turnstile could not load (the basic path). `formToken` is the latest one /slots
 * gave. `leaveBlank` is the hidden field's value, sent as typed: people never see it, so it is "" for them.
 */
export type BookingRequest = {
  start: string;
  name: string;
  email: string;
  answers: Record<string, string>;
  turnstileToken?: string;
  formToken: string;
  leaveBlank: string;
};
/** POST /api/book → 201. `label` is "Friday 11 December, 10:00 UK time". */
export type BookingResponse = { reference: string; start: string; label: string };

/**
 * Every refusal, from any of the three addresses, is { code } (and "invalid" adds `fields`).
 *  - slot_taken (409): the time has just gone; reload the times, keep the answers.
 *  - turnstile_failed (403): reset the widget, "Please try again".
 *  - invalid (400): `fields` names the field ids ("name", "email", "start", "turnstileToken", or a question id).
 *  - rate_limited (429): too many attempts; show the fallback.
 *  - unavailable (502/503/504): Microsoft or Turnstile did not answer in time; show the fallback.
 *  - not_configured (503): the function has no settings (the preview); show the fallback.
 *  - expired (410, DEC-412): the form token is missing, altered, too old or used; reload the times (a new token), keep
 *    the answers, say "The free times have been refreshed".
 *  - too_fast (425, DEC-412): sent sooner than MIN_FILL_MS after the token; `retryAfter` says how many seconds to wait.
 *    The form waits that long and sends the same booking again by itself, still showing "Booking…".
 *  - check_failed (403, DEC-412): the hidden field was filled in; show the fallback. Never show "Booked".
 */
export type ErrorCode =
  | "slot_taken" | "turnstile_failed" | "invalid" | "rate_limited" | "unavailable" | "not_configured"
  | "expired" | "too_fast" | "check_failed";
export type BookingError = { code: ErrorCode; fields?: string[]; retryAfter?: number };

export const ERROR_STATUS: Record<ErrorCode, number> = {
  slot_taken: 409,
  turnstile_failed: 403,
  invalid: 400,
  rate_limited: 429,
  unavailable: 503,
  not_configured: 503,
  expired: 410,
  too_fast: 425,
  check_failed: 403,
};

/** The codes after which the form gives way to the email fallback. */
export const FALLBACK_CODES: readonly ErrorCode[] = ["rate_limited", "unavailable", "not_configured", "check_failed"];
export const showsFallback = (code: ErrorCode) => FALLBACK_CODES.includes(code);

export const NAME_MAX = 100;
export const EMAIL_MAX = 254;
// Control characters (C0, DEL, C1) are refused everywhere, except line breaks in a multi-line answer.
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;
const CONTROL_EXCEPT_LINES = /[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f-\u009f]/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/;
const FIELDS = ["start", "name", "email", "answers", "turnstileToken", "formToken", "leaveBlank"] as const;
/** The longest form token the function issues is about 100 characters; anything over this is refused. */
const FORM_TOKEN_MAX = 512;

/**
 * Checks a booking body against the questions. Returns the ids of the fields that fail (an empty list means it passes).
 * It does not check that `start` is still free: the function recomputes the day's times itself at booking time.
 * Anything not in the contract (an unknown field, an answer to an unknown question, a non-string) fails.
 */
export function invalidFields(body: unknown, questions: Question[]): string[] {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return ["body"];
  const b = body as Record<string, unknown>;
  const bad = new Set<string>();
  for (const key of Object.keys(b)) if (!(FIELDS as readonly string[]).includes(key)) bad.add("body");

  if (typeof b.start !== "string" || !ISO_WITH_OFFSET.test(b.start) || Number.isNaN(Date.parse(b.start))) bad.add("start");
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (!name || name.length > NAME_MAX || CONTROL.test(name)) bad.add("name");
  const email = typeof b.email === "string" ? b.email.trim() : "";
  if (!email || email.length > EMAIL_MAX || !EMAIL.test(email) || CONTROL.test(email)) bad.add("email");
  if (b.turnstileToken !== undefined && (typeof b.turnstileToken !== "string" || !b.turnstileToken || b.turnstileToken.length > 2048)) bad.add("turnstileToken");
  // A missing or malformed form token is not a field error: the function answers `expired` and the form reloads.
  if (b.formToken !== undefined && (typeof b.formToken !== "string" || b.formToken.length > FORM_TOKEN_MAX)) bad.add("body");
  if (typeof b.leaveBlank !== "string" || b.leaveBlank.length > 1000) bad.add("body");

  const answers = b.answers;
  if (typeof answers !== "object" || answers === null || Array.isArray(answers)) {
    bad.add("answers");
  } else {
    const a = answers as Record<string, unknown>;
    const known = new Set(questions.map((q) => q.id));
    for (const key of Object.keys(a)) if (!known.has(key)) bad.add("answers");
    for (const q of questions) {
      const raw = a[q.id];
      if (raw !== undefined && typeof raw !== "string") { bad.add(q.id); continue; }
      const value = (raw ?? "").trim();
      if (!value) { if (q.required) bad.add(q.id); continue; }
      if (q.type === "choice") { if (!q.choices?.includes(value)) bad.add(q.id); continue; }
      if (value.length > q.maxLength || (q.multiline ? CONTROL_EXCEPT_LINES : CONTROL).test(value)) bad.add(q.id);
    }
  }
  return [...bad];
}

const dayLabel = new Intl.DateTimeFormat("en-GB", { timeZone: UK_TIME_ZONE, weekday: "long", day: "numeric", month: "long" });
const timeLabel = new Intl.DateTimeFormat("en-GB", { timeZone: UK_TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "Friday 11 December" for an instant, in UK time. */
export const ukDayLabel = (instant: Date) => dayLabel.format(instant).replace(",", "");
/** "10:00" for an instant, in UK time. */
export const ukTimeLabel = (instant: Date) => timeLabel.format(instant);
/** "Friday 11 December, 10:00 UK time": the success line's time. */
export const ukBookingLabel = (instant: Date) => `${ukDayLabel(instant)}, ${ukTimeLabel(instant)} UK time`;

/** "+00:00" or "+01:00": the UK offset at an instant. */
export function ukOffset(instant: Date): string {
  const part = new Intl.DateTimeFormat("en-GB", { timeZone: UK_TIME_ZONE, timeZoneName: "longOffset" })
    .formatToParts(instant)
    .find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const m = /GMT([+-]\d{2}):?(\d{2})?/.exec(part);
  return m ? `${m[1]}:${m[2] ?? "00"}` : "+00:00";
}

/** The instant of a UK wall-clock time on a date ("2026-12-10", 10, 0), in GMT or BST as that date has. */
export function ukInstant(date: string, hour: number, minute: number): Date {
  const guess = new Date(`${date}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00Z`);
  const offsetHours = Number(ukOffset(guess).slice(0, 3));
  return new Date(guess.getTime() - offsetHours * 3_600_000);
}

/** An instant as ISO 8601 in UK local time with its offset: "2026-12-11T10:00:00+00:00". */
export function ukIso(instant: Date): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: UK_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    }).formatToParts(instant).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${ukOffset(instant)}`;
}
