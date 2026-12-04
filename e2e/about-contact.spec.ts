import { expect, test } from "@playwright/test";
import { expectNoOverflow, watch } from "./helpers";
import { REAL } from "./urls";

// About, Contact and the 404 page (DEC-402 batch 2, designs 4e3d1101 and 3292f31c) at desktop, laptop and phone widths.

const PAGES = ["/about/", "/contact/", "/no-such-page/"];

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
]) {
  test.describe(`at ${viewport.width}px wide`, () => {
    test.use({ viewport, reducedMotion: "reduce" });

    for (const path of PAGES) {
      test(`${path}: nothing scrolls sideways, the policy blocks nothing, every button is 44px tall`, async ({ page }) => {
        const problems = await watch(page);
        await page.goto(`${REAL}${path}`, { waitUntil: "networkidle" });
        await expectNoOverflow(page, path);
        for (const h of await page.locator("main .btn").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) expect(h).toBeGreaterThanOrEqual(44);
        expect(await problems()).toEqual([]);
      });
    }

    test("About: the In short panel beside the copy from 1024px, below it on a phone; the profile alone while there is no photograph", async ({ page }) => {
      await page.goto(`${REAL}/about/`);
      const copy = (await page.locator(".page-hero .copy").boundingBox())!;
      const panel = (await page.locator(".hero-panel").boundingBox())!;
      if (viewport.width >= 1024) expect(panel.x).toBeGreaterThan(copy.x + copy.width - 1);
      else expect(panel.y).toBeGreaterThan(copy.y + copy.height - 1);
      await expect(page.locator("#the-founder .profile")).toBeVisible();
      await expect(page.locator("#the-founder :is(.profile-grid, img)")).toHaveCount(0);
    });

    test("Contact: the address is a 44px mailto link on its own line in the display face", async ({ page }) => {
      await page.goto(`${REAL}/contact/`);
      const email = page.locator(".hero-panel.write a.email");
      await expect(email).toHaveAttribute("href", "mailto:hello@ignova.co.uk");
      expect((await email.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await email.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/schibsted/i);
    });
  });
}

test("About: the plates in order, the page's buttons in the hero and at the end", async ({ page }) => {
  await page.goto(`${REAL}/about/`);
  expect(await page.locator("main > section").evaluateAll((els) => els.map((e) => e.className))).toEqual(["page-hero dark dark-hero", "plate white", "plate grey", "plate chalk"]);
  await expect(page.locator(".hero-panel .btn")).toHaveCount(0);
  await expect(page.locator("#how-ignova-is-run .actions .btn")).toHaveText(["Book a free 30-minute consultation", "Contact us"]);
  await expect(page.locator("#how-ignova-is-run").getByRole("link", { name: "Company details" })).toHaveAttribute("href", "/company/");
});

test("Contact: the consultation only in the hero, then the panel; no form", async ({ page }) => {
  await page.goto(`${REAL}/contact/`);
  await expect(page.locator(".page-hero .copy .btn")).toHaveText(["Book a free 30-minute consultation"]);
  await expect(page.locator("aside.hero-panel")).toHaveAccessibleName("Write to us");
  await expect(page.locator("main form, main input")).toHaveCount(0);
  await expect(page.locator(".hero-panel").getByRole("link", { name: "privacy@ignova.co.uk" })).toHaveAttribute("href", "mailto:privacy@ignova.co.uk");
});

test("404: the dark hero with the two ways on, and a 404 status", async ({ page }) => {
  const res = await page.goto(`${REAL}/no-such-page/`);
  expect(res?.status()).toBe(404);
  await expect(page.locator("main h1")).toHaveText("This page does not exist");
  await expect(page.locator("main .btn")).toHaveText(["Go to the home page", "Explore our services"]);
  await expect(page.locator("main aside")).toHaveCount(0);
});

test.describe("with motion", () => {
  test.use({ reducedMotion: "no-preference" });
  for (const path of ["/about/", "/contact/"]) {
    test(`${path}: every part has arrived at the foot of the page`, async ({ page }) => {
      await page.goto(`${REAL}${path}`, { waitUntil: "networkidle" });
      await expect(page.locator("html")).toHaveClass(/\bmotion\b/);
      await page.keyboard.press("End");
      await expect(page.locator("[data-reveal]:not(.in), [data-wipe]:not(.in)")).toHaveCount(0);
    });
  }
});
