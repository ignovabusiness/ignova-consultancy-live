import { expect, test, type Page } from "@playwright/test";
import { BOOKING_API } from "../lib/booking-contract";
import { createFakeBookingApi, type FakeScenario } from "../lib/booking-fake";
import { expectNoOverflow, watch } from "./helpers";
import { REAL } from "./urls";

// The booking form on /book/ (DEC-409, design a4697e4f; DEC-411 and DEC-412, design a01a772c), against the contract's fake (lib/booking-fake.ts) answered by
// the browser itself, and a stand-in for Cloudflare Turnstile's script: no request leaves the machine. The real build
// carries Turnstile's always-pass test site key (playwright.config.ts). The live widget is the Lead's check after
// release, not this file's.

/** Saturday 5 December 2026, 08:00 UK time: the design's "today". */
const NOW = new Date("2026-12-05T08:00:00Z");

type Setup = {
  questions?: FakeScenario;
  slots?: FakeScenario;
  book?: FakeScenario;
  /** Answer /slots this late (past the form's 10-second limit, to test the timeout). */
  slotsDelayMs?: number;
  /** After the first /slots answer: answer the next ones with this scenario, this late (the times reloaded after slot_taken). */
  slotsAgain?: FakeScenario;
  slotsAgainDelayMs?: number;
  /** Answer POST /api/book this late. */
  bookDelayMs?: number;
  /**
   * "missing": the script fails to load (a blocker: the basic path); "slow": it arrives after the form's 10-second
   * limit; "hang": it loads, but the check never gives a token.
   */
  turnstile?: "pass" | "fail" | "missing" | "slow" | "hang";
};

/** Answers /api/book* with the fake, a scenario per address, and Turnstile's script with a stand-in. */
async function open(page: Page, setup: Setup = {}) {
  const posts: Record<string, unknown>[] = [];
  const cloudflare: string[] = [];
  await page.clock.setFixedTime(NOW);
  let slotCalls = 0;
  // One fake per scenario for the page's life, so its state holds across calls (a refusal once, the form tokens' count).
  const fakes = new Map<FakeScenario, ReturnType<typeof createFakeBookingApi>>();
  const fake = (scenario: FakeScenario) => {
    if (!fakes.has(scenario)) fakes.set(scenario, createFakeBookingApi(scenario, () => NOW));
    return fakes.get(scenario)!;
  };
  await page.route("**/api/book**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const again = path === BOOKING_API.slots && slotCalls++ > 0;
    const scenario = (path === BOOKING_API.questions ? setup.questions : path === BOOKING_API.slots ? (again && setup.slotsAgain) || setup.slots : setup.book) ?? "ok";
    if (path === BOOKING_API.slots && setup.slotsDelayMs) await new Promise((r) => setTimeout(r, setup.slotsDelayMs));
    if (again && setup.slotsAgainDelayMs) await new Promise((r) => setTimeout(r, setup.slotsAgainDelayMs));
    if (req.method() === "POST") posts.push(JSON.parse(req.postData() ?? "{}"));
    if (req.method() === "POST" && setup.bookDelayMs) await new Promise((r) => setTimeout(r, setup.bookDelayMs));
    const res = await fake(scenario)(new Request(req.url(), { method: req.method(), body: req.postData() ?? undefined }));
    // A request the form gave up on (the timeout test) can no longer be answered.
    await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: await res.text() }).catch(() => {});
  });
  await page.route("https://challenges.cloudflare.com/**", async (route) => {
    cloudflare.push(route.request().url());
    if (setup.turnstile === "missing") return route.abort();
    if (setup.turnstile === "slow") await new Promise((r) => setTimeout(r, 11_000));
    const mode = setup.turnstile === "fail" || setup.turnstile === "hang" ? setup.turnstile : "pass";
    await route.fulfill({ contentType: "text/javascript", body: turnstileStub(mode) }).catch(() => {});
  });
  await page.goto(`${REAL}/book/`);
  return { posts, cloudflare };
}

/** Turnstile's API, as far as the form uses it: execute() hands back a dummy token, fails, or never answers. Resets are counted. */
const turnstileStub = (mode: "pass" | "fail" | "hang") => `
  window.__ts = { resets: 0, rendered: null };
  window.turnstile = {
    render(el, o) { window.__ts.rendered = { sitekey: o.sitekey, appearance: o.appearance, execution: o.execution }; window.__ts.o = o; return "w1"; },
    execute() { const o = window.__ts.o; ${mode === "hang" ? "" : `setTimeout(() => ${mode === "fail" ? 'o["error-callback"]()' : 'o.callback("dummy-token")'}, 10);`} },
    reset() { window.__ts.resets += 1; },
    remove() {},
  };`;

