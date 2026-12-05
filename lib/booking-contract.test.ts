import { describe, expect, it } from "vitest";
import { QUESTION_KEYS, invalidFields, showsFallback, ukBookingLabel, ukIso, ukOffset } from "./booking-contract";
import { FAKE_QUESTIONS, createFakeBookingApi, fakeDays } from "./booking-fake";

const good = () => ({
  start: "2026-12-11T10:00:00+00:00",
  name: "Alex Example",
  email: "alex@example.org",
  answers: { "q-organisation": "Example Ltd", "q-job-title": "Director", "q-sector": "Private sector", "q-size": "1 to 49", "q-discuss": "Line one\nline two" },
  turnstileToken: "token",
  formToken: "form",
  leaveBlank: "",
});

describe("UK time labels", () => {
  it("gives the offset in winter and summer", () => {
    expect(ukOffset(new Date("2026-12-11T10:00:00Z"))).toBe("+00:00");
    expect(ukOffset(new Date("2026-07-01T10:00:00Z"))).toBe("+01:00");
    expect(ukIso(new Date("2026-07-01T09:00:00Z"))).toBe("2026-07-01T10:00:00+01:00");
  });
  it("labels a booking for the success line", () => {
    expect(ukBookingLabel(new Date("2026-12-11T10:00:00Z"))).toBe("Friday 11 December, 10:00 UK time");
  });
});

describe("invalidFields", () => {
  it("passes a good booking", () => expect(invalidFields(good(), FAKE_QUESTIONS)).toEqual([]));
  it("names bad fields, never their values", () => {
    const b = { ...good(), name: "", email: "not an email", start: "11/12/2026 10:00" };
    expect(invalidFields(b, FAKE_QUESTIONS).sort()).toEqual(["email", "name", "start"]);
  });
  it("refuses unknown fields and answers to unknown questions", () => {
    expect(invalidFields({ ...good(), extra: 1 }, FAKE_QUESTIONS)).toEqual(["body"]);
    expect(invalidFields({ ...good(), answers: { ...good().answers, "q-other": "x" } }, FAKE_QUESTIONS)).toEqual(["answers"]);
  });
  it("needs a choice to be exactly one of the question's choices", () => {
    expect(invalidFields({ ...good(), answers: { ...good().answers, "q-sector": "Government" } }, FAKE_QUESTIONS)).toEqual(["q-sector"]);
  });
  it("enforces required, length and control characters", () => {
    const a = { ...good().answers } as Record<string, string>;
    delete a["q-job-title"];
    a["q-discuss"] = "x".repeat(1001);
    a["q-organisation"] = "Bad\u0007name";
    expect(invalidFields({ ...good(), answers: a }, FAKE_QUESTIONS).sort()).toEqual(["q-discuss", "q-job-title", "q-organisation"]);
  });
  it("allows line breaks only in a multi-line answer", () => {
    expect(invalidFields({ ...good(), answers: { ...good().answers, "q-job-title": "Head of\nOperations" } }, FAKE_QUESTIONS)).toEqual(["q-job-title"]);
  });
  it("lets an optional question be left out", () => expect(good().answers).not.toHaveProperty("q-department"));
  it("refuses a body that is not an object", () => expect(invalidFields([], FAKE_QUESTIONS)).toEqual(["body"]));
  it("DEC-412: lets the Turnstile token be left out (the basic path), but not be empty or a non-string", () => {
    const { turnstileToken: _t, ...basic } = good();
    void _t;
    expect(invalidFields(basic, FAKE_QUESTIONS)).toEqual([]);
    expect(invalidFields({ ...good(), turnstileToken: "" }, FAKE_QUESTIONS)).toEqual(["turnstileToken"]);
    expect(invalidFields({ ...good(), turnstileToken: 1 }, FAKE_QUESTIONS)).toEqual(["turnstileToken"]);
  });
  it("DEC-412: needs the hidden field as a string, and the form token (if sent) as a short string", () => {
    const { leaveBlank: _l, ...noTrap } = good();
    void _l;
    expect(invalidFields(noTrap, FAKE_QUESTIONS)).toEqual(["body"]);
    expect(invalidFields({ ...good(), formToken: 5 }, FAKE_QUESTIONS)).toEqual(["body"]);
    expect(invalidFields({ ...good(), formToken: "x".repeat(513) }, FAKE_QUESTIONS)).toEqual(["body"]);
    expect(invalidFields({ ...good(), leaveBlank: "filled" }, FAKE_QUESTIONS)).toEqual([]); // the function answers check_failed
  });
});

describe("the fake", () => {
  it("gives each known question its own key, once", () => {
    expect(FAKE_QUESTIONS.map((q) => q.key).sort()).toEqual([...QUESTION_KEYS].sort());
  });
  const now = () => new Date("2026-12-07T08:00:00Z"); // Monday 7 December
  const get = (api: ReturnType<typeof createFakeBookingApi>, path: string) => api(new Request(`http://localhost${path}`));
  const post = (api: ReturnType<typeof createFakeBookingApi>, body: unknown) =>
    api(new Request("http://localhost/api/book", { method: "POST", body: JSON.stringify(body) }));

  it("answers 14 days, weekends off", async () => {
    const res = await get(createFakeBookingApi("ok", now), "/api/book/slots?from=2026-12-07");
    const { days } = await res.json();
    expect(days).toHaveLength(14);
    expect(days[0]).toMatchObject({ date: "2026-12-07", label: "Monday 7 December" });
    expect(days[0].times[0]).toEqual({ start: "2026-12-07T09:00:00+00:00", label: "09:00" });
    expect(days[0].times.at(-1).label).toBe("16:30");
    expect(days[5].times).toEqual([]);
  });
  it("keeps UK wall-clock hours across the clock change", () => {
    const days = fakeDays("2027-03-26", new Date("2027-03-01T00:00:00Z"));
    expect(days.find((d) => d.date === "2027-03-29")?.times[0]).toEqual({ start: "2027-03-29T09:00:00+01:00", label: "09:00" });
  });
  it("books a free time and refuses one it does not offer", async () => {
    const api = createFakeBookingApi("ok", now);
    const res = await post(api, good());
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ reference: "FAKE-0001", start: "2026-12-11T10:00:00+00:00", label: "Friday 11 December, 10:00 UK time" });
    const sunday = await post(api, { ...good(), start: "2026-12-13T10:00:00+00:00" });
    expect([sunday.status, await sunday.json()]).toEqual([409, { code: "slot_taken" }]);
  });
  it("gives every refusal its code and status", async () => {
    for (const [scenario, status] of [["slot_taken", 409], ["turnstile_failed", 403], ["rate_limited", 429], ["unavailable", 503], ["not_configured", 503]] as const) {
      const res = await post(createFakeBookingApi(scenario, now), good());
      expect([res.status, (await res.json()).code]).toEqual([status, scenario]);
    }
    const bad = await post(createFakeBookingApi("ok", now), { ...good(), email: "x" });
    expect(await bad.json()).toEqual({ code: "invalid", fields: ["email"] });
  });
  it("sends the form to the fallback only for the fallback codes", () => {
    expect(["rate_limited", "unavailable", "not_configured"].every((c) => showsFallback(c as never))).toBe(true);
    expect(["slot_taken", "turnstile_failed", "invalid"].some((c) => showsFallback(c as never))).toBe(false);
  });
});
