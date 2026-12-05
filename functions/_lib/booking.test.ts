import { beforeEach, describe, expect, it } from "vitest";
import { CAPS, GRAPH, TURNSTILE_VERIFY, graphTime, handleBook, handleQuestions, handleSlots, questionsFrom, resetCaches, type CapStore, type Env, type LogLine } from "./booking";
import { durationMs, hoursFrom, offeredStarts, toDays, type Rules } from "./booking-slots";

// A fake Microsoft Graph and Turnstile, built from the shapes in Microsoft's and Cloudflare's documentation.
const BUSINESS = "IgnovaFree30minuteConsultation@ignova.co.uk";
const BASE = `${GRAPH}/solutions/bookingBusinesses/${encodeURIComponent(BUSINESS)}`;
const NOW = new Date("2026-12-07T08:00:00Z"); // Monday 7 December 2026, 08:00 UK time
const SECRET = "client-secret-value-never-logged";

const weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday"].map((day) => ({ day, timeSlots: [{ startTime: "09:00:00.0000000", endTime: "17:00:00.0000000" }] }));
const SERVICE = {
  id: "svc-1", displayName: "Free 30-minute consultation", isHiddenFromCustomers: false, defaultDuration: "PT30M", preBuffer: "PT0S", postBuffer: "PT0S",
  schedulingPolicy: null, staffMemberIds: ["staff-1"],
  customQuestions: [
    { questionId: "cq-org", isRequired: true }, { questionId: "cq-title", isRequired: true }, { questionId: "cq-sector", isRequired: true },
    { questionId: "cq-size", isRequired: true }, { questionId: "cq-dept", isRequired: false }, { questionId: "cq-discuss", isRequired: true },
  ],
};
const CUSTOM = [
  { id: "cq-org", displayName: "Organisation name", answerInputType: "text", answerOptions: [] },
  { id: "cq-title", displayName: "Job title", answerInputType: "text", answerOptions: [] },
  { id: "cq-sector", displayName: "Sector", answerInputType: "radioButton", answerOptions: ["Public sector", "Private sector"] },
  { id: "cq-size", displayName: "Organisation size", answerInputType: "radioButton", answerOptions: ["1 to 49", "50 or more"] },
  { id: "cq-dept", displayName: "Department", answerInputType: "radioButton", answerOptions: ["Technology", "Other"] },
  { id: "cq-discuss", displayName: "What would you like to discuss?", answerInputType: "text", answerOptions: [] },
];

type Call = { url: string; method: string; body: string };

function world(opts: { turnstile?: boolean; createStatus?: number; graphDown?: boolean; busyAt?: string } = {}) {
  const calls: Call[] = [];
  const fetchFake = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body = init?.body instanceof URLSearchParams ? init.body.toString() : typeof init?.body === "string" ? init.body : "";
    calls.push({ url, method, body });
    const json = (status: number, b: unknown) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
    if (url.startsWith("https://login.microsoftonline.com/")) return json(200, { access_token: "graph-token", expires_in: 3600 });
    if (url === TURNSTILE_VERIFY) return json(200, { success: opts.turnstile ?? true });
    if (opts.graphDown) return json(503, { error: { code: "ServiceUnavailable" } });
    if (url === BASE) return json(200, { id: BUSINESS, businessHours: weekdays, schedulingPolicy: { timeSlotInterval: "PT30M", minimumLeadTime: "PT1H", maximumAdvance: "P60D" } });
    if (url === `${BASE}/services`) return json(200, { value: [SERVICE] });
    if (url === `${BASE}/customQuestions`) return json(200, { value: CUSTOM });
    if (url === `${BASE}/getStaffAvailability`) {
      const { startDateTime } = JSON.parse(body);
      const first = Date.parse(`${startDateTime.dateTime}Z`);
      const items = Array.from({ length: 15 }, (_, i) => {
        const d = new Date(first + i * 86_400_000 + 12 * 3_600_000).toISOString().slice(0, 10);
        return { status: "available", startDateTime: { dateTime: `${d}T09:00:00.0000000`, timeZone: "UTC" }, endDateTime: { dateTime: `${d}T17:00:00.0000000`, timeZone: "UTC" } };
      });
      return json(200, { value: [{ staffId: "staff-1", availabilityItems: items }] });
    }
    if (url.startsWith(`${BASE}/calendarView?`)) {
      const busy = opts.busyAt ? [{ staffMemberIds: ["staff-1"], startDateTime: { dateTime: opts.busyAt, timeZone: "UTC" }, endDateTime: { dateTime: opts.busyAt.replace(":00:00", ":30:00"), timeZone: "UTC" } }] : [];
      return json(200, { value: busy });
    }
    if (url === `${BASE}/appointments` && method === "POST") {
      const status = opts.createStatus ?? 201;
      return json(status, status === 201 ? { id: "AAMkAppointmentId==", joinWebUrl: "https://teams.microsoft.com/l/meetup-join/secret" } : { error: { code: "x", message: "detail" } });
    }
    return json(404, { error: { code: "NotFound" } });
  }) as typeof fetch;
  const store = new Map<string, string>();
  const caps: CapStore = { get: async (k) => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); } };
  const logs: LogLine[] = [];
  const env: Env = {
    BOOKING_TENANT_ID: "1bd8e863-15f7-4f85-8fd2-abfff91408dd", BOOKING_CLIENT_ID: "f56f4eec-830e-407c-afa6-8d20c4dd1f06", BOOKING_CLIENT_SECRET: SECRET,
    BOOKING_BUSINESS_ID: BUSINESS, TURNSTILE_SECRET_KEY: "turnstile-secret", BOOKING_CAPS_KEY: "caps-key", BOOKING_CAPS: caps,
  };
  const deps = { fetch: fetchFake, now: () => NOW, log: (l: LogLine) => logs.push(l) };
  return { calls, store, logs, env, deps };
}

