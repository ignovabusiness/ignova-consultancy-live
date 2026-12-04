import { expect, test } from "@playwright/test";
import { KEEP_TOGETHER } from "../lib/keep-together";
import { STATIC_PAGES } from "../lib/site";
import { REAL, SAMPLE } from "./urls";

// BUG-300: anywhere on the site, in running text as in buttons, a compound number ("30-minute", "60-minute") never
// breaks at its hyphen at phone widths; and a nowrap span never sits loose in a flex or grid box, where it would
// become an item of its own (BUG-299).
const PAGES = [
  ...STATIC_PAGES.map((p) => `${REAL}${p.path}`),
  `${REAL}/insights/`,
  `${REAL}/insights/category/employee-lifecycle-management/`,
  `${REAL}/no-such-page/`,
  `${SAMPLE}/insights/`,
  `${SAMPLE}/insights/test-leavers/`,
];

for (const width of [320, 360, 390]) {
  test(`at ${width}px no compound number breaks at its hyphen, and no nowrap span is a flex item of its own`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 800 });
    const all: string[] = [];
    for (const url of PAGES) {
      await page.goto(url);
      const problems = await page.evaluate((source) => {
        const out: string[] = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const text = node.textContent ?? "";
          for (const m of text.matchAll(new RegExp(source, "gi"))) {
            const range = document.createRange();
            range.setStart(node, m.index);
            range.setEnd(node, m.index + m[0].length);
            const rects = [...range.getClientRects()].filter((r) => r.width > 0);
            if (rects.length === 0) continue; // not shown (a closed menu, a hidden label)
            const lines = new Set(rects.map((r) => Math.round(r.top)));
            if (lines.size > 1) out.push(`"${m[0]}" splits over ${lines.size} lines in: ${text.trim().slice(0, 80)}`);
          }
        }
        for (const span of document.querySelectorAll(".nowrap")) {
          const parent = span.parentElement!;
          const display = getComputedStyle(parent).display;
          if (/flex|grid/.test(display) && parent.childNodes.length > 1) out.push(`a nowrap span is a ${display} item of its own in: ${parent.textContent?.trim().slice(0, 80)}`);
        }
        return out;
      }, KEEP_TOGETHER.source);
      all.push(...problems.map((p) => `${url.replace(/^http:\/\/[^/]+/, "")}: ${p}`));
    }
    expect(all).toEqual([]);
  });
}
