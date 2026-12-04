import { expect, test } from "@playwright/test";
import { expectNoOverflow, settledHeaderBottom, watch } from "./helpers";
import { REAL } from "./urls";

// The reading pages in the new design (DEC-402 batch 2 part A2, design 4e3d1101): Company details and the legal pages,
// each with the reading band and the reading grid, and the legal pages' contents in the side column when the document
// has four or more sections (design 3292f31c; the PM's four in place of its two).

const WIDTHS = [
  { width: 1440, height: 900 },
  { width: 700, height: 900 },
  { width: 390, height: 844 },
];
const LEGAL = ["privacy", "cookies", "accessibility", "security", "terms"];
const WITH_CONTENTS = ["privacy", "cookies", "accessibility"];

for (const viewport of WIDTHS) {
  test.describe(`The reading pages at ${viewport.width}px wide`, () => {
    test.use({ viewport, reducedMotion: "reduce" });

    test("no page scrolls sideways and the policy blocks nothing", async ({ page }) => {
      const problems = await watch(page);
      for (const path of ["/company/", ...LEGAL.map((s) => `/${s}/`)]) {
        await page.goto(`${REAL}${path}`, { waitUntil: "networkidle" });
        await expectNoOverflow(page, path);
      }
      expect(await problems()).toEqual([]);
    });

    test("each contents link on the privacy notice brings its heading into view below the header", async ({ page }) => {
      await page.goto(`${REAL}/privacy/`);
      const links = page.getByRole("navigation", { name: "On this page" }).getByRole("link");
      expect(await links.count()).toBe(6);
      for (const href of await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")!))) {
        await page.goto(`${REAL}/privacy/${href}`);
        const headerBottom = await settledHeaderBottom(page);
        const top = await page.locator(`h2[id="${href.slice(1)}"]`).evaluate((h) => h.getBoundingClientRect().top);
        // 1px tolerance for sub-pixel layout.
        expect(top, href).toBeGreaterThanOrEqual(headerBottom - 1);
        expect(top, href).toBeLessThan(viewport.height / 2);
      }
    });

    test("each contents link followed from the top of the page lands its heading 72px down, and nothing moves after (BUG-295)", async ({ page }) => {
      await page.goto(`${REAL}/privacy/`);
      const links = page.getByRole("navigation", { name: "On this page" }).getByRole("link");
      for (const href of await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")!))) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await expect(page.locator("html")).not.toHaveClass(/scrolled/);
        await page.locator(`.read-side a[href="${href}"]`).click();
        await expect(page.locator("html")).toHaveClass(/scrolled/);
        const headerBottom = await settledHeaderBottom(page);
        expect(headerBottom, href).toBe(56);
        // The header keeps its 72px in the page when it turns compact, so the jump is not undone by its shrinking.
        expect(await page.locator("header.topbar").evaluate((h) => (h as HTMLElement).offsetHeight), href).toBe(72);
        const top = await page.locator(`h2[id="${href.slice(1)}"]`).evaluate((h) => h.getBoundingClientRect().top);
        expect(top, href).toBeGreaterThanOrEqual(72 - 1);
        expect(top, href).toBeLessThan(viewport.height / 2);
      }
    });
  });
}

