import { expect, test } from "@playwright/test";
import { expectNoOverflow, watch } from "./helpers";
import { REAL, SAMPLE } from "./urls";

test.describe("Insights as it ships: no articles yet", () => {
  test("the list says so plainly, right under the hero, with no panel, no search box, no chips and no invented article", async ({ page }) => {
    const problems = await watch(page);
    await page.goto(`${REAL}/insights/`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Plain advice on IT service management, written to be used");
    await expect(page.getByRole("status")).toContainText("No articles yet");
    await expect(page.getByRole("status")).toContainText("There are no articles yet.");
    await expect(page.getByRole("searchbox")).toHaveCount(0);
    await expect(page.locator("article.art-card")).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Categories" })).toHaveCount(0);
    await expect(page.locator(".page-hero aside")).toHaveCount(0);
    // One left-aligned card with its button inside (DEC-402 batch 3).
    await expect(page.getByRole("status").getByRole("link", { name: "Explore our services" })).toHaveAttribute("href", "/services/");
    expect(await page.locator("main > section").evaluateAll((els) => els.map((e) => e.className))).toEqual(["page-hero dark dark-hero", "plate grey", "plate dark end page-close"]);
    await expect(page.locator(".page-close .btn")).toHaveText(["Book a free 30-minute consultation"]);
    await expect(page.locator(".page-close .lede")).toHaveText("A free, 30-minute consultation over Teams about the process you have in mind.");
    expect(await problems()).toEqual([]);
  });

  test("each category says it has no articles yet, and links back to all articles", async ({ page }) => {
    await page.goto(`${REAL}/insights/category/leadership-and-management/`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Leadership and Management");
    await expect(page.getByRole("status")).toContainText("No articles in this category yet");
    await expect(page.getByRole("status")).toContainText("Articles on leadership and management will appear here.");
    // The category keeps its chips in the hero's panel, the current one marked; the breadcrumb is in the hero.
    const chips = page.locator(".page-hero aside").getByRole("navigation", { name: "Categories" });
    await expect(chips.getByRole("link")).toHaveCount(5);
    await expect(chips.locator('[aria-current="page"]')).toHaveText("Leadership and Management");
    await expect(page.locator(".page-hero").getByRole("navigation", { name: "Breadcrumb" })).toContainText("Ignova Insights");
    await page.getByRole("link", { name: "All articles" }).first().click();
    await expect(page).toHaveURL(`${REAL}/insights/`);
  });

  test("the never-listed stand-in address says not found and is not indexed", async ({ page }) => {
    await page.goto(`${REAL}/insights/no-articles-yet/`);
    // Next adds its own "noindex" to a not-found page beside the site's; every one says noindex.
    const robots = await page.locator('meta[name="robots"]').evaluateAll((m) => m.map((e) => e.getAttribute("content")));
    expect(robots.length).toBeGreaterThan(0);
    for (const r of robots) expect(r).toContain("noindex");
    expect(await (await page.request.get(`${REAL}/sitemap.xml`)).text()).not.toContain("no-articles-yet");
  });
});

test.describe("Insights with test articles (a throwaway copy)", () => {
  test("the list leads with the featured article and leaves the draft out", async ({ page }) => {
    const problems = await watch(page);
    await page.goto(`${SAMPLE}/insights/`);
    await expect(page.locator("article.art-card.featured")).toContainText("[Test] Why leaver processes fail quietly");
    await expect(page.locator("article.art-card")).toHaveCount(4);
    await expect(page.getByText("[Test] A draft nobody sees")).toHaveCount(0);
    // The search and the chips in the hero's panel; one h2 over the list ("Articles"), every card an h3, featured too.
    await expect(page.locator(".page-hero aside").getByRole("searchbox", { name: "Search articles" })).toBeVisible();
    await expect(page.locator(".page-hero aside").getByRole("navigation", { name: "Categories" }).getByRole("link")).toHaveCount(5);
    expect(await page.locator("#articles h2").allTextContents()).toEqual(["Articles"]);
    await expect(page.locator("article.art-card h3")).toHaveCount(4);
    // The test articles have no pictures of their own: text-only cards.
    await expect(page.locator("article.art-card img")).toHaveCount(0);
    expect(await problems()).toEqual([]);
  });

  test("the search filters in the browser, keeps the query in the address, and says when nothing matches", async ({ page }) => {
    const problems = await watch(page);
    await page.goto(`${SAMPLE}/insights/`);
    const box = page.getByRole("searchbox", { name: "Search articles" });
    await box.fill("catalogue");
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page.getByText("1 article matches “catalogue”.")).toBeVisible();
    await expect(page.locator("article.art-card")).toHaveCount(1);
    await expect(page.locator("article.art-card")).toContainText("[Test] What a service catalogue is for");
    await expect(page).toHaveURL(`${SAMPLE}/insights/?q=catalogue`);
    await box.fill("employee lifecycle");
    await box.press("Enter");
    await expect(page.locator("article.art-card")).toHaveCount(2);
    await box.fill("onboarding spreadsheets");
    await box.press("Enter");
    await expect(page.getByRole("heading", { name: "No articles match “onboarding spreadsheets”" })).toBeVisible();
    await page.getByRole("button", { name: "Clear the search" }).click();
    await expect(page).toHaveURL(`${SAMPLE}/insights/`);
    await expect(page.locator("article.art-card")).toHaveCount(4);
    await expect(box).toBeFocused();
    expect(await problems()).toEqual([]);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("the search form still submits to /insights/?q=, the policy allows it, the list shows every article, and a note says the search did not run (BUG-289)", async ({ page }) => {
      // No page script runs here, so the policy is watched through the browser's own console reports.
      const reports: string[] = [];
      page.on("console", (m) => {
        if (/Content Security Policy|Refused to/i.test(m.text())) reports.push(m.text());
      });
      await page.goto(`${SAMPLE}/insights/`);
      const box = page.getByRole("searchbox", { name: "Search articles" });
      await box.fill("catalogue");
      const [response] = await Promise.all([page.waitForResponse((r) => r.url().startsWith(`${SAMPLE}/insights/?q=`)), box.press("Enter")]);
      expect(response.status()).toBe(200);
      await expect(page).toHaveURL(`${SAMPLE}/insights/?q=catalogue`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Plain advice on IT service management, written to be used");
      await expect(page.locator("article.art-card")).toHaveCount(4);
      // Playwright switches scripts off without the browser showing <noscript> (a browser with JavaScript off does),
      // so the note is checked in the page's HTML, straight after the form.
      expect(await page.locator("form[role=search] + noscript").textContent()).toContain("The search needs JavaScript, which is switched off in this browser. Browse a category instead.");
      expect(reports).toEqual([]);
    });
  });

  test("a search in the address (?q=) runs when the page loads", async ({ page }) => {
    await page.goto(`${SAMPLE}/insights/?q=offboarding`);
    await expect(page.getByRole("searchbox", { name: "Search articles" })).toHaveValue("offboarding");
    await expect(page.locator("article.art-card")).toHaveCount(1);
    await expect(page.locator("article.art-card")).toContainText("[Test] Why leaver processes fail quietly");
  });

  test("an article shows its byline, body (raw HTML as text), share link, related articles and the closing question", async ({ page }) => {
    const problems = await watch(page);
    await page.goto(`${SAMPLE}/insights/test-leavers/`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("[Test] Why leaver processes fail quietly");
    await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Employee Lifecycle Management");
    await expect(page.locator(".article-body blockquote")).toHaveText("A pull quote for the test.");
    await expect(page.locator(".article-body")).toContainText("Some <b>raw HTML</b>, shown as text.");
    await expect(page.locator(".article-body b")).toHaveCount(0);
    // One share link at a time (the side column's at this width), in a new tab, which it says.
    const share = page.getByRole("link", { name: "Share on LinkedIn (opens in a new tab)" });
    await expect(share).toHaveCount(1);
    await expect(share).toHaveAttribute("href", /^https:\/\/www\.linkedin\.com\/sharing\/share-offsite\/\?url=/);
    await expect(share).toHaveAttribute("target", "_blank");
    await expect(page.locator(".read-side").getByRole("link", { name: /Share on LinkedIn/ })).toBeVisible();
    await expect(page.locator(".read-side").getByRole("complementary", { name: "About the author" })).toBeVisible();
    await expect(page.locator(".article-img")).toHaveCount(0);
    // One other leaver article, then the newest of the rest: a mixed list, so the general heading.
    await expect(page.getByRole("heading", { name: "More from Ignova Insights" })).toBeVisible();
    await expect(page.locator("#related article.art-card").first()).toContainText("[Test] Equipment returns, nothing left behind");
    await expect(page.getByRole("heading", { name: "Is this your leaver process?" })).toBeVisible();
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/insights\/og\/test-leavers\.png$/);
    expect((await page.request.get(`${SAMPLE}/insights/og/test-leavers.png`)).headers()["content-type"]).toBe("image/png");
    expect(await problems()).toEqual([]);
  });

  test("a category with articles lists them, and one without says so", async ({ page }) => {
    await page.goto(`${SAMPLE}/insights/category/employee-lifecycle-management/`);
    await expect(page.locator("article.art-card")).toHaveCount(2);
    await expect(page.getByText("2 articles in this category.")).toBeVisible();
    await page.goto(`${SAMPLE}/insights/category/leadership-and-management/`);
    await expect(page.getByRole("status")).toContainText("No articles in this category yet");
  });

  test("card titles are in the display face, and the breadcrumbs stay in sentence case (design ff533423)", async ({ page }) => {
    const face = (url: string) => async () => {
      await page.goto(url);
      const titles = await page.locator(".art-title").evaluateAll((els) => els.map((e) => getComputedStyle(e).fontFamily));
      expect(titles.length).toBeGreaterThan(0);
      for (const f of titles) expect(f).toMatch(/^[^,]*schibsted/i);
    };
    await face(`${SAMPLE}/insights/`)();
    await face(`${SAMPLE}/insights/test-leavers/`)();
    expect(await page.locator(".crumbs ol").evaluate((e) => getComputedStyle(e).textTransform)).toBe("none");
    await face(`${SAMPLE}/insights/category/employee-lifecycle-management/`)();
    expect(await page.locator(".crumbs ol").evaluate((e) => getComputedStyle(e).textTransform)).toBe("none");
  });
});

test.describe("an article on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("shows the band's share link, not the side column's, and the author card after the text", async ({ page }) => {
    await page.goto(`${SAMPLE}/insights/test-leavers/`);
    const share = page.getByRole("link", { name: "Share on LinkedIn (opens in a new tab)" });
    await expect(share).toHaveCount(1);
    await expect(page.locator(".read-head").getByRole("link", { name: /Share on LinkedIn/ })).toBeVisible();
    const text = (await page.locator(".article-body").boundingBox())!;
    const card = (await page.locator(".author-card").boundingBox())!;
    expect(card.y).toBeGreaterThan(text.y + text.height - 1);
  });
});

