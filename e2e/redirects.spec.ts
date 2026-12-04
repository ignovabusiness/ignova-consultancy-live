import { expect, test } from "@playwright/test";
import { settledHeaderBottom } from "./helpers";
import { REAL, SAMPLE } from "./urls";

// The moved addresses (DEC-403, C6): each old address answers with a permanent redirect to its new page, as
// public/_redirects tells Cloudflare Pages and scripts/serve.mjs applies it here; a link's #section survives the move,
// and nothing on the site still links to an old address.

const MOVED = [
  ["/services/joiners-movers-leavers/", "/services/employee-lifecycle-management/"],
  ["/services/joiners-movers-leavers", "/services/employee-lifecycle-management/"],
  ["/services/it-strategy-and-leadership/", "/services/leadership-and-management/"],
  ["/services/it-strategy-and-leadership", "/services/leadership-and-management/"],
  ["/insights/category/joiners-movers-leavers/", "/insights/category/employee-lifecycle-management/"],
  ["/insights/category/it-strategy-and-leadership/", "/insights/category/leadership-and-management/"],
] as const;

test.use({ reducedMotion: "reduce" });

for (const [from, to] of MOVED) {
  test(`${from} moves for good to ${to}`, async ({ page, request }) => {
    const res = await request.get(`${REAL}${from}`, { maxRedirects: 0 });
    expect(res.status()).toBe(301);
    expect(res.headers()["location"]).toBe(to);
    // The security headers come with the redirect too, as Pages adds them to every response.
    expect(res.headers()["strict-transport-security"]).toBeTruthy();
    const landed = await page.goto(`${REAL}${from}`);
    expect(landed?.status()).toBe(200);
    expect(page.url()).toBe(`${REAL}${to}`);
  });
}

test("a link to an old section lands on that section of the new page, #returns included", async ({ page }) => {
  for (const [from, to, id] of [
    ["/services/joiners-movers-leavers/#leavers", "/services/employee-lifecycle-management/#leavers", "leavers"],
    ["/services/joiners-movers-leavers/#returns", "/services/employee-lifecycle-management/#returns", "equipment-returns"],
    ["/services/it-strategy-and-leadership/#business-cases", "/services/leadership-and-management/#business-cases", "business-cases"],
  ]) {
    await page.goto(`${REAL}${from}`);
    expect(page.url()).toBe(`${REAL}${to}`);
    const headerBottom = await settledHeaderBottom(page);
    const top = await page.locator(`#${id} h2`).evaluate((h) => h.getBoundingClientRect().top);
    expect(top, from).toBeGreaterThanOrEqual(headerBottom - 1);
    expect(top, from).toBeLessThan(450);
  }
});

test("the sample site's old category address moves too", async ({ request }) => {
  const res = await request.get(`${SAMPLE}/insights/category/joiners-movers-leavers/`, { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  expect(res.headers()["location"]).toBe("/insights/category/employee-lifecycle-management/");
});

test("nothing on the site links to an old address, and the sitemap lists only the new ones", async ({ page, request }) => {
  const sitemap = await (await request.get(`${REAL}/sitemap.xml`)).text();
  for (const [from, to] of MOVED) {
    expect(sitemap, from).not.toContain(`${from.replace(/\/$/, "")}/<`);
    expect(sitemap).toContain(`${to}<`);
  }
  for (const path of ["/", "/services/", "/services/employee-lifecycle-management/", "/insights/", "/about/"]) {
    await page.goto(`${REAL}${path}`);
    const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
    expect(hrefs.filter((h) => /joiners-movers-leavers|it-strategy-and-leadership/.test(h)), path).toEqual([]);
  }
});

test("the removed Platform optimisation section's link lands on ITSM Consultancy's platforms band (DEC-403, the UX Could)", async ({ page }) => {
  await page.goto(`${REAL}/services/itsm-consultancy/#platform-optimisation`);
  const headerBottom = await settledHeaderBottom(page);
  const top = await page.locator("#platforms h2").evaluate((h) => h.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(headerBottom - 1);
  expect(top).toBeLessThan(450);
});