const booking = (over: Record<string, unknown> = {}) => ({
  start: "2026-12-10T10:00:00+00:00",
  name: "Robin Testperson",
  email: "robin.testperson@example.org",
  answers: { "cq-org": "Example Ltd", "cq-title": "Director", "cq-sector": "Private sector", "cq-size": "1 to 49", "cq-discuss": "A short\nnote" },
  turnstileToken: "turnstile-token",
  ...over,
});
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://ignova.co.uk/api/book", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113.9", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });

beforeEach(() => resetCaches());

describe("the slot rules", () => {
  const rules: Rules = { hours: hoursFrom(weekdays), durationMs: 1_800_000, intervalMs: 1_800_000, preBufferMs: 0, postBufferMs: 0, leadMs: 3_600_000, advanceMs: 60 * 86_400_000 };
  const allFree = (from: string) => [{ id: "s", free: [{ start: Date.parse(`${from}T00:00:00Z`), end: Date.parse(`${from}T00:00:00Z`) + 15 * 86_400_000 }], busy: [] }];

  it("reads durations", () => {
    expect([durationMs("PT30M"), durationMs("P1D"), durationMs("PT1H30M"), durationMs("PT0S")]).toEqual([1_800_000, 86_400_000, 5_400_000, 0]);
    expect(() => durationMs("30 minutes")).toThrow();
  });
  it("offers weekday business hours, in 30-minute steps, after the lead time", () => {
    const days = toDays("2026-12-07", offeredStarts("2026-12-07", NOW, rules, allFree("2026-12-07")));
    expect(days).toHaveLength(14);
    expect(days[0].times[0]).toEqual({ start: "2026-12-07T09:00:00+00:00", label: "09:00" });
    expect(days[0].times.at(-1)?.label).toBe("16:30");
    expect(days[0].times).toHaveLength(16);
    expect(days[5].times).toEqual([]); // Saturday
    const late = toDays("2026-12-07", offeredStarts("2026-12-07", new Date("2026-12-07T12:10:00Z"), rules, allFree("2026-12-07")));
    expect(late[0].times[0].label).toBe("13:30");
  });
  it("keeps to UK wall-clock hours on both sides of the clock change", () => {
    const now = new Date("2027-03-20T00:00:00Z");
    const days = toDays("2027-03-26", offeredStarts("2027-03-26", now, rules, allFree("2027-03-26")));
    expect(days[0].times[0]).toEqual({ start: "2027-03-26T09:00:00+00:00", label: "09:00" }); // Friday, GMT
    expect(days[3].times[0]).toEqual({ start: "2027-03-29T09:00:00+01:00", label: "09:00" }); // Monday, BST
    expect(days[3].times.at(-1)?.label).toBe("16:30");
  });
  it("needs the slot and its buffers inside free time, clear of appointments", () => {
    const from = "2026-12-07";
    const staff = [{ id: "s", free: [{ start: Date.parse("2026-12-08T10:00:00Z"), end: Date.parse("2026-12-08T12:00:00Z") }], busy: [{ start: Date.parse("2026-12-08T11:00:00Z"), end: Date.parse("2026-12-08T11:30:00Z") }] }];
    const plain = toDays(from, offeredStarts(from, NOW, rules, staff));
    expect(plain[1].times.map((t) => t.label)).toEqual(["10:00", "10:30", "11:30"]);
    const buffered = toDays(from, offeredStarts(from, NOW, { ...rules, preBufferMs: 600_000, postBufferMs: 600_000 }, staff));
    expect(buffered[1].times.map((t) => t.label)).toEqual([]);
  });
  it("reads Microsoft times in UTC and UK time, and nothing else", () => {
    expect(graphTime({ dateTime: "2027-07-01T09:00:00.0000000", timeZone: "UTC" })).toBe(Date.parse("2027-07-01T09:00:00Z"));
    expect(graphTime({ dateTime: "2027-07-01T10:00:00.0000000", timeZone: "GMT Standard Time" })).toBe(Date.parse("2027-07-01T09:00:00Z"));
    expect(() => graphTime({ dateTime: "2027-07-01T10:00:00", timeZone: "Pacific Standard Time" })).toThrow();
    // The shapes in Microsoft's Bookings examples: a trailing Z, an offset, and other names for UTC.
    const nine = Date.parse("2027-07-01T09:00:00Z");
    expect(graphTime({ dateTime: "2027-07-01T09:00:00.0000000Z", timeZone: "UTC" })).toBe(nine);
    expect(graphTime({ dateTime: "2027-07-01T10:00:00+01:00", timeZone: "GMT Standard Time" })).toBe(nine);
    expect(graphTime({ dateTime: "2027-07-01T09:00:00.0000000", timeZone: "tzone://Microsoft/Utc" })).toBe(nine);
    expect(graphTime({ dateTime: "2027-07-01T09:00:00", timeZone: "Coordinated Universal Time" })).toBe(nine);
  });
});