const form = (page: Page) => page.locator("#booking");
const fallback = (page: Page) => page.locator("#booking .bk-fallback");
/** The fallback, in the form's place (design a01a772c, (d)): one heading, one sentence, and no form. */
async function expectFallback(page: Page, timeout?: number) {
  await expect(fallback(page)).toBeVisible({ timeout });
  await expect(fallback(page).locator("h2")).toHaveText("Online booking isn't available right now");
  await expect(fallback(page)).toContainText(FALLBACK);
  await expect(page.locator("#booking form, #booking .bk-done, #booking .bk-steps")).toHaveCount(0);
}
const heading = (page: Page) => page.locator("#bk-h2");
const focused = (page: Page) => page.evaluate(() => document.activeElement?.id ?? "");

/** The one sentence of the fallback, in this build, which has no Microsoft Bookings address. */
const FALLBACK = "Email hello@ignova.co.uk and we'll send you a time.";

/** Step 1: Thursday 10 December, 10:00. */
async function chooseTime(page: Page) {
  await page.getByRole("radio", { name: "Thursday 10 December 2026" }).click();
  await page.getByRole("radio", { name: "10:00 to 10:30" }).click();
  await form(page).getByRole("button", { name: "Continue" }).click();
  await expect(heading(page)).toHaveText("About you and your organisation");
}

/** Step 2, the fake's questions (the department is optional, and left out). */
async function answer(page: Page, email = "jane.smith@example.co.uk") {
  await page.getByLabel("Name", { exact: true }).fill("Jane Smith");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Organisation name").fill("Example Logistics Ltd");
  await page.getByLabel("Your job title").fill("Head of Operations");
  await page.getByRole("combobox", { name: /^Sector/ }).click();
  await page.getByRole("option", { name: "Public sector" }).click();
  await page.getByRole("combobox", { name: /^Organisation size/ }).click();
  await page.getByRole("option", { name: "50 to 249" }).click();
  await page.getByLabel("What would you like to discuss?").fill("Our joiner process.\nNew starters wait a week for a laptop.");
}

test.use({ reducedMotion: "reduce" });

