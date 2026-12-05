import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChoiceSelect } from "~/components/choice-select";
import { DayGrid, monthHeading, type GridDay } from "~/components/day-grid";
import { TimeSlots } from "~/components/time-slots";
import type { Question } from "~/lib/booking-contract";
import { createFakeBookingApi, fakeDays, type FakeScenario } from "~/lib/booking-fake";
import { getQuestions, getSlots, postBooking } from "./api";
import { mountTurnstile, type TurnstileApi } from "./turnstile";
import { questionError, questionLabel, sizeText } from "./words";

// The booking form's parts (DEC-409, design a4697e4f). The steps themselves run in the browser: e2e/booking.spec.ts.

const NOW = new Date("2026-12-05T08:00:00Z"); // a Saturday, as in the design
const gridDays = (): GridDay[] => fakeDays("2026-12-05", NOW).map((d) => ({ date: d.date, label: `${d.label} 2026`, open: d.times.length > 0 }));

describe("the words", () => {
  const known: Question = { id: "q1", key: "department", label: "Department", type: "choice", required: false, maxLength: 100, multiline: false, choices: ["A"] };
  const unknown: Question = { id: "q2", label: "Where did you hear of us?", type: "text", required: true, maxLength: 100, multiline: false };
  it("give a known question the design's label, and an optional one \" (optional)\" inside it", () => {
    expect(questionLabel(known)).toBe("Your department (optional)");
    expect(questionLabel({ ...known, required: true })).toBe("Your department");
  });
  it("keep an unknown question's own label, with the generic errors (the Designer, 5 December)", () => {
    expect(questionLabel(unknown)).toBe("Where did you hear of us?");
    expect(questionError(unknown)).toBe("Answer this question");
    expect(questionError({ ...unknown, type: "choice", choices: ["A"] })).toBe("Choose an answer");
    expect(questionError(known)).toBe("Choose your department");
  });
  it("say employees after a size, once", () => {
    expect(sizeText("101 to 500")).toBe("101 to 500 employees");
    expect(sizeText("1,000 employees or more")).toBe("1,000 employees or more");
  });
});

describe("DayGrid", () => {
  const html = renderToStaticMarkup(<DayGrid days={gridDays()} chosen={null} onChoose={() => {}} caption="The next 14 days." todayText="Today" noTimesText="no free times" />);
  const buttons = [...html.matchAll(/<button [^>]*>/g)].map((m) => m[0]);

  it("names its month, or both months", () => {
    expect(html).toContain("<h3>December 2026</h3>");
    expect(monthHeading(fakeDays("2026-12-25", NOW).map((d) => ({ date: d.date, label: d.label, open: true })))).toBe("December 2026 and January 2027");
    expect(monthHeading(fakeDays("2026-11-25", NOW).map((d) => ({ date: d.date, label: d.label, open: true })))).toBe("November and December 2026");
  });

  it("is a radio group of the 14 days on a Monday-to-Sunday grid, with blanks before and after", () => {
    expect(html).toMatch(/<div class="day-grid" role="radiogroup" aria-label="December 2026: The next 14 days.">/);
    expect(buttons).toHaveLength(14);
    expect(html.match(/class="day blank"/g)).toHaveLength(5 + 2); // Saturday 5th starts the grid; Friday 18th ends it
    expect(buttons.every((b) => b.includes('role="radio"') && b.includes('aria-checked="false"'))).toBe(true);
  });

  it("crosses out the days with no times, marks today, and has one tab stop: the first open day", () => {
    expect(buttons[0]).toContain('aria-label="Saturday 5 December 2026, no free times, today"');
    expect(buttons[0]).toMatch(/class="day off today"/);
    expect(buttons[0]).toContain('aria-disabled="true"');
    expect(html).toContain('<span class="td">Today</span>');
    expect(buttons.filter((b) => b.includes('tabindex="0"'))).toEqual([expect.stringContaining('aria-label="Monday 7 December 2026"')]);
  });

  it("marks the chosen day, which takes the tab stop", () => {
    const chosen = renderToStaticMarkup(<DayGrid days={gridDays()} chosen="2026-12-10" onChoose={() => {}} caption="c" todayText="Today" noTimesText="n" />);
    expect(chosen).toMatch(/<button type="button" role="radio" data-date="2026-12-10" class="day sel" aria-label="Thursday 10 December 2026" aria-checked="true" tabindex="0">/);
    expect(chosen.match(/tabindex="0"/g)).toHaveLength(1);
  });
});