describe("the questions", () => {
  it("keeps Bookings' order and gives each known question its meaning", () => {
    const qs = questionsFrom(SERVICE, CUSTOM);
    expect(qs.map((q) => [q.id, q.key, q.type, q.required, q.multiline, q.maxLength])).toEqual([
      ["cq-org", "organisation", "text", true, false, 100],
      ["cq-title", "job_title", "text", true, false, 100],
      ["cq-sector", "sector", "choice", true, false, 100],
      ["cq-size", "size", "choice", true, false, 100],
      ["cq-dept", "department", "choice", false, false, 100],
      ["cq-discuss", "discuss", "text", true, true, 1000],
    ]);
    expect(qs[2].choices).toEqual(["Public sector", "Private sector"]);
  });
  it("gives a question it does not know no key, as a long text", () => {
    const extra = { ...SERVICE, customQuestions: [{ questionId: "cq-x", isRequired: false }] };
    expect(questionsFrom(extra, [{ id: "cq-x", displayName: "How did you hear about us?", answerInputType: "text" }])).toEqual([
      { id: "cq-x", label: "How did you hear about us?", type: "text", required: false, maxLength: 1000, multiline: true },
    ]);
  });
  it("answers /api/book/questions", async () => {
    const w = world();
    const res = await handleQuestions(new Request("https://ignova.co.uk/api/book/questions"), w.env, w.deps);
    expect(res.status).toBe(200);
    expect((await res.json()).questions).toHaveLength(6);
  });
});

describe("the routes", () => {
  it("say not_configured with no settings (the preview)", async () => {
    const w = world();
    for (const res of [
      await handleSlots(new Request("https://x/api/book/slots?from=2026-12-07"), {}, w.deps),
      await handleQuestions(new Request("https://x/api/book/questions"), {}, w.deps),
      await handleBook(post(booking()), { ...w.env, BOOKING_CAPS: undefined }, w.deps),
    ]) expect([res.status, await res.json()]).toEqual([503, { code: "not_configured" }]);
    expect(w.calls).toEqual([]);
  });
  it("answer 14 days of slots, minus an existing appointment", async () => {
    const w = world({ busyAt: "2026-12-08T10:00:00.0000000" });
    const res = await handleSlots(new Request("https://ignova.co.uk/api/book/slots?from=2026-12-07"), w.env, w.deps);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("set-cookie")).toBeNull();
    const { days } = await res.json();
    expect(days).toHaveLength(14);
    expect(days[1].times.map((t: { label: string }) => t.label)).not.toContain("10:00");
    expect(days[1].times.map((t: { label: string }) => t.label)).toContain("10:30");
  });
  it("refuse a bad from date", async () => {
    const w = world();
    for (const from of ["", "2026-13-01", "07/12/2026", "2020-01-01"]) {
      const res = await handleSlots(new Request(`https://x/api/book/slots?from=${encodeURIComponent(from)}`), w.env, w.deps);
      expect(await res.json()).toEqual({ code: "invalid", fields: ["from"] });
    }
  });
  it("say unavailable when Microsoft is down", async () => {
    const w = world({ graphDown: true });
    const res = await handleSlots(new Request("https://x/api/book/slots?from=2026-12-07"), w.env, w.deps);
    expect([res.status, await res.json()]).toEqual([503, { code: "unavailable" }]);
    expect(w.logs.at(-1)).toMatchObject({ route: "slots", outcome: "unavailable", graphStatus: 503 });
  });
});