test("books a time in three steps, and the page says so", async ({ page }) => {
  const problems = await watch(page);
  const { posts } = await open(page);

  // The white opener, then the form straight away, with no "Book online" label over the steps (C1).
  await expect(page.locator(".page-open.book h1")).toHaveText("A free 30-minute consultation about one of your services or processes");
  await expect(page.locator(".page-open.book .btn")).toHaveCount(0);
  await expect(page.locator("aside.hero-panel")).toHaveCount(0);
  await expect(heading(page)).toHaveText("Choose a date and time");
  await expect(form(page)).not.toContainText("Book online");
  await expect(form(page).locator("form.bk-step")).not.toHaveAttribute("action"); // nothing for the browser to send to
  await expect(form(page).locator("form.bk-step")).toHaveAttribute("method", "post");
  await expect(form(page).locator(".bk-steps [aria-current=step]")).toContainText("Date and time");

  // The hidden field (DEC-412): out of sight, out of the tab order, hidden from screen readers, never autofilled.
  const hp = form(page).locator("#bk-hp");
  await expect(hp).toHaveAttribute("tabindex", "-1");
  await expect(hp).toHaveAttribute("autocomplete", "off");
  await expect(hp).toHaveAttribute("name", "bk_hp_extra");
  await expect(form(page).locator(".bk-hp")).toHaveAttribute("aria-hidden", "true");
  await expect(page.getByRole("textbox", { name: "Leave this empty" })).toHaveCount(0);
  await expect(hp).not.toBeInViewport();

  // The first day with free times is chosen on arrival, its times shown at once; the card says to choose a time (C2).
  await expect(page.getByRole("radio", { name: "Monday 7 December 2026" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("group", { name: "Times on Monday 7 December, UK time (GMT)" })).toBeVisible();
  await expect(form(page).locator(".bk-side dl")).toHaveText("DateMonday 7 December 2026");
  await expect(form(page).locator(".bk-side")).toContainText("Choose a time.");

  // Step 1: the grid, then the day's times.
  await expect(page.getByRole("radiogroup", { name: /^December 2026: The next 14 days\./ })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Saturday 5 December 2026, no free times, today" })).toHaveAttribute("aria-disabled", "true");
  await page.getByRole("radio", { name: "Thursday 10 December 2026" }).click();
  await expect(page.getByRole("group", { name: "Times on Thursday 10 December, UK time (GMT)" })).toBeVisible();
  await expect(form(page).locator("button.slot")).toHaveCount(16);
  await page.getByRole("radio", { name: "10:00 to 10:30" }).click();
  await expect(page.getByRole("radio", { name: "10:00 to 10:30" })).toHaveAttribute("aria-checked", "true");
  await expect(form(page).locator(".bk-side")).toContainText("Thursday 10 December 2026");
  await expect(form(page).locator(".bk-side")).toContainText("10:00 to 10:30, UK time (GMT)");
  await form(page).getByRole("button", { name: "Continue" }).click();

  // Step 2: name and email first, then the questions by meaning (not Bookings' order); one is optional, so no "every
  // answer" line.
  await expect(heading(page)).toHaveText("About you and your organisation");
  await expect.poll(() => focused(page)).toBe("bk-h2");
  await expect(form(page).locator(".f > label")).toHaveText(["Name", "Email", "Your job title", "Your department (optional)", "Organisation name", "Organisation size (employees)", "Sector", "What would you like to discuss?"]);
  await expect(form(page)).not.toContainText("Every answer is needed");
  await expect(page.getByLabel("What would you like to discuss?")).toHaveJSProperty("tagName", "TEXTAREA");
  await expect(page.getByLabel("Email", { exact: true })).toHaveAttribute("autocomplete", "email");
  await expect(page.getByRole("combobox", { name: /^Your department \(optional\)/ })).toContainText("Choose…");
  await answer(page);
  await form(page).getByRole("button", { name: "Continue" }).click();

  // Step 3: the answers in groups, each with its Edit button; the optional one left empty says so.
  await expect(heading(page)).toHaveText("Check and confirm");
  await expect(form(page).locator(".cf h3")).toHaveText(["The call", "Your details", "Your organisation", "What to discuss"]);
  await expect(form(page).getByRole("button", { name: "Edit your details" })).toBeVisible();
  const rows = await form(page).locator(".cf dl > div").evaluateAll((els) => els.map((e) => e.textContent));
  expect(rows).toEqual([
    "DateThursday 10 December 2026",
    "Time10:00 to 10:30, UK time (GMT)",
    "WhereOver Microsoft Teams",
    "Length30 minutes",
    "NameJane Smith",
    "Emailjane.smith@example.co.uk",
    "Job titleHead of Operations",
    "DepartmentNot answered",
    "OrganisationExample Logistics Ltd",
    "Size50 to 249 employees",
    "SectorPublic sector",
    "Our joiner process.\nNew starters wait a week for a laptop.",
  ]);
  await expect(form(page)).toContainText("Microsoft Bookings will send the confirmation, with the calendar invitation and the Teams link, to jane.smith@example.co.uk.");
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __ts?: { rendered: unknown } }).__ts?.rendered ?? null))
    .toEqual({ sitekey: "1x00000000000000000000AA", appearance: "interaction-only", execution: "execute" });
  await form(page).getByRole("button", { name: "Confirm booking" }).click();

  // Booked: the card takes focus (it is not a status as well: C6), and nothing invites a second booking.
  await expect(page.locator("#bk-done-h2")).toHaveText("You're booked: Thursday 10 December, 10:00 to 10:30 UK time");
  await expect.poll(() => focused(page)).toBe("bk-done-h2");
  await expect(form(page).locator(".bk-done")).toContainText("Microsoft Bookings is sending a confirmation to jane.smith@example.co.uk");
  await expect(form(page).locator(".bk-done")).not.toHaveAttribute("role");
  await expect(form(page).locator(".bk-steps")).toHaveCount(0);
  await expect(page.locator("main .btn.primary")).toHaveCount(0);
  await expect(form(page).getByRole("link", { name: "Explore our services" })).toHaveAttribute("href", "/services/");

  expect(posts).toEqual([
    {
      start: "2026-12-10T10:00:00+00:00",
      name: "Jane Smith",
      email: "jane.smith@example.co.uk",
      answers: { "q-organisation": "Example Logistics Ltd", "q-job-title": "Head of Operations", "q-sector": "Public sector", "q-size": "50 to 249", "q-discuss": "Our joiner process.\nNew starters wait a week for a laptop." },
      turnstileToken: "dummy-token",
      formToken: "FAKE-FORM-1",
      leaveBlank: "",
    },
  ]);
  expect(await problems()).toEqual([]);
});

