/**
 * A fake of the booking function (DEC-409), for the form's unit and browser tests only: it answers the three addresses
 * in lib/booking-contract.ts exactly as the real function will, with no network and no Microsoft. It never ships in a
 * page: only tests and the e2e fake server import it. Its questions and choices are stand-ins shaped like the real
 * Bookings page; the real ones come from Bookings at run time.
 *
 * Scenarios, so every state of the form can be tested:
 *  - "ok": weekdays 09:00 to 16:30 UK time are free, weekends off; bookings succeed.
 *  - "slot_taken" | "turnstile_failed" | "rate_limited" | "unavailable": POST /api/book refuses with that code.
 *  - "invalid": POST /api/book refuses with "invalid" when the contract's own check fails (as the real function does);
 *    this is also how "ok" behaves for a bad body.
 *  - "not_configured": every address answers 503 not_configured (the preview).
 *  - "no_times": every day is off.
 *  - DEC-412: "expired" refuses the booking once with `expired` (then books); "too_fast" refuses once with `too_fast`
 *    and retryAfter 1 (then books); "check_failed" always refuses with `check_failed`. In every scenario a filled-in
 *    `leaveBlank` is `check_failed` and a basic-path booking (no Turnstile token) without a form token is `expired`, as in
 *    the real function.
 */
import {
  BOOKING_API, BOOKING_DAYS, ERROR_STATUS, SLOT_MINUTES, invalidFields, ukBookingLabel, ukDayLabel, ukInstant, ukIso, ukTimeLabel,
  type BookingError, type ErrorCode, type Question, type SlotDay,
} from "./booking-contract.ts";

export type FakeScenario =
  | "ok" | "slot_taken" | "turnstile_failed" | "rate_limited" | "unavailable" | "not_configured" | "no_times"
  | "expired" | "too_fast" | "check_failed";

export const FAKE_QUESTIONS: Question[] = [
  { id: "q-organisation", key: "organisation", label: "Organisation name", type: "text", required: true, maxLength: 100, multiline: false },
  { id: "q-job-title", key: "job_title", label: "Job title", type: "text", required: true, maxLength: 100, multiline: false },
  { id: "q-sector", key: "sector", label: "Sector", type: "choice", required: true, maxLength: 100, multiline: false, choices: ["Public sector", "Private sector", "Charity or not-for-profit"] },
  { id: "q-size", key: "size", label: "Organisation size", type: "choice", required: true, maxLength: 100, multiline: false, choices: ["1 to 49", "50 to 249", "250 to 999", "1,000 or more"] },
  { id: "q-department", key: "department", label: "Department", type: "choice", required: false, maxLength: 100, multiline: false, choices: ["Technology", "Operations", "Finance", "Other"] },
  { id: "q-discuss", key: "discuss", label: "What would you like to discuss?", type: "text", required: true, maxLength: 1000, multiline: true },
];

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const refuse = (code: ErrorCode, fields?: string[]) => json(ERROR_STATUS[code], fields ? { code, fields } : ({ code } satisfies BookingError));

/** The 14 days from `from` (YYYY-MM-DD): weekdays 09:00 to 16:30 UK time, weekends off, nothing before `now`. */
export function fakeDays(from: string, now: Date, scenario: FakeScenario = "ok"): SlotDay[] {
  const days: SlotDay[] = [];
  const first = new Date(`${from}T12:00:00Z`);
  for (let i = 0; i < BOOKING_DAYS; i++) {
    const noon = new Date(first.getTime() + i * 86_400_000);
    const date = noon.toISOString().slice(0, 10);
    const weekday = noon.getUTCDay();
    const times = [];
    if (scenario !== "no_times" && weekday !== 0 && weekday !== 6) {
      for (let m = 9 * 60; m + SLOT_MINUTES <= 17 * 60; m += SLOT_MINUTES) {
        const at = ukInstant(date, Math.floor(m / 60), m % 60);
        if (at > now) times.push({ start: ukIso(at), label: ukTimeLabel(at) });
      }
    }
    days.push({ date, label: ukDayLabel(noon), times });
  }
  return days;
}

/**
 * A fetch handler for the fake: give it a Request, get the real function's Response. `now` fixes the clock so tests
 * are repeatable. Anything outside /api/book answers 404.
 */
export function createFakeBookingApi(scenario: FakeScenario = "ok", now: () => Date = () => new Date()) {
  let counter = 0;
  let tokens = 0;
  let refusedOnce = false;
  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const isBookingAddress = url.pathname === BOOKING_API.book || url.pathname.startsWith(`${BOOKING_API.book}/`);
    if (!isBookingAddress) return new Response("Not found", { status: 404 });
    if (scenario === "not_configured") return refuse("not_configured");

    if (url.pathname === BOOKING_API.slots && request.method === "GET") {
      const from = url.searchParams.get("from") ?? "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || Number.isNaN(Date.parse(from))) return refuse("invalid", ["from"]);
      if (scenario === "unavailable") return refuse("unavailable");
      tokens += 1;
      return json(200, { days: fakeDays(from, now(), scenario), formToken: `FAKE-FORM-${tokens}` });
    }
    if (url.pathname === BOOKING_API.questions && request.method === "GET") {
      if (scenario === "unavailable") return refuse("unavailable");
      return json(200, { questions: FAKE_QUESTIONS });
    }
    if (url.pathname === BOOKING_API.book && request.method === "POST") {
      const text = await request.text();
      let body: unknown;
      try { body = JSON.parse(text); } catch { return refuse("invalid", ["body"]); }
      const fields = invalidFields(body, FAKE_QUESTIONS);
      if (fields.length) return refuse("invalid", fields);
      const b = body as { leaveBlank: string; formToken?: string; turnstileToken?: string };
      if (b.leaveBlank !== "" || scenario === "check_failed") return refuse("check_failed");
      if (b.turnstileToken === undefined && !b.formToken) return refuse("expired");
      if ((scenario === "expired" || scenario === "too_fast") && !refusedOnce) {
        refusedOnce = true;
        return scenario === "expired" ? refuse("expired") : json(ERROR_STATUS.too_fast, { code: "too_fast", retryAfter: 1 } satisfies BookingError);
      }
      if (scenario === "turnstile_failed" || scenario === "rate_limited" || scenario === "unavailable" || scenario === "slot_taken") return refuse(scenario);
      const start = new Date((body as { start: string }).start);
      const offered = fakeDays(ukIso(start).slice(0, 10), now()).flatMap((d) => d.times).some((t) => Date.parse(t.start) === start.getTime());
      if (!offered) return refuse("slot_taken");
      counter += 1;
      return json(201, { reference: `FAKE-${String(counter).padStart(4, "0")}`, start: ukIso(start), label: ukBookingLabel(start) });
    }
    return new Response("Method not allowed", { status: 405 });
  };
}
