import { expect, type Page, test } from "@playwright/test";
import { REAL, SAMPLE } from "./urls";

// BUG-296: the finished heading wipe clipped descenders (the "g" in "Why choose Ignova") at the line box. For every
// heading with a descender, the heading's box grown by 0.4em below (and a little on the other sides) must look the same
// with the page's clips as with no clip at all: with motion on, once the wipe has finished, and with motion off.
const PAGES = [
  `${REAL}/`,
  `${REAL}/services/`,
  `${REAL}/services/employee-lifecycle-management/`,
  `${REAL}/about/`,
  `${REAL}/book/`,
  `${REAL}/contact/`,
  `${REAL}/privacy/`,
  `${REAL}/no-such-page/`,
  `${SAMPLE}/insights/`,
  `${SAMPLE}/insights/test-leavers/`,
  `${SAMPLE}/insights/category/employee-lifecycle-management/`,
];

// The reference: no wipe clip, and none of the sections that clip their overflow (the plates, the heroes, the page).
const UNCLIP =
  "[data-wipe] > .w { clip-path: none !important; transition: none !important; } .plate, .page-open, .home-hero, .page { overflow: visible !important; }";

/** Every running transition and animation has finished, and two frames have been drawn. */
const settle = (page: Page) =>
  page.evaluate(async () => {
    await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });

async function compareHeadings(page: Page, url: string) {
  await page.goto(url, { waitUntil: "networkidle" });
  const count = await page.evaluate(() => {
    const all = [...document.querySelectorAll("main h1, main h2, main h3")].filter(
      (h) => /[gjpqy]/.test(h.textContent ?? "") && !h.closest(".visually-hidden") && !h.classList.contains("visually-hidden") && (h as HTMLElement).offsetParent !== null,
    );
    all.forEach((h, i) => h.setAttribute("data-ink", String(i)));
    return all.length;
  });
  expect(count, url).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const h = page.locator(`[data-ink="${i}"]`);
    // The heading a third of the way down the window, clear of the sticky header; its wipe and reveals finish.
    await h.evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - window.innerHeight / 3));
    await settle(page);
    const clip = await h.evaluate((e) => {
      const r = e.getBoundingClientRect();
      const em = parseFloat(getComputedStyle(e).fontSize);
      const x = Math.max(0, r.left - 0.15 * em);
      const y = Math.max(0, r.top - 0.2 * em);
      return { x, y, width: Math.min(window.innerWidth, r.right + 0.15 * em) - x, height: Math.min(window.innerHeight, r.bottom + 0.4 * em) - y };
    });
    const withClip = await page.screenshot({ clip, animations: "disabled" });
    const style = await page.addStyleTag({ content: UNCLIP });
    await settle(page);
    const without = await page.screenshot({ clip, animations: "disabled" });
    await style.evaluate((s) => (s as Element).remove());
    const text = (await h.innerText()).replace(/\s+/g, " ").slice(0, 60);
    expect(withClip.equals(without), `${url}: "${text}" is cut by its clip`).toBe(true);
  }
}

for (const width of [1440, 390]) {
  for (const motion of ["no-preference", "reduce"] as const) {
    test.describe(`headings at ${width}px, motion ${motion === "reduce" ? "off" : "on"}`, () => {
      test.use({ viewport: { width, height: 900 }, reducedMotion: motion });
      for (const url of PAGES) {
        test(`${url.replace(/^http:\/\/[^/]+/, url.startsWith(SAMPLE) ? "sample" : "")}: no descender is clipped`, async ({ page }) => {
          await compareHeadings(page, url);
          if (motion === "no-preference") await expect(page.locator("html")).toHaveClass(/\bmotion\b/);
        });
      }
    });
  }
}