test("step 1 waits for a time, and the keys move round the days and the times", async ({ page }) => {
  await open(page);
  await expect(form(page)).toBeVisible();
  const cont = form(page).getByRole("button", { name: "Continue" });
  await expect(cont).toHaveAttribute("aria-disabled", "true");
  await cont.click({ force: true }); // aria-disabled only: it still answers, with the message (Playwright waits on aria-disabled)
  await expect(form(page).getByRole("alert")).toHaveText("Choose a time first");
  await expect(heading(page)).toHaveText("Choose a date and time");

  // One tab stop in the grid (the first open day: Monday 7th); right skips the crossed-out weekend; down goes a week on.
  const monday = page.getByRole("radio", { name: "Monday 7 December 2026" });
  await monday.focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("Monday 14 December 2026");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("Friday 11 December 2026");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("radio", { name: "Friday 11 December 2026" })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Tab");
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("09:00 to 09:30");
  await page.keyboard.press("End");
  await page.keyboard.press(" ");
  await expect(page.getByRole("radio", { name: "16:30 to 17:00" })).toHaveAttribute("aria-checked", "true");
  await expect(cont).not.toHaveAttribute("aria-disabled");
  await expect(form(page).getByRole("alert")).toHaveCount(0);
});

test("step 2 lists what needs attention, each line leading to its field; the choice list works from the keyboard", async ({ page }) => {
  await open(page);
  await chooseTime(page);
  await page.getByLabel("Email", { exact: true }).fill("jane.smith@example");
  await form(page).getByRole("button", { name: "Continue" }).click();
  const summary = page.locator("#bk-problem");
  await expect.poll(() => focused(page)).toBe("bk-problem");
  await expect(summary).toContainText("There is a problem");
  await expect(summary).toContainText("7 answers need attention:");
  await expect(summary.locator("a")).toHaveText([
    "Enter your name",
    "Enter your work email address, like name@company.co.uk",
    "Enter your job title",
    "Enter your organisation name",
    "Choose your organisation size",
    "Choose your sector",
    "Tell us what you would like to discuss",
  ]);
  await expect(page.getByLabel("Email", { exact: true })).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Email", { exact: true })).toHaveAccessibleDescription(/Your work email address\..*Enter your work email address, like name@company\.co\.uk/);
  await summary.getByRole("link", { name: "Choose your sector" }).click();
  await expect.poll(() => focused(page)).toBe("bk-q-sector");

  // The select-only combobox: Down opens it, a letter jumps, Enter chooses; Escape closes without choosing.
  const sector = page.getByRole("combobox", { name: /^Sector/ });
  await page.keyboard.press("ArrowDown");
  await expect(sector).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("c");
  await expect(sector).toHaveAttribute("aria-activedescendant", "bk-q-sector-opt-2");
  await page.keyboard.press("Enter");
  await expect(sector).toHaveAttribute("aria-expanded", "false");
  await expect(sector).toContainText("Charity or not-for-profit");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Home");
  await page.keyboard.press("Escape");
  await expect(sector).toContainText("Charity or not-for-profit");

  // Answers survive Back and Continue.
  await answer(page);
  await form(page).getByRole("button", { name: "Back" }).click();
  await expect(heading(page)).toHaveText("Choose a date and time");
  await expect(page.getByRole("radio", { name: "10:00 to 10:30" })).toHaveAttribute("aria-checked", "true");
  await form(page).getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Jane Smith");
  await form(page).getByRole("button", { name: "Continue" }).click();
  await expect(heading(page)).toHaveText("Check and confirm");
});

test("a time taken meanwhile sends the reader back to choose another, the answers kept", async ({ page }) => {
  const { posts } = await open(page, { book: "slot_taken" });
  await chooseTime(page);
  await answer(page);
  await form(page).getByRole("button", { name: "Continue" }).click();
  await form(page).getByRole("button", { name: "Confirm booking" }).click();
  await expect(heading(page)).toHaveText("Choose a date and time");
  await expect(form(page).locator(".alert")).toHaveText("That time has just gone. Please choose another.Your answers are saved.");
  await expect(page.locator("#bk-status")).toHaveText("That time has just gone. Please choose another. Your answers are saved.");
  await expect(page.getByRole("radio", { name: "10:00 to 10:30" })).toHaveAttribute("aria-checked", "false");
  await page.getByRole("radio", { name: "11:00 to 11:30" }).click();
  await form(page).getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Organisation name")).toHaveValue("Example Logistics Ltd");
  expect(posts).toHaveLength(1);
});

