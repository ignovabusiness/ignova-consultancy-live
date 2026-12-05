import { expect, test, type Page } from "@playwright/test";
import { expectNoOverflow, watch } from "./helpers";
import { REAL } from "./urls";

// Home (DEC-400 part B, design e7): the plates, the openers, the three-column rows, the quotation, the hero placeholder
// and the motion, at desktop, laptop and phone widths, with reduced motion on and off, and without JavaScript.

const WIDTHS = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];

/** Scrolls to the foot of the page a window at a time, so that every part has entered the window once. */
async function scrollThrough(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight / 2) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
}

/** The parts motion would hide that are not fully shown: none, once the page has settled. */
const hiddenParts = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-reveal],[data-wipe] > .w"))
      .filter((el) => {
        const s = getComputedStyle(el);
        // A finished wipe cuts nothing: no clip, or an inset with no positive side (it reaches past the box, BUG-296).
        const cuts = s.clipPath !== "none" && (!s.clipPath.startsWith("inset(") || (s.clipPath.match(/-?[\d.]+(?:px|%)/g) ?? []).some((v) => parseFloat(v) > 0));
        return s.opacity !== "1" || cuts;
      })
      .map((el) => (el.textContent ?? "").slice(0, 40)),
  );

/** How many columns a row of cards sets in: the distinct left edges of its children. */
const columns = (page: Page, selector: string) =>
  page.locator(selector).evaluate((row) => new Set(Array.from(row.children).map((c) => Math.round(c.getBoundingClientRect().left))).size);

const right = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => Math.round(el.getBoundingClientRect().right));

for (const viewport of WIDTHS) {
  test.describe(`Home at ${viewport.width}px wide`, () => {
    test.use({ viewport, reducedMotion: "reduce" });

    test("nothing scrolls sideways, the policy blocks nothing, and the content runs to the hero's right edge", async ({ page }) => {
      const problems = await watch(page);
      await page.goto(`${REAL}/`, { waitUntil: "networkidle" });
      await expectNoOverflow(page, "/");
      const edge = await right(page, ".hero-ph");
      expect(await right(page, "#what .ledes")).toBe(edge);
      expect(await right(page, "#what .row")).toBe(edge);
      expect(await right(page, "#jml .ledes")).toBe(edge);
      expect(await right(page, "#jml .cols-4")).toBe(edge);
      expect(await problems()).toEqual([]);
    });

    test("the openers sit beside their ledes from 1024px, the heading first in the page", async ({ page }) => {
      await page.goto(`${REAL}/`);
      for (const id of ["what", "jml"]) {
        const h2 = await page.locator(`#${id} .opener h2`).boundingBox();
        const ledes = await page.locator(`#${id} .opener .ledes`).boundingBox();
        if (viewport.width >= 1024) expect(ledes!.x, id).toBeGreaterThan(h2!.x + h2!.width - 1);
        else expect(ledes!.y, id).toBeGreaterThan(h2!.y + h2!.height - 1);
      }
    });

    test("the three-column rows go to two columns before one", async ({ page }) => {
      await page.goto(`${REAL}/`);
      const expected = viewport.width >= 1024 ? 3 : viewport.width >= 640 ? 2 : 1;
      for (const id of ["do", "why"]) expect(await columns(page, `#${id} .cols-3`), id).toBe(expected);
    });

    test("the specialism's four items: one column on a phone, two by two from 640px, four across from 1280px (DEC-403 C2)", async ({ page }) => {
      await page.goto(`${REAL}/`);
      expect(await columns(page, "#jml .cols-4")).toBe(viewport.width >= 1280 ? 4 : viewport.width >= 640 ? 2 : 1);
    });

    test("the hero's buttons are above the fold with the longer lede, and the primary keeps its full size (DEC-403 C1)", async ({ page }) => {
      await page.goto(`${REAL}/`);
      const primary = await page.locator(".home-hero .btn.primary").boundingBox();
      expect(primary!.height).toBeGreaterThanOrEqual(52);
      if (viewport.width >= 1024) expect(primary!.y + primary!.height).toBeLessThanOrEqual(viewport.height);
    });

    test("the closing question is at most four lines (DEC-403, section 8)", async ({ page }) => {
      await page.goto(`${REAL}/`);
      const lines = await page.locator(".end .close h2").evaluate((h) => Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)));
      expect(lines).toBeLessThanOrEqual(4);
    });

    test("every button is at least 44px tall", async ({ page }) => {
      await page.goto(`${REAL}/`);
      for (const box of await page.locator("main .btn").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
    });
  });
}

