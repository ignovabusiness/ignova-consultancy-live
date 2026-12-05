/**
 * The booking rehearsal harness (DEC-409; the PM, 5 December 2026): the test copy on port 3002 runs the REAL booking
 * function (functions/_lib/booking.ts) end to end, against a fake Microsoft Graph that lives here, in the harness,
 * never in functions/. Everything else is real: the function's validation, slot rules, Turnstile check (Cloudflare's
 * real siteverify, with Cloudflare's published test secrets), the daily caps (an in-memory store standing in for KV),
 * the settings check and every error path. Only scripts/serve.mjs uses this, and only with BOOKING_HARNESS set.
 * Cloudflare never runs serve.mjs, so none of this reaches production.
 *
 * BOOKING_HARNESS modes:
 *  - "ok": the fake Graph answers; Turnstile passes (test secret 1x…AA).
 *  - "turnstile_fails": Turnstile refuses every token (test secret 2x…AA).
 *  - "graph_down": Microsoft answers 503 to everything.
 *  - "conflict": Microsoft refuses every new appointment with 409.
 *  - "not_configured": no settings at all, as on the preview.
 *  - "no_times": Microsoft has no free time at all, so every day is off.
 *  - "slow": Microsoft's free-time answer takes 4 seconds, so the form's loading message can be seen.
 *  - "verify_down" (DEC-412): Cloudflare's Turnstile check answers 503, so a booking with a token takes the basic path.
 */

export const MODES = ["ok", "turnstile_fails", "graph_down", "conflict", "not_configured", "no_times", "slow", "verify_down"];

// Cloudflare's documented Turnstile test secrets: public, for testing only.
const TURNSTILE_PASS = "1x0000000000000000000000000000000AA";
const TURNSTILE_FAIL = "2x0000000000000000000000000000000AA";
// A made-up tenant, app and Bookings page: nothing real.
const BUSINESS = "booking-rehearsal@example.test";
const TENANT = "00000000-0000-4000-8000-000000000001";
const CLIENT = "00000000-0000-4000-8000-000000000002";

/** An in-memory stand-in for the KV namespace the caps use. */
function memoryStore() {
  const map = new Map();
  return {
    async get(key) {
      const hit = map.get(key);
      return hit && hit.until > Date.now() ? hit.value : null;
    },
    async put(key, value, options = {}) {
      map.set(key, { value, until: Date.now() + (options.expirationTtl ?? 86_400) * 1000 });
    },
  };
}

/** The settings the function reads, as the Founder will set them in Cloudflare, with harmless values. */
export function harnessEnv(mode) {
  if (mode === "not_configured") return {};
  return {
    BOOKING_TENANT_ID: TENANT,
    BOOKING_CLIENT_ID: CLIENT,
    BOOKING_CLIENT_SECRET: "rehearsal-secret-not-real",
    BOOKING_BUSINESS_ID: BUSINESS,
    TURNSTILE_SECRET_KEY: mode === "turnstile_fails" ? TURNSTILE_FAIL : TURNSTILE_PASS,
    BOOKING_CAPS_KEY: "rehearsal-caps-key-not-real",
    BOOKING_CAPS: memoryStore(),
  };
}

// The live Bookings page's questions, in its order (GET https://ignova.co.uk/api/book/questions, 6 December 2026; the
// PM asked for 3002 to match live). Ids are the harness's own.
const QUESTIONS = [
  { id: "rq-discuss", displayName: "What would you like to discuss?", answerInputType: "text", answerOptions: [], required: true },
  { id: "rq-job-title", displayName: "Job title", answerInputType: "text", answerOptions: [], required: true },
  { id: "rq-department", displayName: "Department", answerInputType: "radioButton", answerOptions: ["Finance", "Human Resources", "Information Technology", "Operations", "Facilities", "Leadership", "Other"], required: true },
  { id: "rq-size", displayName: "Industry size", answerInputType: "radioButton", answerOptions: ["Up to 100 employees", "101 - 500 employees", "501 - 1000 employees", "Over 1000 employees"], required: true },
  { id: "rq-sector", displayName: "Sector", answerInputType: "radioButton", answerOptions: ["Charity", "Construction and property", "Education", "Financial services", "Healthcare", "Hospitality", "Manufacturing", "Professional services", "Public sector", "Retail", "Technology", "Transport and logistics", "Other"], required: true },
  { id: "rq-organisation", displayName: "Organisation name", answerInputType: "text", answerOptions: [], required: true },
];

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
// As in Microsoft's Bookings examples: seven decimal places and a trailing Z.
const utcParts = (ms) => ({ dateTime: new Date(ms).toISOString().replace("Z", "0000Z"), timeZone: "UTC" });
const toMs = (t) => Date.parse(`${t.dateTime.slice(0, 19)}Z`);