test("the bot check's caption says what may appear (the UX Consultant's S1)", async ({ page }) => {
  await open(page);
  await chooseTime(page);
  await answer(page);
  await form(page).getByRole("button", { name: "Continue" }).click();
  await expect(form(page).locator(".ts p")).toHaveText(["A quick security check by Cloudflare may appear here."]);
  await expect(form(page)).not.toContainText("bot check");
});

test("each Edit button opens its step at the group's first field, not the heading (S2)", async ({ page }) => {
  await open(page);
  await chooseTime(page);
  await answer(page);
  const toCheck = async () => {
    await form(page).getByRole("button", { name: "Continue" }).click();
    await expect(heading(page)).toHaveText("Check and confirm");
  };
  await toCheck();
  for (const [button, id] of [
    ["Edit your details", "bk-name"],
    ["Edit your organisation", "bk-q-organisation"],
    ["Edit what to discuss", "bk-q-discuss"],
  ] as const) {
    await form(page).getByRole("button", { name: button }).click();
    await expect(heading(page)).toHaveText("About you and your organisation");
    await expect.poll(() => focused(page)).toBe(id);
    await toCheck();
  }
  // The call, and the booking card's "Change date or time": the chosen day, the grid's one tab stop.
  for (const button of ["Edit the call", "Change date or time"]) {
    await form(page).getByRole("button", { name: button }).click();
    await expect(heading(page)).toHaveText("Choose a date and time");
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("Thursday 10 December 2026");
    await expect(page.locator(":focus")).toHaveAttribute("tabindex", "0");
    await form(page).getByRole("button", { name: "Continue" }).click();
    await toCheck();
  }
});

test("one polite status region, there from the first render, reads out the times loading and missing (S3)", async ({ page }) => {
  // The server HTML already has it, before the fallback the section holds until the form starts.
  const served = await (await page.request.get(`${REAL}/book/`)).text();
  expect(served).toContain('<section class="plate white bk" id="booking"><div class="visually-hidden" role="status" id="bk-status"></div><div class="wrap"><div class="bk-grid"><div class="bk-form bk-fallback">');

  await open(page, { book: "slot_taken", slotsAgain: "no_times", slotsAgainDelayMs: 1500 });
  const status = page.locator("#booking [role=status]");
  await expect(status).toHaveCount(1);
  await expect(status).toHaveId("bk-status");
  await expect(status).toHaveText("");
  await expect(page.locator("#booking [aria-live]")).toHaveCount(0); // nothing else is live, so nothing is read twice
  await chooseTime(page);
  await answer(page);
  await form(page).getByRole("button", { name: "Continue" }).click();
  await form(page).getByRole("button", { name: "Confirm booking" }).click();
  // The time has gone: the times reload (slowly), then the day turns out to have none left.
  await expect(status).toHaveText("Checking free times for Thursday 10 December…");
  await expect(form(page).locator(".times .live")).toHaveText("Checking free times for Thursday 10 December…");
  await expect(status).toHaveText("That time has just gone. Please choose another. Your answers are saved. No free times on Thursday 10 December. Please choose another day.");
  await expect(form(page).locator(".empty-times")).toHaveText("No free times on Thursday 10 December. Please choose another day.");
});

test("while the questions and times load, the page says so, and never shows the fallback (BUG-304)", async ({ page }) => {
  await open(page, { slotsDelayMs: 4000 }); // the 3002 harness's "slow" mode
  await expect(form(page).locator(".bk-loading .live")).toHaveText("Checking free times…");
  await expect(page.locator("#bk-status")).toHaveText("Checking free times…");
  await expect(fallback(page)).toHaveCount(0);
  await expect(page.locator('main .btn[href^="mailto:"]')).toHaveCount(0);
  // Then the form, with the status region quiet again.
  await expect(page.getByRole("radiogroup", { name: /^December 2026/ })).toBeVisible({ timeout: 8000 });
  await expect(page.locator("#bk-status")).toHaveText("");
  await expect(fallback(page)).toHaveCount(0);
});

