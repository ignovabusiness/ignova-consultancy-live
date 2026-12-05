import { expect, test } from "@playwright/test";
import { expectNoOverflow, watch } from "./helpers";
import { REAL } from "./urls";

// Book (DEC-411, design a01a772c), as the browser tests build it: before launch, with no Microsoft Bookings link, and
// no booking function (/api/book* is not served here), so the form gives way to its fallback, which says to email
// (app/book/page.test.tsx covers the launch build's link; e2e/booking.spec.ts the form).

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
]) {
  test.describe(`Book at ${viewport.width}px wide`, () => {
    test.use({ viewport, reducedMotion: "reduce" });

    test("nothing scrolls sideways, the policy blocks nothing, and every button and link outside a sentence is 44px tall", async ({ page }) => {
      const problems = await watch(page);
      await page.goto(`${REAL}/book/`, { waitUntil: "networkidle" });
      await expectNoOverflow(page, "/book/");
      for (const h of await page.locator("main .btn").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) expect(h).toBeGreaterThanOrEqual(44);
      expect(await problems()).toEqual([]);
    });

    test("the white opener is followed straight away by the booking section", async ({ page }) => {
      await page.goto(`${REAL}/book/`, { waitUntil: "networkidle" });
      const open = (await page.locator(".page-open.book").boundingBox())!;
      const booking = (await page.locator("#booking").boundingBox())!;
      expect(Math.abs(booking.y - (open.y + open.height))).toBeLessThan(1);
      expect(await page.locator(".page-open.book").evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(await page.locator("#booking").evaluate((e) => getComputedStyle(e).backgroundColor));
    });

    test("the statement lists set in three columns from 1024px, one below", async ({ page }) => {
      await page.goto(`${REAL}/book/`);
      const lefts = await page.locator("#the-call .stmts > *").evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().left))).size);
      expect(lefts).toBe(viewport.width >= 1024 ? 3 : 1);
    });
  });
}

test("the opener has no buttons; before launch the fallback says to email, its one button too, and nothing links to a booking site", async ({ page }) => {
  await page.goto(`${REAL}/book/`, { waitUntil: "networkidle" });
  await expect(page.locator(".page-open .btn")).toHaveCount(0);
  await expect(page.locator(".page-open .lede")).toHaveText("A free, 30-minute conversation over Teams. No obligation or commitment needed. Supporting UK businesses.");
  const button = page.locator("main .btn");
  await expect(button).toHaveCount(1);
  await expect(button).toHaveText("Email us for a time");
  await expect(button).toHaveAttribute("href", "mailto:hello@ignova.co.uk");
  await expect(button).toHaveClass(/\bprimary\b/);
  const fallback = page.locator("#booking .bk-fallback");
  await expect(fallback.locator("h2")).toHaveText("Online booking isn't available right now");
  await expect(fallback.locator('a.link[href="mailto:hello@ignova.co.uk"]')).toHaveText("hello@ignova.co.uk");
  await expect(fallback.getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact/");
  await expect(fallback.getByRole("link", { name: "privacy notice" })).toHaveAttribute("href", "/privacy/");
  expect(await page.locator('main a[href^="http"]').count()).toBe(0);
});

test("the page ends with How we work with you before the footer: no close", async ({ page }) => {
  await page.goto(`${REAL}/book/`);
  expect(await page.locator("main > section").evaluateAll((els) => els.map((e) => e.className))).toEqual(["page-open book", "plate white bk", "plate white", "plate chalk"]); // bk: the booking form's section
  await expect(page.locator("main > section").last().locator("h2")).toHaveText("How we work with you");
  await expect(page.locator("main .step-card")).toHaveCount(4);
  await expect(page.locator("main .hourly")).toHaveCount(1);
});

test.describe("with motion", () => {
  test.use({ reducedMotion: "no-preference" });
  test("every part has arrived at the foot of the page", async ({ page }) => {
    await page.goto(`${REAL}/book/`, { waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveClass(/\bmotion\b/);
    await page.keyboard.press("End");
    await expect(page.locator("[data-reveal]:not(.in), [data-wipe]:not(.in)")).toHaveCount(0);
  });
});

test("the outline is one h1, then h2s; the statement labels look like labels; the header's Book link is the current page", async ({ page }) => {
  // Settled: the form shows its loading state until /api/book answers (here it is absent, so the fallback) (BUG-304).
  await page.goto(`${REAL}/book/`, { waitUntil: "networkidle" });
  await expect(page.locator("#booking .bk-fallback")).toBeVisible();
  expect(await page.locator("main :is(h1, h2, h3)").evaluateAll((els) => els.filter((e) => !e.closest(".step-card")).map((e) => `${e.tagName} ${e.textContent}`))).toEqual([
    "H1 A free 30-minute consultation about one of your services or processes",
    "H2 Online booking isn't available right now",
    "H2 What the call covers",
    "H2 The practical details",
    "H2 What happens after you book",
    "H2 How we work with you",
  ]);
  const label = await page.locator("#the-call h2").first().evaluate((e) => ({ size: getComputedStyle(e).fontSize, transform: getComputedStyle(e).textTransform, family: getComputedStyle(e).fontFamily }));
  expect(label).toEqual(expect.objectContaining({ size: "13px", transform: "uppercase" }));
  expect(label.family).toMatch(/manrope/i);
  // The header's button (the menu's own Book link is marked too; the UX Consultant's C7): outlined, so the form's is
  // the one orange action.
  const button = page.locator('header a.btn[href="/book/"]');
  await expect(button).toHaveAttribute("aria-current", "page");
  await expect(button).toHaveClass(/\bsecondary\b/);
  await expect(button).not.toHaveClass(/\bprimary\b/);
});