describe("making a booking", () => {
  it("books a free time, with every answer under its own question", async () => {
    const w = world();
    const res = await handleBook(post(booking()), w.env, w.deps);
    expect(res.status).toBe(201);
    const out = await res.json();
    expect(out).toEqual({ reference: expect.stringMatching(/^IGN-[0-9A-F]{6}$/), start: "2026-12-10T10:00:00+00:00", label: "Thursday 10 December, 10:00 UK time" });
    const create = w.calls.find((c) => c.url === `${BASE}/appointments`)!;
    const sent = JSON.parse(create.body);
    expect(sent).toMatchObject({
      serviceId: "svc-1", staffMemberIds: ["staff-1"], isLocationOnline: true, optOutOfCustomerEmail: false, smsNotificationsEnabled: false,
      startDateTime: { dateTime: "2026-12-10T10:00:00", timeZone: "UTC" }, endDateTime: { dateTime: "2026-12-10T10:30:00", timeZone: "UTC" },
    });
    expect(sent.customers[0]).toMatchObject({ name: "Robin Testperson", emailAddress: "robin.testperson@example.org" });
    expect(sent.customers[0].customQuestionAnswers.map((a: { questionId: string; answer: string; selectedOptions: string[] }) => [a.questionId, a.answer, a.selectedOptions])).toEqual([
      ["cq-org", "Example Ltd", []], ["cq-title", "Director", []], ["cq-sector", "", ["Private sector"]], ["cq-size", "", ["1 to 49"]], ["cq-discuss", "A short\nnote", []],
    ]);
    expect(JSON.stringify(out)).not.toContain("teams.microsoft.com");
    expect(w.store.size).toBe(3);
  });
  it("checks Turnstile with the secret, the token and the visitor's IP, after validation", async () => {
    const w = world({ turnstile: false });
    const res = await handleBook(post(booking()), w.env, w.deps);
    expect([res.status, await res.json()]).toEqual([403, { code: "turnstile_failed" }]);
    const verify = w.calls.find((c) => c.url === TURNSTILE_VERIFY)!;
    expect(Object.fromEntries(new URLSearchParams(verify.body))).toEqual({ secret: "turnstile-secret", response: "turnstile-token", remoteip: "203.0.113.9" });
    const w2 = world();
    await handleBook(post(booking({ email: "nope" })), w2.env, w2.deps);
    expect(w2.calls.some((c) => c.url === TURNSTILE_VERIFY)).toBe(false);
  });
  it("refuses an invalid body by field, without echoing it", async () => {
    const w = world();
    const res = await handleBook(post(booking({ name: "", answers: { ...booking().answers, "cq-sector": "<script>" } })), w.env, w.deps);
    const out = await res.json();
    expect([res.status, out.code, out.fields.sort()]).toEqual([400, "invalid", ["cq-sector", "name"]]);
    expect(JSON.stringify(out)).not.toContain("script");
    for (const raw of ["not json", JSON.stringify(booking({ extra: 1 }))]) expect(await (await handleBook(post(raw), w.env, w.deps)).json()).toEqual({ code: "invalid", fields: ["body"] });
    const big = await handleBook(post(booking({ name: "x".repeat(9000) })), w.env, w.deps);
    expect(await big.json()).toEqual({ code: "invalid", fields: ["body"] });
  });
  it("refuses a time it does not offer: a weekend, a taken time, one too soon", async () => {
    for (const [start, busyAt] of [["2026-12-12T10:00:00+00:00", undefined], ["2026-12-10T10:00:00+00:00", "2026-12-10T10:00:00.0000000"], ["2026-12-07T08:30:00+00:00", undefined]] as const) {
      const w = world({ busyAt });
      const res = await handleBook(post(booking({ start })), w.env, w.deps);
      expect([res.status, await res.json()]).toEqual([409, { code: "slot_taken" }]);
      expect(w.calls.some((c) => c.url === `${BASE}/appointments`)).toBe(false);
    }
  });
  it("says slot_taken if Microsoft answers 409, and unavailable on any other failure", async () => {
    for (const [status, code] of [[409, "slot_taken"], [500, "unavailable"], [200, "unavailable"]] as const) {
      const w = world({ createStatus: status });
      const res = await handleBook(post(booking()), w.env, w.deps);
      expect((await res.json()).code).toBe(code);
      expect(w.store.size).toBe(0);
    }
  });
  it("caps bookings per email, per IP and for the site, with hashed keys", async () => {
    const w = world();
    for (let i = 0; i < CAPS.email; i++) expect((await handleBook(post(booking({ start: `2026-12-10T1${i}:00:00+00:00` })), w.env, w.deps)).status).toBe(201);
    const fourth = await handleBook(post(booking({ start: "2026-12-11T10:00:00+00:00" })), w.env, w.deps);
    expect([fourth.status, await fourth.json()]).toEqual([429, { code: "rate_limited" }]);
    const other = await handleBook(post(booking({ email: "someone.else@example.org", start: "2026-12-11T10:00:00+00:00" })), w.env, w.deps);
    expect(other.status).toBe(201);
    const keys = [...w.store.keys()].join(" ");
    expect(keys).not.toContain("example.org");
    expect(keys).not.toContain("203.0.113.9");
    w.store.set([...w.store.keys()].find((k) => k.endsWith(":site"))!, String(CAPS.site));
    expect((await handleBook(post(booking({ email: "third@example.org", start: "2026-12-11T11:00:00+00:00" }), { "cf-connecting-ip": "198.51.100.1" }), w.env, w.deps)).status).toBe(429);
  });
});