test("Confirm keeps focus while booking, and has it back after \"Please try again.\" (BUG-303)", async ({ page }) => {
  const { posts } = await open(page, { book: "turnstile_failed", bookDelayMs: 1500 });
  await chooseTime(page);
  await answer(page);
  await form(page).getByRole("button", { name: "Continue" }).click();
  const confirm = form(page).locator("#bk-confirm");
  await confirm.focus();
  await page.keyboard.press("Enter");
  await expect(confirm).toHaveText("Booking…");
  await expect(confirm).toHaveAttribute("aria-disabled", "true");
  await expect(confirm).not.toHaveAttribute("disabled"); // aria-disabled only, so focus stays (toBeEnabled counts aria-disabled)
  await expect.poll(() => focused(page)).toBe("bk-confirm");
  await expect(page.locator("#bk-status")).toHaveText("Booking…");
  await page.keyboard.press("Enter"); // a second press while booking sends nothing
  await expect(form(page).locator(".ts [role=alert]")).toHaveText("Please try again.");
  await expect(confirm).toHaveText("Confirm booking");
  await expect(confirm).not.toHaveAttribute("aria-disabled");
  await expect.poll(() => focused(page)).toBe("bk-confirm");
  expect(posts).toHaveLength(1);
});

test("a check Cloudflare reports as failing in the browser books without it (DEC-412, option A), the widget reset", async ({ page }) => {
  const { posts } = await open(page, { turnstile: "fail" });
  await chooseTime(page);
  await answer(page);
  await form(page).getByRole("button", { name: "Continue" }).click();
  await form(page).locator("#bk-confirm").click();
  await expect(page.locator("#bk-done-h2")).toBeVisible();
  expect(posts).toHaveLength(1);
  expect(posts[0]).not.toHaveProperty("turnstileToken");
  expect(await page.evaluate(() => (window as unknown as { __ts: { resets: number } }).__ts.resets)).toBe(1);
});

test("a failed bot check says to try again and resets the check", async ({ page }) => {
  await open(page, { book: "turnstile_failed" });
  await chooseTime(page);
  await answer(page);
  await form(page).getByRole("button", { name: "Continue" }).click();
  await form(page).getByRole("button", { name: "Confirm booking" }).click();
  await expect(form(page).locator(".ts [role=alert]")).toHaveText("Please try again.");
  await expect(heading(page)).toHaveText("Check and confirm");
  await expect(form(page).getByRole("button", { name: "Confirm booking" })).toBeEnabled();
  expect(await page.evaluate(() => (window as unknown as { __ts: { resets: number } }).__ts.resets)).toBe(1);
});

for (const [name, setup] of [
  ["the preview has no settings (not_configured)", { questions: "not_configured", slots: "not_configured" }],
  ["Microsoft does not answer (unavailable)", { slots: "unavailable" }],
] as [string, Setup][]) {
  test(`shows the email fallback when ${name}`, async ({ page }) => {
    const { cloudflare } = await open(page, setup);
    await page.waitForLoadState("networkidle");
    await expectFallback(page);
    await expect(fallback(page).locator(".btn")).toHaveText(["Email us for a time"]);
    expect(cloudflare).toEqual([]);
  });
}

test("fetches Turnstile's script only on step 3, so only a reader who is booking gets its storage item", async ({ page }) => {
  const { cloudflare } = await open(page);
  await expect(form(page)).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(cloudflare).toEqual([]);
  await chooseTime(page);
  await answer(page);
  await page.waitForLoadState("networkidle");
  expect(cloudflare).toEqual([]); // steps 1 and 2: nothing from Cloudflare
  await form(page).getByRole("button", { name: "Continue" }).click();
  await expect(heading(page)).toHaveText("Check and confirm");
  await expect.poll(() => cloudflare).toEqual(["https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"]);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __ts?: { rendered: unknown } }).__ts?.rendered ?? null)).not.toBeNull();
  // Back and forward again: the widget is put back, the script not fetched twice.
  await form(page).getByRole("button", { name: "Back" }).click();
  await form(page).getByRole("button", { name: "Continue" }).click();
  await expect(heading(page)).toHaveText("Check and confirm");
  expect(cloudflare).toHaveLength(1);
});

test("with Cloudflare blocked, the booking goes without the check: the basic path (DEC-412, option A)", async ({ page }) => {
  const problems = await watch(page);
  const { posts, cloudflare } = await open(page, { turnstile: "missing" });
  await chooseTime(page);
  await answer(page);
  await form(page).getByRole("button", { name: "Continue" }).click();
  await expect(heading(page)).toHaveText("Check and confirm");
  await expect.poll(() => cloudflare.length).toBe(1);
  // Nothing different is shown: the check's area goes, and Confirm books.
  await expect(form(page).locator(".ts")).toHaveCount(0);
  await expect(fallback(page)).toHaveCount(0);
  await form(page).getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.locator("#bk-done-h2")).toHaveText("You're booked: Thursday 10 December, 10:00 to 10:30 UK time");
  expect(posts).toHaveLength(1);
  expect(posts[0]).not.toHaveProperty("turnstileToken");
  expect(posts[0]).toEqual(expect.objectContaining({ formToken: "FAKE-FORM-1", leaveBlank: "", start: "2026-12-10T10:00:00+00:00" }));
  expect((await problems()).filter((p) => !p.includes("challenges.cloudflare.com"))).toEqual([]);
});