describe("TimeSlots", () => {
  const slots = [
    { value: "2026-12-10T09:00:00+00:00", label: "09:00", end: "09:30" },
    { value: "2026-12-10T09:30:00+00:00", label: "09:30", end: "10:00" },
  ];
  it("is a fieldset of time buttons, each named by its start and end, with one tab stop", () => {
    const html = renderToStaticMarkup(<TimeSlots legend="Times on Thursday 10 December, UK time (GMT)" hint="Each call is 30 minutes." slots={slots} chosen={slots[1].value} onChoose={() => {}} state="ready" />);
    expect(html).toMatch(/^<fieldset class="times"><legend>Times on Thursday 10 December, UK time \(GMT\)<\/legend><p class="small muted">Each call is 30 minutes.<\/p>/);
    expect(html).toContain('aria-label="09:00 to 09:30" tabindex="-1">09:00</button>');
    expect(html).toContain('class="slot sel" aria-checked="true" aria-label="09:30 to 10:00" tabindex="0">09:30</button>');
  });
  it("says it is loading (read out), with decorative pills; or that there are no times", () => {
    const loading = renderToStaticMarkup(<TimeSlots legend="L" hint="H" slots={[]} chosen={null} onChoose={() => {}} state="loading" message="Checking free times for Thursday 10 December…" />);
    // Not live regions: the booking form announces these in its own status region (S3), so nothing is read twice.
    expect(loading).toContain('<p class="small muted live">Checking free times for Thursday 10 December…</p>');
    expect(loading).not.toContain("aria-live");
    expect(loading.match(/<span class="slot skel" aria-hidden="true"><\/span>/g)).toHaveLength(8);
    expect(loading).not.toContain("<button");
    const none = renderToStaticMarkup(<TimeSlots legend="L" hint="H" slots={[]} chosen={null} onChoose={() => {}} state="none" message="No free times." />);
    expect(none).toContain('<p class="empty-times">No free times.</p>');
  });
});

describe("ChoiceSelect", () => {
  it("is a select-only combobox named by its label and its value; closed, its list is not in the page and not named (C6)", () => {
    const html = renderToStaticMarkup(<ChoiceSelect id="s" labelId="s-label" choices={["One", "Two"]} value="" placeholder="Choose…" onChange={() => {}} required invalid={false} />);
    expect(html).toMatch(/<button type="button" id="s" class="field select empty" role="combobox" aria-labelledby="s-label s-value" aria-haspopup="listbox" aria-expanded="false" aria-required="true">/);
    expect(html).toContain('<span id="s-value">Choose…</span>');
    expect(html).not.toContain("aria-controls");
    expect(html).not.toContain("<ul");
  });
});

