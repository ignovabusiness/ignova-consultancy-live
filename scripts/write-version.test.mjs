import { describe, expect, it } from "vitest";
import { versionText } from "./write-version.mjs";

const A = "a".repeat(40);
const B = "b".repeat(40);

describe("version.txt (DEC-404, control (c))", () => {
  it("names the team's commit from a release, and the commit Cloudflare built", () => {
    expect(versionText({ CF_PAGES_COMMIT_SHA: B }, { teamCommit: A })).toBe(`team-commit ${A}\nbuild-commit ${B}\n`);
  });

  it("on a preview (no release file) the built commit is the team's", () => {
    expect(versionText({ CF_PAGES_COMMIT_SHA: A })).toBe(`team-commit ${A}\nbuild-commit ${A}\n`);
  });

  it("says local outside Cloudflare, and ignores anything that is not a commit ID", () => {
    expect(versionText({})).toBe("team-commit local\nbuild-commit local\n");
    expect(versionText({ CF_PAGES_COMMIT_SHA: "main; rm -rf /" }, { teamCommit: "x" })).toBe("team-commit local\nbuild-commit local\n");
  });
});