test.describe("Home at 800px wide", () => {
  test.use({ viewport: { width: 800, height: 900 } });
  test("the three-column rows are two columns between phone and laptop widths", async ({ page }) => {
    await page.goto(`${REAL}/`);
    for (const id of ["do", "why"]) expect(await columns(page, `#${id} .cols-3`), id).toBe(2);
    expect(await columns(page, "#jml .cols-4")).toBe(2);
  });
});

test("headings are in Schibsted Grotesk, text in Manrope, and Caveat is for the one quotation only", async ({ page }) => {
  await page.goto(`${REAL}/`, { waitUntil: "networkidle" });
  const fonts = await page.evaluate(() => {
    const family = (el: Element) => getComputedStyle(el).fontFamily;
    const caveat = Array.from(document.querySelectorAll("main *")).filter((el) => /caveat/i.test(family(el)) && !el.closest(".hand-quote"));
    return {
      h1: family(document.querySelector("main h1")!),
      h2: family(document.querySelector("main h2")!),
      h2Weight: getComputedStyle(document.querySelector("main h2")!).fontWeight,
      lede: family(document.querySelector("main .lede")!),
      quote: family(document.querySelector(".hand-quote")!),
      caveatElsewhere: caveat.length,
    };
  });
  expect(fonts.h1).toMatch(/schibsted/i);
  expect(fonts.h2).toMatch(/schibsted/i);
  expect(fonts.h2Weight).toBe("800");
  expect(fonts.lede).toMatch(/manrope/i);
  expect(fonts.quote).toMatch(/caveat/i);
  expect(fonts.caveatElsewhere).toBe(0);
  expect(await page.evaluate(() => document.fonts.check('600 32px "Caveat"') || Array.from(document.fonts).some((f) => /caveat/i.test(f.family) && f.status === "loaded"))).toBe(true);
});

test("labels are typed in sentence case and shown in capitals", async ({ page }) => {
  await page.goto(`${REAL}/`);
  const labels = await page.locator("main .label-caps").evaluateAll((els) => els.map((e) => ({ text: e.textContent ?? "", transform: getComputedStyle(e).textTransform })));
  expect(labels.length).toBe(11); // the Founder's wording of 4 December: the descriptor, two plate labels, the four stages, Hourly consultancy, Design, Advise, Empower
  for (const l of labels) {
    expect(l.transform, l.text).toBe("uppercase");
    expect(/^[A-Z]{2,4}$/.test(l.text) || l.text !== l.text.toUpperCase(), l.text).toBe(true);
  }
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("nothing is hidden and nothing moves", async ({ page }) => {
    await page.goto(`${REAL}/`, { waitUntil: "networkidle" });
    expect(await page.evaluate(() => document.documentElement.classList.contains("motion"))).toBe(false);
    expect(await hiddenParts(page)).toEqual([]);
  });
});

test.describe("with motion", () => {
  test.use({ reducedMotion: "no-preference" });
  test("parts arrive as they scroll into view, and all have arrived at the foot of the page", async ({ page }) => {
    const problems = await watch(page);
    await page.goto(`${REAL}/`, { waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveClass(/\bmotion\b/);
    // The close is far below the first window: not yet arrived.
    await expect(page.locator(".end .close .lede").first()).not.toHaveClass(/\bin\b/);
    await scrollThrough(page);
    await expect(page.locator("[data-reveal]:not(.in), [data-wipe]:not(.in), [data-draw]:not(.in)")).toHaveCount(0);
    await expect.poll(() => hiddenParts(page), { timeout: 5_000 }).toEqual([]);
    expect(await problems()).toEqual([]);
  });

  test("printing shows everything at once", async ({ page }) => {
    await page.goto(`${REAL}/`, { waitUntil: "networkidle" });
    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    await expect(page.locator("html")).not.toHaveClass(/\bmotion\b/);
    await expect(page.locator("[data-reveal]:not(.in)")).toHaveCount(0);
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, reducedMotion: "no-preference" });
  test("the page is its settled state", async ({ page }) => {
    await page.goto(`${REAL}/`);
    expect(await page.evaluate(() => document.documentElement.classList.contains("motion"))).toBe(false);
    expect(await hiddenParts(page)).toEqual([]);
  });
});

test("the hero picture is a placeholder hidden from screen readers", async ({ page }) => {
  await page.goto(`${REAL}/`);
  await expect(page.locator(".hero-ph")).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator(".home-hero img")).toHaveCount(0);
  const box = await page.locator(".hero-ph").boundingBox();
  expect(Math.abs(box!.width - box!.height)).toBeLessThanOrEqual(1);
});