test.describe("The reading pages, the content", () => {
  test.use({ reducedMotion: "reduce" });

  test("Company details: the band, then the eight facts as a padded card across the column, the addresses as email links", async ({ page }) => {
    await page.goto(`${REAL}/company/`);
    await expect(page.locator(".read-head h1")).toHaveText("Company details");
    await expect(page.locator(".read-head .lede")).toHaveText("The legal details of the company behind Ignova.");
    await expect(page.locator(".read-head .btn")).toHaveCount(0);
    const facts = page.locator("#details .facts");
    await expect(facts.locator("dt")).toHaveText(["Company name", "Trading name", "Company number", "Company type", "Incorporated", "Registered in", "Registered office", "Contact"]);
    await expect(facts.locator("dd")).toHaveText([
      "Ignova Limited",
      "Ignova",
      "17618398",
      "Private company limited by shares",
      "3 December 2026",
      "England and Wales",
      "82a James Carter Road, Mildenhall, Suffolk, IP28 7DE, United Kingdom",
      /hello@ignova\.co\.uk/,
    ]);
    await expect(facts.locator("dd").nth(7)).toHaveText("hello@ignova.co.uk · privacy@ignova.co.uk");
    await expect(facts.getByRole("link", { name: "hello@ignova.co.uk" })).toHaveAttribute("href", "mailto:hello@ignova.co.uk");
    await expect(facts.getByRole("link", { name: "privacy@ignova.co.uk" })).toHaveAttribute("href", "mailto:privacy@ignova.co.uk");
    expect(await facts.locator("div").first().evaluate((d) => getComputedStyle(d).paddingLeft)).toBe("20px");
    // Across the container: as wide as the band's content column allows, not capped at a reading measure.
    const [card, wrap] = await page.evaluate(() => [
      document.querySelector("#details .facts")!.getBoundingClientRect().width,
      document.querySelector("#details .wrap")!.clientWidth,
    ]);
    expect(card).toBeGreaterThan(wrap - 64);
  });

  test("a legal page: the band with the draft marker and the date, contents in the side column from four sections", async ({ page }) => {
    for (const slug of LEGAL) {
      await page.goto(`${REAL}/${slug}/`);
      await expect(page.locator("h1"), slug).toHaveCount(1);
      await expect(page.locator(".read-head .label-caps").first(), slug).toHaveText("Legal");
      await expect(page.locator(".read-head .draft-marker"), slug).toHaveText("Draft for legal review");
      await expect(page.locator(".read-head .meta"), slug).toContainText(/Last updated \d{1,2} [A-Z][a-z]+ \d{4}/);
      await expect(page.locator("#document .read-side .hero-panel.light"), slug).toHaveCount(WITH_CONTENTS.includes(slug) ? 1 : 0);
      await expect(page.locator("#document .read-main .prose"), slug).toHaveCount(1);
      // Paragraphs at about 38rem a line.
      for (const w of await page.locator("#document .prose > p").evaluateAll((ps) => ps.map((p) => p.getBoundingClientRect().width))) {
        expect(w, slug).toBeLessThanOrEqual(38 * 16 + 1);
      }
    }
  });

  test("the privacy notice: numbered contents beside the text from 1024px, first in the markup, tables across the column", async ({ page }) => {
    await page.goto(`${REAL}/privacy/`);
    const links = page.getByRole("navigation", { name: "On this page" }).getByRole("link");
    await expect(links.first()).toHaveText("1. Who we are");
    await expect(links.first()).toHaveAttribute("href", "#1-who-we-are");
    await expect(page.locator(`h2[id="1-who-we-are"]`)).toHaveText("1. Who we are");
    // The reading order is the order seen on a phone: the contents, then the text.
    expect(await page.locator("#document .read-grid > *").evaluateAll((els) => els.map((e) => e.className))).toEqual(["read-side", "read-main"]);
    const side = await page.locator(".read-side").boundingBox();
    const main = await page.locator(".read-main").boundingBox();
    expect(side!.x).toBeGreaterThan(main!.x + main!.width);
    expect(await page.locator(".read-side").evaluate((s) => getComputedStyle(s).position)).toBe("sticky");
    const table = await page.locator("main table").first().boundingBox();
    expect(Math.round(table!.width)).toBe(Math.round(main!.width));
    // The band covers the page's ember glow (it is positioned, as the dark heroes are).
    expect(await page.locator(".read-head").evaluate((b) => getComputedStyle(b).position)).toBe("relative");
  });

  test("on a phone the contents come before the text", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${REAL}/privacy/`);
    const side = await page.locator(".read-side").boundingBox();
    const main = await page.locator(".read-main").boundingBox();
    expect(side!.y + side!.height).toBeLessThanOrEqual(main!.y);
  });

  test("from 1024px the privacy tables have a grey heading row and a line between the columns; phones keep the cards", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${REAL}/privacy/`);
    const th = page.locator("main table th").first();
    expect(await th.evaluate((c) => getComputedStyle(c).backgroundColor)).toBe("rgb(246, 247, 248)");
    for (const cell of [page.locator("main table td").nth(1), page.locator("main table th").nth(1)]) {
      const style = await cell.evaluate((c) => ({ width: getComputedStyle(c).borderLeftWidth, kind: getComputedStyle(c).borderLeftStyle }));
      expect(style).toEqual({ width: "1px", kind: "solid" });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.locator("main td").nth(1).evaluate((c) => getComputedStyle(c).borderLeftStyle)).toBe("none");
  });

  test("with motion on, a contents link followed from the top still lands its heading 72px down (BUG-295)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${REAL}/privacy/`);
    await page.locator('.read-side a[href="#1-who-we-are"]').click();
    await expect(page.locator("html")).toHaveClass(/scrolled/);
    expect(await settledHeaderBottom(page)).toBe(56);
    const top = await page.locator('h2[id="1-who-we-are"]').evaluate((h) => h.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(72 - 1);
  });

  test("up to tablet width each table row is a card, every value under its column's heading", async ({ page }) => {
    await page.setViewportSize({ width: 700, height: 900 });
    await page.goto(`${REAL}/privacy/`);
    expect(await page.locator("main table").first().evaluate((t) => getComputedStyle(t).display)).toBe("block");
    const label = await page.locator("main td").first().evaluate((td) => getComputedStyle(td, "::before").content);
    expect(label).toBe('"What"');
    await page.setViewportSize({ width: 1024, height: 900 });
    expect(await page.locator("main table").first().evaluate((t) => getComputedStyle(t).display)).toBe("table");
  });
});
