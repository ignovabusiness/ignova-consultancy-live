import { expect, test } from "@playwright/test";
import words from "./words-dec402.json" with { type: "json" };
import { REAL, SAMPLE } from "./urls";

// DEC-402 batches 1 to 3: every visitor text of main 516ebdff's pages in the three batches survives the new design, with
// only the Product Manager's tier 1 changes (the Designer's check_words.py, design 4e3d1101; the list and how it was
// made: e2e/words-dec402.json). Texts shown only in another state of a page (onlyWhen: a launch build's Bookings link,
// a named Founder without a photograph) are checked by the unit tests instead.

type Entry = { source: string; text: string; pages: string[]; onlyWhen?: string };
const entries = (words.texts as Entry[]).filter((e) => !e.onlyWhen);
const pages = [...new Set(entries.flatMap((e) => e.pages))];

test.use({ javaScriptEnabled: false });

test("every text from the three batches' sources is on its pages", async ({ page }) => {
  const shown = new Map<string, string>();
  for (const path of pages) {
    // "sample:" pages are on the throwaway copy with test articles (Insights with articles); the rest on the real build.
    const res = await page.goto(path.startsWith("sample:") ? `${SAMPLE}${path.slice(7)}` : `${REAL}${path.replace(/^real:/, "")}`);
    expect(res?.ok(), path).toBe(true);
    // What a visitor sees: the page's text without its scripts (the page's own data repeats every string) and without
    // text for screen readers only (the hub's "See the page" links name their area to a screen reader).
    shown.set(path, await page.evaluate(() => {
      const body = document.body.cloneNode(true) as HTMLElement;
      // Accessible names count as words too (the article's "About the author" is an aria-label), as in the Designer's check.
      const names = Array.from(body.querySelectorAll("[aria-label], [alt], [title]")).map((el) => ["aria-label", "alt", "title"].map((a) => el.getAttribute(a) ?? "").join(" "));
      body.querySelectorAll("script, style, template, noscript, .visually-hidden").forEach((el) => el.remove());
      return `${body.textContent ?? ""} ${names.join(" ")}`.replace(/\s+/g, " ");
    }));
  }
  const missing = entries.filter((e) => !e.pages.some((p) => shown.get(p)!.includes(e.text))).map((e) => `${e.source}: ${e.text.slice(0, 100)}`);
  expect(entries.length).toBeGreaterThan(280);
  expect(missing).toEqual([]);
});
