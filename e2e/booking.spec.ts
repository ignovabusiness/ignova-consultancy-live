import { expect, test, type Page } from "@playwright/test";
import { BOOKING_API } from "../lib/booking-contract";
import { createFakeBookingApi, type FakeScenario } from "../lib/booking-fake";
import { expectNoOverflow, watch } from "./helpers";
import { REAL } from "./urls";

// The booking form on /book/ (DEC-409, design a4697e4f), against the contract's fake (lib/booking-fake.ts) answered by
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
  /** "missing": the script fails to load; "slow": it arrives after the form's 10-second limit. */
  turnstile?: "pass" | "fail" | "missing" | "slow";
};

/** Answers /api/book* with the fake, a scenario per address, and Turnstile's script with a stand-in. */
async function open(page: Page, setup: Setup = {}) {
  const posts: Record<string, unknown>[] = [];
  const cloudflare: string[] = [];
  await page.clock.setFixedTime(NOW);
  let slotCalls = 0;
  await page.route("**/api/book**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const again = path === BOOKING_API.slots && slotCalls++ > 0;
    const scenario = (path === BOOKING_API.questions ? setup.questions : path === BOOKING_API.slots ? (again && setup.slotsAgain) || setup.slots : setup.book) ?? "ok";
    if (path === BOOKING_API.slots && setup.slotsDelayMs) await new Promise((r) => setTimeout(r, setup.slotsDelayMs));
    if (again && setup.slotsAgainDelayMs) await new Promise((r) => setTimeout(r, setup.slotsAgainDelayMs));
    if (req.method() === "POST") posts.push(JSON.parse(req.postData() ?? "{}"));
    if (req.method() === "POST" && setup.bookDelayMs) await new Promise((r) => setTimeout(r, setup.bookDelayMs));
    const res = await createFakeBookingApi(scenario, () => NOW)(new Request(req.url(), { method: req.method(), body: req.postData() ?? undefined }));
    // A request the form gave up on (the timeout test) can no longer be answered.
    await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: await res.text() }).catch(() => {});
  });
  await page.route("https://challenges.cloudflare.com/**", async (route) => {
    cloudflare.push(route.request().url());
    if (setup.turnstile === "missing") return route.abort();
    if (setup.turnstile === "slow") await new Promise((r) => setTimeout(r, 11_000));
    const mode = setup.turnstile === "fail" ? "fail" : "pass";
    await route.fulfill({ contentType: "text/javascript", body: turnstileStub(mode) }).catch(() => {});
  });
  await page.goto(`${REAL}/book/`);
  return { posts, cloudflare };
}

/** Turnstile's API, as far as the form uses it: execute() hands back a dummy token, or fails. Resets are counted. */
const turnstileStub = (mode: "pass" | "fail") => `
  window.__ts = { resets: 0, rendered: null };
  window.turnstile = {
    render(el, o) { window.__ts.rendered = { sitekey: o.sitekey, appearance: o.appearance, execution: o.execution }; window.__ts.o = o; return "w1"; },
    execute() { const o = window.__ts.o; setTimeout(() => ${mode === "fail" ? 'o["error-callback"]()' : 'o.callback("dummy-token")'}, 10); },
    reset() { window.__ts.resets += 1; },
    remove() {},
  };`;