for (const [name, turnstile] of [
  ["its script is still loading after 10 seconds", "slow"],
  ["the check gives no token in 10 seconds", "hang"],
] as const) {
  test(`Confirm says "Booking…" until it gives up on Cloudflare, then books without it, when ${name}`, async ({ page }) => {
    test.setTimeout(45_000);
    const { posts } = await open(page, { turnstile });
    await chooseTime(page);
    await answer(page);
    await form(page).getByRole("button", { name: "Continue" }).click();
    const confirm = form(page).locator("#bk-confirm");
    await confirm.click();
    await expect(confirm).toHaveText("Booking…");
    await expect(page.locator("#bk-status")).toHaveText("Booking…");
    await page.waitForTimeout(8_000);
    expect(posts).toHaveLength(0); // still waiting for Cloudflare
    await expect(confirm).toHaveText("Booking…");
    await expect(page.locator("#bk-done-h2")).toBeVisible({ timeout: 6_000 });
    expect(posts).toHaveLength(1);
    expect(posts[0]).not.toHaveProperty("turnstileToken");
    expect(posts[0]).toEqual(expect.objectContaining({ formToken: "FAKE-FORM-1" }));
  });
}

test("sent too soon on the basic path, the form waits as told and sends again, still \"Booking…\" (too_fast)", async ({ page }) => {
  const { posts } = await open(page, { turnstile: "missing", book: "too_fast" });
  await chooseTime(page);
  await answer(page);
  await form(page).getByRole("button", { name: "Continue" }).click();
  const confirm = form(page).locator("#bk-confirm");
  await confirm.click();
  await expect.poll(() => posts.length).toBe(1);
  await expect(confirm).toHaveText("Booking…");
  await expect(page.locator("#bk-status")).toHaveText("Booking…");
  await expect(page.locator("#bk-done-h2")).toBeVisible();
  expect(posts).toHaveLength(2);
  expect(posts[1]).toEqual(posts[0]);
});

test("an expired form token brings back the times, refreshed, with the answers kept (expired)", async ({ page }) => {
  const { posts } = await open(page, { turnstile: "missing", book: "expired" });
  await chooseTime(page);
  await answer(page);
  await form(page).getByRole("button", { name: "Continue" }).click();
  await form(page).getByRole("button", { name: "Confirm booking" }).click();
  await expect(heading(page)).toHaveText("Choose a date and time");
  await expect(form(page).locator(".alert")).toHaveText("The free times have been refreshedPlease choose your time again. Your answers are saved.");
  await expect(form(page).locator(".alert")).not.toHaveAttribute("role");
  await expect(page.locator("#bk-status")).toHaveText("The free times have been refreshed Please choose your time again. Your answers are saved.");
  await expect(page.getByRole("radio", { name: "10:00 to 10:30" })).toHaveAttribute("aria-checked", "false");
  await page.getByRole("radio", { name: "10:00 to 10:30" }).click();
  await form(page).getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Organisation name")).toHaveValue("Example Logistics Ltd");
  await form(page).getByRole("button", { name: "Continue" }).click();
  await form(page).getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.locator("#bk-done-h2")).toBeVisible();
  // The reloaded times brought a new form token, which the second booking sends.
  expect(posts.map((p) => p.formToken)).toEqual(["FAKE-FORM-1", "FAKE-FORM-2"]);
});

test("a filled-in hidden field gives way to the fallback, never \"Booked\" (check_failed); its email names the time (C5)", async ({ page }) => {
  const { posts } = await open(page, { turnstile: "missing" });
  await chooseTime(page);
  await answer(page);
  await form(page).locator("#bk-hp").fill("https://spam.example", { force: true });
  await form(page).getByRole("button", { name: "Continue" }).click();
  await form(page).getByRole("button", { name: "Confirm booking" }).click();
  await expectFallback(page);
  await expect(page.locator("#bk-done-h2")).toHaveCount(0);
  await expect.poll(() => focused(page)).toBe("bk-h2");
  const mailto = "mailto:hello@ignova.co.uk?subject=Booking%20request%3A%20Thursday%2010%20December%2C%2010%3A00";
  await expect(fallback(page).locator(".btn")).toHaveAttribute("href", mailto);
  await expect(fallback(page).locator("a.link").first()).toHaveAttribute("href", mailto);
  expect(posts).toHaveLength(1);
  expect(posts[0].leaveBlank).toBe("https://spam.example");
});