describe("the safety rules", () => {
  it("builds every Microsoft address from the settings and Microsoft's own ids, never from the request", async () => {
    const w = world();
    const tricky = booking({ name: "Evil/../../users", email: "x@evil.example", answers: { ...booking().answers, "cq-org": "bookingBusinesses/other@evil.example" } });
    await handleBook(post(tricky), w.env, w.deps);
    await handleSlots(new Request("https://x/api/book/slots?from=2026-12-07&business=other@evil.example"), w.env, w.deps);
    const microsoft = w.calls.filter((c) => c.url.includes("microsoft"));
    expect(microsoft.length).toBeGreaterThan(5);
    for (const c of microsoft) {
      expect(c.url.startsWith(BASE) || c.url === "https://login.microsoftonline.com/1bd8e863-15f7-4f85-8fd2-abfff91408dd/oauth2/v2.0/token").toBe(true);
      expect(c.url).not.toContain("evil");
    }
  });
  it("logs only the route, the outcome, Microsoft's status and the time, never what was typed or a secret", async () => {
    const w = world();
    await handleBook(post(booking()), w.env, w.deps);
    await handleBook(post(booking({ email: "bad" })), w.env, w.deps);
    await handleSlots(new Request("https://x/api/book/slots?from=2026-12-07"), w.env, w.deps);
    expect(w.logs.map((l) => Object.keys(l).sort())).toEqual(Array(3).fill(["graphStatus", "ms", "outcome", "route", "stage"]));
    expect(w.logs.map((l) => l.stage)).toEqual(["appointments", null, "calendarView"]);
    expect(w.logs.map((l) => l.outcome)).toEqual(["booked", "invalid", "ok"]);
    const text = JSON.stringify(w.logs);
    for (const secret of ["Robin", "example.org", "203.0.113.9", SECRET, "graph-token", "teams", "Example Ltd"]) expect(text).not.toContain(secret);
  });
  it("sends the client secret only to Microsoft's sign-in service", async () => {
    const w = world();
    await handleBook(post(booking()), w.env, w.deps);
    expect(w.calls.filter((c) => c.body.includes(SECRET) || c.url.includes(SECRET)).map((c) => c.url)).toEqual([
      "https://login.microsoftonline.com/1bd8e863-15f7-4f85-8fd2-abfff91408dd/oauth2/v2.0/token",
    ]);
  });
});