// DEC-402 batch 3 at desktop, laptop and phone widths: nothing scrolls sideways, every button, chip and the search field
// is 44px tall, and the policy blocks nothing; on the list with articles and on an article, as on the empty list.
for (const viewport of [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
]) {
  test.describe(`Insights at ${viewport.width}px wide`, () => {
    test.use({ viewport, reducedMotion: "reduce" });
    for (const url of [`${REAL}/insights/`, `${REAL}/insights/category/itsm-consultancy/`, `${SAMPLE}/insights/`, `${SAMPLE}/insights/test-leavers/`]) {
      test(`${url.replace(/^http:\/\/[^/]+/, url.startsWith(SAMPLE) ? "sample" : "")}: fits, with 44px targets`, async ({ page }) => {
        const problems = await watch(page);
        await page.goto(url, { waitUntil: "networkidle" });
        await expectNoOverflow(page, url);
        const heights = await page.locator("main :is(.btn, .chip, input[type=search])").evaluateAll((els) => els.filter((e) => e.getClientRects().length).map((e) => [e.textContent, e.getBoundingClientRect().height] as const));
        for (const [name, h] of heights) expect(h, name ?? "").toBeGreaterThanOrEqual(44);
        expect(await problems()).toEqual([]);
      });
    }
  });
}