/**
 * A fake Microsoft (sign-in and Graph Bookings) as a fetch: shapes from Microsoft's documentation. Weekdays 09:00 to
 * 17:00 UK time are free; appointments made here are kept in memory, so a booked time disappears from the list.
 * Any other address (Cloudflare's Turnstile check) goes to the real network.
 */
export function fakeMicrosoft(mode, realFetch = fetch) {
  const appointments = [];
  const base = `https://graph.microsoft.com/v1.0/solutions/bookingBusinesses/${encodeURIComponent(BUSINESS)}`;
  const weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday"].map((day) => ({ day, timeSlots: [{ startTime: "09:00:00.0000000", endTime: "17:00:00.0000000" }] }));
  return async (input, init = {}) => {
    const url = String(input);
    const method = init.method ?? "GET";
    if (url.startsWith("https://login.microsoftonline.com/")) {
      if (!url.includes(TENANT)) return json(400, { error: "invalid_tenant" });
      return json(200, { access_token: "rehearsal-token", expires_in: 3600, token_type: "Bearer" });
    }
    if (mode === "verify_down" && url.startsWith("https://challenges.cloudflare.com/turnstile/v0/siteverify")) return json(503, {});
    if (!url.startsWith("https://graph.microsoft.com/")) return realFetch(input, init);
    if (mode === "graph_down") return json(503, { error: { code: "ServiceUnavailable", message: "Rehearsal: Microsoft is down." } });
    if (!url.startsWith(base)) return json(404, { error: { code: "ErrorItemNotFound" } });
    const path = url.slice(base.length);
    if (path === "") return json(200, { id: BUSINESS, displayName: "Rehearsal", businessHours: weekdays, schedulingPolicy: { timeSlotInterval: "PT30M", minimumLeadTime: "PT2H", maximumAdvance: "P60D", allowStaffSelection: false } });
    if (path === "/services") {
      return json(200, { value: [{ id: "rs-1", displayName: "Free 30-minute consultation", isHiddenFromCustomers: false, defaultDuration: "PT30M", preBuffer: "PT0S", postBuffer: "PT0S", schedulingPolicy: null, staffMemberIds: ["rstaff-1"], customQuestions: QUESTIONS.map((q) => ({ questionId: q.id, isRequired: q.required })) }] });
    }
    if (path === "/customQuestions") return json(200, { value: QUESTIONS.map((q) => ({ id: q.id, displayName: q.displayName, answerInputType: q.answerInputType, answerOptions: q.answerOptions })) });
    if (path === "/getStaffAvailability" && method === "POST") {
      if (mode === "slow") await new Promise((r) => setTimeout(r, 4000));
      const { startDateTime, endDateTime } = JSON.parse(String(init.body));
      const items = [];
      for (let t = toMs(startDateTime); t < toMs(endDateTime); t += 86_400_000) {
        const date = new Date(t + 12 * 3_600_000).toISOString().slice(0, 10);
        items.push({ status: "available", startDateTime: { dateTime: `${date}T09:00:00.0000000`, timeZone: "GMT Standard Time" }, endDateTime: { dateTime: `${date}T17:00:00.0000000`, timeZone: "GMT Standard Time" } });
      }
      return json(200, { value: [{ staffId: "rstaff-1", availabilityItems: mode === "no_times" ? [] : items }] });
    }
    if (path.startsWith("/calendarView?")) return json(200, { value: appointments });
    if (path === "/appointments" && method === "POST") {
      if (mode === "conflict") return json(409, { error: { code: "Conflict", message: "Rehearsal: the time is taken." } });
      const body = JSON.parse(String(init.body));
      const appointment = { id: `rehearsal-${appointments.length + 1}-${Date.now()}`, staffMemberIds: body.staffMemberIds, startDateTime: utcParts(toMs(body.startDateTime)), endDateTime: utcParts(toMs(body.endDateTime)), preBuffer: "PT0S", postBuffer: "PT0S", joinWebUrl: "https://teams.example.test/rehearsal" };
      appointments.push(appointment);
      return json(201, appointment);
    }
    return json(404, { error: { code: "ErrorItemNotFound" } });
  };
}
