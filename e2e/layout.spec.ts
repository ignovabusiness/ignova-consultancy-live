import { expect, test } from "@playwright/test";
import { STATIC_PAGES } from "../lib/site";
import { expectNoOverflow, watch } from "./helpers";
import { REAL, SAMPLE } from "./urls";

// Every page of the site, with the security headers applied (public/_headers, by scripts/serve.mjs): nothing scrolls
// sideways at desktop, laptop and phone widths, and the Content Security Policy blocks nothing the pages use.
const PAGES = [
  ...STATIC_PAGES.map((p) => `${REAL}${p.path}`),
  `${REAL}/insights/`,
  `${REAL}/insights/category/employee-lifecycle-management/`,
  `${SAMPLE}/insights/`,
  `${SAMPLE}/insights/category/employee-lifecycle-management/`,
  `${SAMPLE}/insights/test-leavers/`,
];
const WIDTHS = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];

for (const viewport of WIDTHS) {
  test.describe(`at ${viewport.width}px wide`, () => {
    test.use({ viewport });

    test("no page scrolls sideways and the policy blocks nothing", async ({ page }) => {
      test.setTimeout(90_000);
      const problems = await watch(page);
      for (const url of PAGES) {
        const response = await page.goto(url, { waitUntil: "networkidle" });
        expect(response?.status(), url).toBe(200);
        expect(response?.headers()["content-security-policy"], `${url} carries the policy`).toContain("default-src 'self'");
        await expectNoOverflow(page, url.replace(/^http:\/\/127\.0\.0\.1:\d+/, ""));
      }
      expect(await problems()).toEqual([]);
    });
  });
}

test("the menus open without the policy blocking anything", async ({ page }) => {
  const problems = await watch(page);
  await page.goto(`${REAL}/`);
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Services" }).click();
  await expectNoOverflow(page, "/ with the Services menu open");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Menu" }).click();
  await expectNoOverflow(page, "/ with the phone menu open");
  expect(await problems()).toEqual([]);
});

test.describe("the privacy notice's tables on a phone (BUG-291)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("show one card per row, every value on screen under its column's heading", async ({ page }) => {
    await page.goto(`${REAL}/privacy/`);
    const tables = page.locator("main table");
    expect(await tables.count()).toBeGreaterThanOrEqual(2);
    for (const cell of await page.locator("main td").all()) {
      const box = await cell.boundingBox();
      expect(box, "a cell is laid out").not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
      expect(await cell.getAttribute("data-label")).toMatch(/^(What|Why|Lawful basis|Who|What they do|Where)$/);
    }
    // Still a table to a screen reader.
    await expect(page.getByRole("table").first().getByRole("columnheader", { name: "Lawful basis" })).toHaveCount(1);
  });
});

// BUG-299: wherever the long Book label shows, "30-minute" never splits at its hyphen ("30- / minute"), at any phone
// width, on any page (the hero and close buttons wrap onto two lines there, DEC-403 C1).
test.describe('"30-minute" stays on one line in the Book links (BUG-299)', () => {
  for (const width of [320, 360, 390]) {
    test(`at ${width}px`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height: 800 });
      for (const url of PAGES) {
        await page.goto(url);
        const split = await page.locator("a").evaluateAll((links) =>
          links
            .filter((a) => a.getClientRects().length > 0 && /30-minute consultation/.test(a.textContent ?? ""))
            .flatMap((a) => {
              const word = [...a.querySelectorAll(".nowrap")].find((s) => s.textContent === "30-minute");
              if (!word) return [`${a.textContent?.trim()}: no unbreakable "30-minute"`];
              // In a flex link (the buttons, the phone menu) the label must be one item, or "Book a free", "30-minute"
              // and "consultation" sit side by side as three columns.
              if (word.parentElement === a && getComputedStyle(a).display.includes("flex")) return [`${a.textContent?.trim()}: the label is split into flex items`];
              const lines = new Set([...word.getClientRects()].map((r) => Math.round(r.top)));
              return lines.size > 1 ? [`${a.textContent?.trim()}: "30-minute" on ${lines.size} lines`] : [];
            }),
        );
        expect(split, url).toEqual([]);
      }
    });
  }
});
