import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseRedirects, redirectFor } from "./redirects.mjs";

const rules = parseRedirects(readFileSync(new URL("../public/_redirects", import.meta.url), "utf8"));

describe("the moved addresses (DEC-403, C6)", () => {
  it.each([
    ["/services/joiners-movers-leavers/", "/services/employee-lifecycle-management/"],
    ["/services/joiners-movers-leavers", "/services/employee-lifecycle-management/"],
    ["/services/it-strategy-and-leadership/", "/services/leadership-and-management/"],
    ["/services/it-strategy-and-leadership", "/services/leadership-and-management/"],
    ["/insights/category/joiners-movers-leavers/", "/insights/category/employee-lifecycle-management/"],
    ["/insights/category/joiners-movers-leavers", "/insights/category/employee-lifecycle-management/"],
    ["/insights/category/it-strategy-and-leadership/", "/insights/category/leadership-and-management/"],
    ["/insights/category/it-strategy-and-leadership", "/insights/category/leadership-and-management/"],
  ])("%s moves for good to %s", (from, to) => {
    expect(redirectFor(rules, from)).toEqual({ to, status: 301 });
  });

  it("keeps the query string, and leaves every other address alone", () => {
    expect(redirectFor(rules, "/services/joiners-movers-leavers/?q=1")).toEqual({ to: "/services/employee-lifecycle-management/?q=1", status: 301 });
    expect(redirectFor(rules, "/services/")).toBeNull();
    expect(redirectFor(rules, "/services/joiners-movers-leavers-2/")).toBeNull();
  });

  it("reads Pages' format: comments, a default 302, and a splat", () => {
    const r = parseRedirects("# note\n/a /b\n/c/* /d/:splat 301\n");
    expect(redirectFor(r, "/a")).toEqual({ to: "/b", status: 302 });
    expect(redirectFor(r, "/c/x/y")).toEqual({ to: "/d/x/y", status: 301 });
  });

  it("sends every moved address to a page the site has, and never from one", async () => {
    const { STATIC_PAGES } = await import("../lib/site.ts");
    const { categories, categoryHref } = await import("../lib/categories.ts");
    const pages = new Set([...STATIC_PAGES.map((p) => p.path), ...categories().map(categoryHref)]);
    for (const r of rules) {
      expect(pages.has(r.to.replace(":splat", "")), r.to).toBe(true);
      expect(pages.has(r.from.replace(/\*$/, "")), r.from).toBe(false);
    }
  });
});
