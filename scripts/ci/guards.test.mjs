import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { listCommits, rangeArgs } from "../../.github/workflows/guards/commits.mjs";
import { isAllowedPath, isEditorCommit, violations } from "../../.github/workflows/guards/editor-paths.mjs";
import { scanCommits } from "./secret-scan-commits.mjs";

/**
 * The guards in .github/workflows/guards.yml (DEC-389), on a throwaway repository: a good and a bad
 * website editor commit, a developer commit, and a secret added in one commit and removed in the next.
 * The fake secret is assembled at run time, so this file never contains one.
 */
let repo = "";
const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();
const DEV = ["-c", "user.name=Ignova Developer", "-c", "user.email=dev@example.test"];
const EDITOR = ["-c", "user.name=Founder", "-c", "user.email=founder@example.test"];

function commit(as, message, files) {
  for (const [file, content] of Object.entries(files)) {
    const full = path.join(repo, file);
    if (content === null) rmSync(full);
    else {
      mkdirSync(path.dirname(full), { recursive: true });
      writeFileSync(full, content);
    }
  }
  git("add", "-A");
  git(...as, "commit", "-q", "-m", message);
  return git("rev-parse", "HEAD");
}

const shas = {};

beforeAll(() => {
  repo = mkdtempSync(path.join(tmpdir(), "guards-"));
  git("init", "-q", "-b", "main");
  shas.base = commit(DEV, "Start", { "README.md": "x\n" });
  shas.good = commit(EDITOR, "Website editor: Create Insights “Leavers”", {
    "content/insights/leavers.md": "# Leavers\n",
    "public/insights/leavers.png": "png\n",
    "content/categories/jml.json": "{}\n",
    "content/authors/a-writer.json": "{}\n",
    "public/authors/a-writer.png": "png\n",
  });
  shas.bad = commit(EDITOR, "Website editor: Update Insights “Leavers”", {
    "content/insights/leavers.md": "# Leavers, updated\n",
    "package.json": "{}\n",
  });
  shas.dev = commit(DEV, "Developer change outside the content folders", { "src/app.ts": "export {};\n" });
  const secret = ["sb_", "secret_", "Z".repeat(30)].join("");
  shas.leak = commit(DEV, "Settings", { "src/settings.ts": `export const key = "${secret}";\n` });
  shas.unleak = commit(DEV, "Remove it", { "src/settings.ts": null });
});

afterAll(() => rmSync(repo, { recursive: true, force: true }));

describe("the website editor path check (DEC-389, condition 1)", () => {
  it("fails an editor commit that touches anything outside the content folders, and names the path", () => {
    const found = violations(listCommits(rangeArgs({ before: shas.base, after: shas.unleak, branch: "main" }, repo), repo));
    expect(found).toEqual([{ sha: shas.bad, subject: "Website editor: Update Insights “Leavers”", problems: ["package.json"] }]);
  });

  it("passes the good editor commit and ignores developer commits", () => {
    expect(violations(listCommits([`${shas.base}..${shas.good}`], repo))).toEqual([]);
    expect(violations(listCommits([`${shas.bad}..${shas.unleak}`], repo))).toEqual([]);
  });

  it("recognises the editor by its message prefix or a listed identity", () => {
    const c = { message: "Tidy", authorName: "Founder", authorEmail: "founder@example.test", committerName: "x", committerEmail: "x" };
    expect(isEditorCommit(c)).toBe(false);
    expect(isEditorCommit(c, { messagePrefix: "Website editor:", identities: ["FOUNDER@example.test"] })).toBe(true);
    expect(isEditorCommit({ ...c, message: "Website editor: Delete Insights" })).toBe(true);
  });

  it("checks both ends of a rename, merges and parent-folder paths", () => {
    expect(isAllowedPath("content/insights/a.md")).toBe(true);
    expect(isAllowedPath("content/insights/../../../src/x.ts")).toBe(false);
    expect(isAllowedPath("content/insightsx/a.md")).toBe(false);
    expect(isAllowedPath("content/pages/home.md")).toBe(false);
    // DEC-390: the authors' profiles and pictures.
    expect(isAllowedPath("content/authors/a-writer.json")).toBe(true);
    expect(isAllowedPath("public/authors/a-writer.png")).toBe(true);
    expect(isAllowedPath("content/authorsx/a.json")).toBe(false);
    expect(isAllowedPath("public/authors/../../app/page.tsx")).toBe(false);
    const merge = { sha: "m", message: "Website editor: merge", authorName: "", authorEmail: "", committerName: "", committerEmail: "", parents: 2, files: [] };
    expect(violations([merge])).toEqual([{ sha: "m", subject: "Website editor: merge", problems: ["it is a merge commit"] }]);
  });

  it("on a new branch, checks only the commits no other branch has", () => {
    git("update-ref", "refs/remotes/origin/main", shas.good);
    const listed = listCommits(rangeArgs({ before: "0".repeat(40), after: shas.unleak, branch: "feature" }, repo), repo).map((c) => c.sha);
    expect(listed).toEqual([shas.bad, shas.dev, shas.leak, shas.unleak]);
  });
});

describe("the secret scan on every pushed commit (DEC-389, condition 2)", () => {
  it("catches a secret added in one commit and removed in the next, masked", async () => {
    const findings = await scanCommits(listCommits([`${shas.dev}..${shas.unleak}`], repo), repo);
    expect(findings.map((f) => [f.sha, f.path])).toEqual([[shas.leak, "src/settings.ts"]]);
    expect(findings[0].output).not.toContain("Z".repeat(30));
  });

  it("passes commits with no secret", async () => {
    expect(await scanCommits(listCommits([`${shas.base}..${shas.dev}`], repo), repo)).toEqual([]);
  });
});