const form = (page: Page) => page.locator("#booking");
/** The fallback: the booking section is hidden, holding only its empty status region (S3), and no form. */
async function expectNoForm(page: Page, timeout?: number) {
  await expect(page.locator("#booking")).toBeHidden({ timeout });
  await expect(page.locator("#booking .bk-form, #booking .bk-done")).toHaveCount(0);
}
const heading = (page: Page) => page.locator("#bk-h2");
const focused = (page: Page) => page.evaluate(() => document.activeElement?.id ?? "");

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

  // The panel leads to the form, which takes focus.
  const panel = page.locator("aside.hero-panel");
  await expect(panel.getByRole("link", { name: "Choose a date and time" })).toBeVisible();
  await expect(panel).toContainText("Pick a day and a 30-minute time, tell us a little about your organisation, and confirm. It takes a minute or two.");
  await expect(panel.locator(".btn")).toHaveCount(1);
  await panel.getByRole("link", { name: "Choose a date and time" }).click();
  await expect.poll(() => focused(page)).toBe("bk-h2");
  await expect(heading(page)).toHaveText("Choose a date and time");
  await expect(form(page).locator(".bk-steps [aria-current=step]")).toContainText("Date and time");
  await expect(form(page).locator(".bk-side")).toContainText("Choose a day, then a time.");

  // Step 1: the grid, then the day's times.
  await expect(page.getByRole("radiogroup", { name: /^December 2026: The next 14 days\./ })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Saturday 5 December 2026, no free times, today" })).toHaveAttribute("aria-disabled", "true");
  await expect(form(page)).toContainText("Choose a day to see its free times.");
  await page.getByRole("radio", { name: "Thursday 10 December 2026" }).click();
  await expect(page.getByRole("group", { name: "Times on Thursday 10 December, UK time (GMT)" })).toBeVisible();
  await expect(form(page).locator("button.slot")).toHaveCount(16);
  await page.getByRole("radio", { name: "10:00 to 10:30" }).click();
  await expect(page.getByRole("radio", { name: "10:00 to 10:30" })).toHaveAttribute("aria-checked", "true");
  await expect(form(page).locator(".bk-side")).toContainText("Thursday 10 December 2026");
  await expect(form(page).locator(".bk-side")).toContainText("10:00 to 10:30, UK time (GMT)");
  await form(page).getByRole("button", { name: "Continue" }).click();

  // Step 2: name and email first, then the questions in Bookings' order; one is optional, so no "every answer" line.
  await expect(heading(page)).toHaveText("About you and your organisation");
  await expect.poll(() => focused(page)).toBe("bk-h2");
  await expect(form(page).locator(".f > label")).toHaveText(["Name", "Email", "Organisation name", "Your job title", "Sector", "Organisation size (employees)", "Your department (optional)", "What would you like to discuss?"]);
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
    "SectorPublic sector",
    "Size50 to 249 employees",
    "Our joiner process.\nNew starters wait a week for a laptop.",
  ]);
  await expect(form(page)).toContainText("Microsoft Bookings will send the confirmation, with the calendar invitation and the Teams link, to jane.smith@example.co.uk.");
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __ts?: { rendered: unknown } }).__ts?.rendered ?? null))
    .toEqual({ sitekey: "1x00000000000000000000AA", appearance: "interaction-only", execution: "execute" });
  await form(page).getByRole("button", { name: "Confirm booking" }).click();

  // Booked: the card takes focus, the panel says so too, and nothing invites a second booking.
  await expect(page.locator("#bk-done-h2")).toHaveText("You're booked: Thursday 10 December, 10:00 to 10:30 UK time");
  await expect.poll(() => focused(page)).toBe("bk-done-h2");
  await expect(form(page).locator(".bk-done")).toContainText("Microsoft Bookings is sending a confirmation to jane.smith@example.co.uk");
  await expect(form(page).locator(".bk-steps")).toHaveCount(0);
  await expect(panel).toHaveAccessibleName("Booked");
  await expect(panel).toContainText("You're booked for Thursday 10 December, 10:00 to 10:30 UK time.");
  await expect(panel.locator(".btn")).toHaveCount(0);
  await expect(form(page).getByRole("link", { name: "Explore our services" })).toHaveAttribute("href", "/services/");

  expect(posts).toEqual([
    {
      start: "2026-12-10T10:00:00+00:00",
      name: "Jane Smith",
      email: "jane.smith@example.co.uk",
      answers: { "q-organisation": "Example Logistics Ltd", "q-job-title": "Head of Operations", "q-sector": "Public sector", "q-size": "50 to 249", "q-discuss": "Our joiner process.\nNew starters wait a week for a laptop." },
      turnstileToken: "dummy-token",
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
    "Enter your organisation name",
    "Enter your job title",
    "Choose your sector",
    "Choose your organisation size",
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
  await expect(form(page).getByRole("alert")).toContainText("That time has just gone. Please choose another.Your answers are saved.");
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
  // The server HTML already has it, hidden with its section until the form starts.
  const served = await (await page.request.get(`${REAL}/book/`)).text();
  expect(served).toContain('<section class="plate white bk" id="booking" hidden=""><div class="visually-hidden" role="status" id="bk-status"></div></section>');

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
  await expect(status).toHaveText("No free times on Thursday 10 December. Please choose another day.");
  await expect(form(page).locator(".empty-times")).toHaveText("No free times on Thursday 10 December. Please choose another day.");
});

test("while the questions and times load, the page says so, and never shows the fallback (BUG-304)", async ({ page }) => {
  await open(page, { slotsDelayMs: 4000 }); // the 3002 harness's "slow" mode
  const panel = page.locator("aside.hero-panel");
  await expect(form(page)).toBeVisible();
  await expect(form(page).locator(".bk-loading .live")).toHaveText("Checking free times…");
  await expect(page.locator("#bk-status")).toHaveText("Checking free times…");
  await expect(panel).toContainText("Pick a day and a 30-minute time");
  await expect(panel).not.toContainText("Online booking opens soon");
  await expect(panel.locator('.btn[href^="mailto:"]')).toHaveCount(0);
  // Then the form, with the status region quiet again.
  await expect(page.getByRole("radiogroup", { name: /^December 2026/ })).toBeVisible({ timeout: 8000 });
  await expect(page.locator("#bk-status")).toHaveText("");
  await expect(panel).not.toContainText("Online booking opens soon");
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

test("after a check Cloudflare cannot complete, focus is back on Confirm (BUG-303)", async ({ page }) => {
  await open(page, { turnstile: "fail" });
  await chooseTime(page);
  await answer(page);
  await form(page).getByRole("button", { name: "Continue" }).click();
  await form(page).locator("#bk-confirm").click();
  await expect(form(page).locator(".ts [role=alert]")).toHaveText("Please try again.");
  await expect.poll(() => focused(page)).toBe("bk-confirm");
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

test("a check Cloudflare cannot complete says to try again, without sending anything", async ({ page }) => {
  const { posts } = await open(page, { turnstile: "fail" });
  await chooseTime(page);
  await answer(page);
  await form(page).getByRole("button", { name: "Continue" }).click();
  await form(page).getByRole("button", { name: "Confirm booking" }).click();
  await expect(form(page).locator(".ts [role=alert]")).toHaveText("Please try again.");
  expect(posts).toHaveLength(0);
});

const FALLBACK = "Online booking opens soon. Until then, email hello@ignova.co.uk and we will send you a time.";

for (const [name, setup] of [
  ["the preview has no settings (not_configured)", { questions: "not_configured", slots: "not_configured" }],
  ["Microsoft does not answer (unavailable)", { slots: "unavailable" }],
] as [string, Setup][]) {
  test(`shows the email fallback when ${name}`, async ({ page }) => {
    const { cloudflare } = await open(page, setup);
    await page.waitForLoadState("networkidle");
    await expectNoForm(page);
    await expect(page.locator("aside.hero-panel")).toContainText(FALLBACK);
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

for (const [name, turnstile] of [
  ["does not load", "missing"],
  ["takes longer than 10 seconds", "slow"],
] as const) {
  test(`gives way to the email fallback on step 3 when Turnstile's script ${name}`, async ({ page }) => {
    test.setTimeout(45_000);
    const { posts, cloudflare } = await open(page, { turnstile });
    await chooseTime(page);
    await answer(page);
    expect(cloudflare).toEqual([]);
    await form(page).getByRole("button", { name: "Continue" }).click();
    // Step 3 asks for the script (a failed load can replace step 3 before its heading could be read).
    await expect.poll(() => cloudflare.length).toBe(1);
    await expectNoForm(page, 15_000);
    await expect(page.locator("aside.hero-panel")).toContainText(FALLBACK);
    await expect.poll(() => focused(page)).toBe("hero-panel-title");
    expect(posts).toHaveLength(0);
  });
}

test("shows the email fallback when the times take longer than 10 seconds", async ({ page }) => {
  test.setTimeout(45_000);
  await open(page, { slotsDelayMs: 11_000 });
  // Had the form waited, the times would have arrived at 11 seconds and the form with them.
  await page.waitForTimeout(12_500);
  await expectNoForm(page);
  await expect(page.locator("aside.hero-panel")).toContainText(FALLBACK);
});

for (const code of ["rate_limited", "unavailable"] as const) {
  test(`gives way to the email fallback when the booking is refused with ${code}, focus on the panel`, async ({ page }) => {
    await open(page, { book: code });
    await chooseTime(page);
    await answer(page);
    await form(page).getByRole("button", { name: "Continue" }).click();
    await form(page).getByRole("button", { name: "Confirm booking" }).click();
    await expectNoForm(page);
    await expect(page.locator("aside.hero-panel")).toContainText(FALLBACK);
    await expect.poll(() => focused(page)).toBe("hero-panel-title");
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
