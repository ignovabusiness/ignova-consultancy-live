import { expect, test } from "@playwright/test";
import { carries, NOT_FOUND_TITLE, SEO, SUFFIX } from "../lib/seo";
import { SITE_URL } from "../lib/site";
import { REAL } from "./urls";

// DEC-392 item 7, on the built site: each page shows the title and description from lib/seo.ts, its canonical
// address, and carries its phrase where the PM said (D1, D2): the lede under the heading, or Home's label.
for (const p of SEO) {
  test(`${p.path}: the search engine title, description and phrase`, async ({ page }) => {
    await page.goto(`${REAL}${p.path}`);
    await expect(page).toHaveTitle(`${p.title}${SUFFIX}`);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", p.description);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${SITE_URL}${p.path}`);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", `${p.title}${SUFFIX}`);
    if (p.check === "none") return;
    const text =
      p.check === "label"
        ? await page.locator("main h1").locator("xpath=preceding-sibling::p[contains(@class,'eyebrow') or contains(@class,'label-caps')][1]").innerText()
        : // The lede under the heading: all its paragraphs where one approved paragraph is shown as several (About's
          // standard paragraph, DEC-403), else the first paragraph after the heading.
          (await page.locator("main h1").locator("xpath=following-sibling::p[contains(@class,'lede')]").allInnerTexts()).join(" ") ||
          (await page.locator("main h1").locator("xpath=following::p[1]").innerText());
    expect(carries(text, p.phrase), `"${text}" carries "${p.phrase}"`).toBe(true);
  });
}

// WCAG 2.4.2: an address that does not exist, and the Insights stand-in that is never listed (a built file, so the
// static server gives it 200), say so in their title.
for (const path of ["/no-such-page/", "/insights/no-articles-yet/"]) {
  test(`${path}: the title is "Page not found | Ignova"`, async ({ page }) => {
    await page.goto(`${REAL}${path}`);
    await expect(page).toHaveTitle(NOT_FOUND_TITLE);
  });
}
