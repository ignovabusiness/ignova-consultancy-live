import { expect, type Page } from "@playwright/test";

/**
 * Watches a page for anything the site's Content Security Policy blocked (the browser's own violation events and its
 * console reports) and for script errors. Call before the first goto; check with `expect(problems()).toEqual([])`.
 */
export async function watch(page: Page) {
  const found: string[] = [];
  await page.addInitScript(() => {
    const w = window as unknown as { __csp: string[] };
    w.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => w.__csp.push(`${e.violatedDirective} blocked ${e.blockedURI || "inline"}`));
  });
  page.on("console", (m) => {
    if (/Content Security Policy|Refused to/i.test(m.text())) found.push(`console: ${m.text()}`);
  });
  page.on("pageerror", (e) => found.push(`script error: ${e.message}`));
  return async () => [...found, ...(await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []))];
}

/** The page is no wider than the window: nothing scrolls sideways. */
export async function expectNoOverflow(page: Page, label: string) {
  const { scroll, inner } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
  expect(scroll, `${label} at ${inner}px wide`).toBeLessThanOrEqual(inner);
}

/**
 * The header's bottom edge once it has settled. Opening a page at a #section scrolls it, and the header then shrinks
 * from 72px to 56px (html.scrolled, with a short transition); measuring before that reads the taller header. Waits
 * until no header transition runs and two reads a frame apart agree.
 */
export async function settledHeaderBottom(page: Page): Promise<number> {
  let previous = -1;
  await expect
    .poll(
      async () => {
        const bottom = await page.evaluate(async () => {
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const header = document.querySelector("header.topbar")!;
          const busy = header.getAnimations({ subtree: true }).some((a) => a.playState === "running");
          return busy ? -1 : header.getBoundingClientRect().bottom;
        });
        const settled = bottom >= 0 && bottom === previous;
        previous = bottom;
        return settled;
      },
      { intervals: [50, 100, 100, 200, 250] },
    )
    .toBe(true);
  return previous;
}