test("shows the email fallback when the times take longer than 10 seconds", async ({ page }) => {
  test.setTimeout(45_000);
  await open(page, { slotsDelayMs: 11_000 });
  // Had the form waited, the times would have arrived at 11 seconds and the form with them.
  await page.waitForTimeout(12_500);
  await expectFallback(page);
});

for (const code of ["rate_limited", "unavailable"] as const) {
  test(`gives way to the email fallback when the booking is refused with ${code}, focus on its heading`, async ({ page }) => {
    await open(page, { book: code });
    await chooseTime(page);
    await answer(page);
    await form(page).getByRole("button", { name: "Continue" }).click();
    await form(page).getByRole("button", { name: "Confirm booking" }).click();
    await expectFallback(page);
    await expect.poll(() => focused(page)).toBe("bk-h2");
  });
}

test("a body the function refuses as invalid brings back the step with the field", async ({ page }) => {
  await open(page);
  await chooseTime(page);
  await answer(page);
  await form(page).getByRole("button", { name: "Continue" }).click();
  // The reader's own check passed; the function's (the same contract) refuses a name it would also refuse here, so
  // the test changes the request on its way out to make it fail there only.
  await page.route("**/api/book", async (route) => {
    const body = JSON.parse(route.request().postData()!);
    await route.fallback({ postData: JSON.stringify({ ...body, name: "" }) });
  });
  await form(page).getByRole("button", { name: "Confirm booking" }).click();
  await expect(heading(page)).toHaveText("About you and your organisation");
  await expect(page.locator("#bk-problem a")).toHaveText(["Enter your name"]);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("the stepper shows its current step, the booking card only the date and time on step 2, and nothing scrolls sideways", async ({ page }) => {
    await open(page);
    await expect(form(page).locator(".bk-steps li:visible")).toHaveCount(1);
    await expect(form(page).locator(".bk-steps li:visible .of")).toHaveText(/^Step 1 of 3:\s*$/);
    await expect(form(page).locator(".bk-side")).toBeHidden();
    await expectNoOverflow(page, "/book/ step 1");
    for (const h of await page.locator("main .btn:visible, #booking button.day:not(.off), #booking button.slot").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) expect(h).toBeGreaterThanOrEqual(44);
    await chooseTime(page);
    await expect(form(page).locator(".bk-side")).toBeVisible();
    await expect(form(page).locator(".bk-side dl > div:visible")).toHaveCount(2);
    await expectNoOverflow(page, "/book/ step 2");
    await answer(page);
    await form(page).getByRole("button", { name: "Continue" }).click();
    await expect(form(page).locator(".bk-side")).toBeHidden();
    await expectNoOverflow(page, "/book/ step 3");
    const width = await form(page).getByRole("button", { name: "Confirm booking" }).evaluate((e) => e.getBoundingClientRect().width);
    expect(width).toBeGreaterThan(300);
  });
});

test.describe("on a small phone, 375 by 667", () => {
  test.use({ viewport: { width: 375, height: 667 } });
  test("the day grid fits the screen below the sticky header (C1), and nothing scrolls sideways", async ({ page }) => {
    await open(page);
    const grid = page.locator("#booking .day-grid");
    await expect(grid).toBeVisible();
    const header = (await page.locator("header").first().boundingBox())!.height;
    const box = (await grid.boundingBox())!;
    expect(box.height).toBeLessThanOrEqual(667 - header);
    expect(box.width).toBeLessThanOrEqual(375);
    await expectNoOverflow(page, "/book/ step 1 at 375");
  });
});

test.describe("at 1440px", () => {
  test("the booking card sits beside the form and stays in view", async ({ page }) => {
    await open(page);
    await page.getByRole("radio", { name: "Thursday 10 December 2026" }).click();
    const side = (await form(page).locator(".bk-side").boundingBox())!;
    const main = (await form(page).locator(".bk-form").boundingBox())!;
    expect(side.x).toBeGreaterThan(main.x + main.width);
    expect(await form(page).locator(".bk-side").evaluate((e) => getComputedStyle(e).position)).toBe("sticky");
  });
});
