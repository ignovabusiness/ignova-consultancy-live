import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { headersFor, parseHeaders } from "./headers.mjs";

const rules = parseHeaders(readFileSync(path.join(import.meta.dirname, "..", "public", "_headers"), "utf8"));

describe("the site's _headers, as Cloudflare Pages applies them", () => {
  it("give every page the security headers, with no eval, and forms to the site itself only", () => {
    const h = headersFor(rules, "/services/");
    expect(h.get("content-security-policy")).toContain("form-action 'self'");
    expect(h.get("content-security-policy")).not.toContain("unsafe-eval");
    expect(h.get("cross-origin-opener-policy")).toBe("same-origin");
    expect(h.get("strict-transport-security")).toMatch(/max-age=31536000/);
    expect(h.get("x-robots-tag")).toBeUndefined();
  });

  it("give the editor one policy of its own: GitHub's API, popups kept, never indexed, still no eval", () => {
    const h = headersFor(rules, "/admin/index.html");
    const csp = h.get("content-security-policy");
    expect(csp).not.toContain(", "); // one policy, not the site's joined to it
    expect(csp).toContain("connect-src 'self' https://api.github.com");
    expect(csp).not.toContain("unsafe-eval");
    expect(h.get("cross-origin-opener-policy")).toBe("same-origin-allow-popups");
    expect(h.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(csp).toContain("form-action 'none'");
  });

  it("give the booking form the site's policy plus Cloudflare Turnstile's script and frame, and nothing else (DEC-409)", () => {
    const site = headersFor(rules, "/services/").get("content-security-policy");
    const csp = headersFor(rules, "/book/").get("content-security-policy");
    expect(csp).not.toContain(", "); // one policy, not the site's joined to it
    const parts = (p) => new Map(p.split(";").map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
    const want = parts(site);
    want.set("script-src", [...want.get("script-src"), "https://challenges.cloudflare.com"]);
    want.set("frame-src", ["https://challenges.cloudflare.com"]);
    expect(Object.fromEntries(parts(csp))).toEqual(Object.fromEntries(want));
    expect(parts(csp).get("connect-src")).toEqual(parts(site).get("connect-src")); // the form calls only /api/book
    for (const other of ["/", "/contact/", "/booking/", "/admin/index.html"]) expect(headersFor(rules, other).get("content-security-policy")).not.toContain("challenges.cloudflare.com");
    expect(headersFor(rules, "/book/").get("cross-origin-opener-policy")).toBe("same-origin");
  });

  it("join a repeated header and honour a removal", () => {
    const r = parseHeaders("/*\n  X-A: one\n/a/*\n  X-A: two\n  ! X-B\n/*\n  X-B: three\n");
    expect(headersFor(r, "/a/x").get("x-a")).toBe("one, two");
    expect(headersFor(r, "/b").get("x-b")).toBe("three");
  });
});
