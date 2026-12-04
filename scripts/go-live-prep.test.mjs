import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { headersFor, parseHeaders } from "./headers.mjs";

const ROOT = path.join(import.meta.dirname, "..");
const rules = parseHeaders(readFileSync(path.join(ROOT, "public", "_headers"), "utf8"));

describe("go-live preparation (DEC-404)", () => {
  it("serves the booking email's logo at its fixed address, cached for a year", () => {
    const logo = path.join(ROOT, "public", "email", "ignova-logo-light.png");
    expect(existsSync(logo)).toBe(true);
    expect(readFileSync(logo).subarray(1, 4).toString()).toBe("PNG");
    expect(headersFor(rules, "/email/ignova-logo-light.png").get("cache-control")).toBe("public, max-age=31536000, immutable");
    // The site's other pages are not cached for a year.
    expect(headersFor(rules, "/").get("cache-control")).toBeUndefined();
  });

  it("keeps every *.pages.dev address out of search engines, and only there", () => {
    for (const host of ["https://:project.pages.dev/*", "https://:version.:project.pages.dev/*"]) {
      const rule = rules.find((r) => r.path === host);
      expect(rule?.set, host).toEqual([["X-Robots-Tag", "noindex, nofollow"]]);
    }
    // The site's own pages carry no robots header from these rules.
    expect(headersFor(rules, "/services/").get("x-robots-tag")).toBeUndefined();
  });

  it("pins the Node version the builds use, and switches on the secret check only in its own repository", () => {
    expect(readFileSync(path.join(ROOT, ".node-version"), "utf8").trim()).toBe("24");
    const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
    expect(pkg.scripts.prepare).toBe("node scripts/install-hooks.mjs");
    expect(readFileSync(path.join(ROOT, ".githooks", "pre-commit"), "utf8")).toContain("secretlint --maskSecrets");
  });

  it("the pre-push hook refuses any push towards production, and lets the team push main", () => {
    const hook = path.join(ROOT, ".githooks", "pre-push");
    const push = (remote, url, line) => {
      try {
        execFileSync("sh", [hook, remote, url], { input: `${line}\n`, stdio: ["pipe", "pipe", "pipe"] });
        return 0;
      } catch (e) {
        return e.status;
      }
    };
    expect(push("origin", "git@github-consultancy:owner/ignova-consultancy.git", "refs/heads/main a refs/heads/main b")).toBe(0);
    expect(push("origin", "git@github-consultancy:owner/ignova-consultancy.git", "HEAD a refs/heads/live b")).toBe(1);
    expect(push("x", "https://github.com/owner/ignova-consultancy-live.git", "refs/heads/main a refs/heads/main b")).toBe(1);
  });
});