describe("the calls to the booking function", () => {
  afterEach(() => vi.unstubAllGlobals());
  const serve = (scenario: FakeScenario) => {
    const fake = createFakeBookingApi(scenario, () => NOW);
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => fake(new Request(new URL(url, "https://ignova.test"), init)));
  };

  it("bring back the questions, and the 14 days with a form token (DEC-412)", async () => {
    serve("ok");
    const q = await getQuestions();
    expect(q.ok && q.value.questions.length).toBe(6);
    const s = await getSlots("2026-12-05");
    expect(s.ok && s.value.days.length).toBe(14);
    expect(s.ok && s.value.formToken).toBe("FAKE-FORM-1");
  });

  it("count times without a form token as failed", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(Response.json({ days: fakeDays("2026-12-05", NOW) }, { status: 200 })));
    expect(await getSlots("2026-12-05")).toEqual({ ok: false, error: "failed" });
  });

  it("bring back DEC-412's refusals: expired, too_fast with its wait in seconds, and check_failed", async () => {
    const body = { start: "2026-12-07T10:00:00+00:00", name: "Jane", email: "jane@example.co.uk", formToken: "FAKE-FORM-1", leaveBlank: "",
      answers: { "q-organisation": "Example Ltd", "q-job-title": "Head", "q-sector": "Public sector", "q-size": "1 to 49", "q-discuss": "Joiners" } };
    serve("expired");
    expect(await postBooking(body)).toEqual({ ok: false, error: { code: "expired", fields: undefined } });
    serve("too_fast");
    expect(await postBooking(body)).toEqual({ ok: false, error: { code: "too_fast", fields: undefined, retryAfter: 1 } });
    serve("ok");
    expect(await postBooking({ ...body, leaveBlank: "x" })).toEqual({ ok: false, error: { code: "check_failed", fields: undefined } });
  });

  it("bring back a refusal's code, and the invalid fields", async () => {
    serve("not_configured");
    expect(await getQuestions()).toEqual({ ok: false, error: { code: "not_configured", fields: undefined } });
    serve("ok");
    const r = await postBooking({ start: "2026-12-07T10:00:00+00:00", name: "", email: "a@b.co", answers: {}, turnstileToken: "t", formToken: "FAKE-FORM-1", leaveBlank: "" });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error !== "failed" && r.error.code).toBe("invalid");
    expect(!r.ok && r.error !== "failed" && r.error.fields).toContain("name");
  });

  it("book a free time", async () => {
    serve("ok");
    const answers = { "q-organisation": "Example Ltd", "q-job-title": "Head", "q-sector": "Public sector", "q-size": "1 to 49", "q-discuss": "Joiners" };
    const r = await postBooking({ start: "2026-12-07T10:00:00+00:00", name: "Jane", email: "jane@example.co.uk", answers, turnstileToken: "t", formToken: "FAKE-FORM-1", leaveBlank: "" });
    expect(r).toEqual({ ok: true, value: { reference: "FAKE-0001", start: "2026-12-07T10:00:00+00:00", label: "Monday 7 December, 10:00 UK time" } });
  });

  it("count a network error, or an answer that is not the contract's, as failed", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
    expect(await getQuestions()).toEqual({ ok: false, error: "failed" });
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("<html>", { status: 200 })));
    expect(await getSlots("2026-12-05")).toEqual({ ok: false, error: "failed" });
    vi.stubGlobal("fetch", () => Promise.resolve(Response.json({ code: "teapot" }, { status: 418 })));
    expect(await getQuestions()).toEqual({ ok: false, error: "failed" });
  });

  it("give up after the contract's client timeout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", (_: string, init: RequestInit) => new Promise((_r, reject) => init.signal!.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")))));
    const pending = getQuestions();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await pending).toEqual({ ok: false, error: "failed" });
    vi.useRealTimers();
  });
});

describe("the Turnstile widget", () => {
  function fakeApi() {
    const calls: string[] = [];
    let opts: Parameters<TurnstileApi["render"]>[1] | null = null;
    const api: TurnstileApi = {
      render: (_el, o) => ((opts = o), calls.push("render"), "w1"),
      execute: () => void calls.push("execute"),
      reset: () => void calls.push("reset"),
      remove: () => void calls.push("remove"),
    };
    return { api, calls, opts: () => opts! };
  }

  it("renders invisible until needed, runs on confirm, and hands back the token", async () => {
    const f = fakeApi();
    const w = mountTurnstile(f.api, {} as HTMLElement, "site-key");
    expect(f.opts()).toEqual(expect.objectContaining({ sitekey: "site-key", appearance: "interaction-only", execution: "execute" }));
    const token = w.token();
    f.opts().callback("tok");
    await expect(token).resolves.toBe("tok");
    expect(f.calls).toEqual(["render", "execute"]);
  });

  it("rejects a check in flight when it is removed (the reader left step 3), so Confirm never hangs", async () => {
    const f = fakeApi();
    const w = mountTurnstile(f.api, {} as HTMLElement, "k");
    const t = w.token();
    w.remove();
    await expect(t).rejects.toThrow();
    expect(f.calls).toEqual(["render", "execute", "remove"]);
  });

  it("rejects when the check fails or expires", async () => {
    const f = fakeApi();
    const w = mountTurnstile(f.api, {} as HTMLElement, "k");
    const a = w.token();
    f.opts()["error-callback"]();
    await expect(a).rejects.toThrow();
    const b = w.token();
    f.opts()["expired-callback"]();
    await expect(b).rejects.toThrow();
  });
});
