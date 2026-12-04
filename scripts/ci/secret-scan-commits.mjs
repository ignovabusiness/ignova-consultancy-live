// DEC-389, condition 2 (in the website's own repository, DEC-404): the secret check on GitHub, for every commit a push brings. The website editor
// commits through GitHub's API and so skips the pre-commit hook; this runs the same secretlint rules
// (.secretlintrc.json) on every file each commit adds or changes, as the hook does, so a secret added
// in one commit and removed in the next is still caught. Findings are printed with the secret masked.
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { createEngine } from "@secretlint/node";
import { listCommits, rangeArgs, rangeFromEnv } from "../../.github/workflows/guards/commits.mjs";

const root = path.resolve(import.meta.dirname, "../..");

/** The findings for each changed file in the commits, as { sha, path, output }. */
export async function scanCommits(commits, cwd = root) {
  const engine = await createEngine({
    cwd: root, configFilePath: path.join(root, ".secretlintrc.json"), formatter: "stylish", color: false, maskSecrets: true,
  });
  const findings = [];
  for (const commit of commits) {
    for (const { status, path: file } of commit.files) {
      if (status === "D") continue;
      const blob = execFileSync("git", ["show", `${commit.sha}:${file}`], { cwd, maxBuffer: 256 * 1024 * 1024 });
      // Binary files are skipped, as secretlint does on the command line.
      if (blob.includes(0)) continue;
      const result = await engine.executeOnContent({ content: blob.toString("utf8"), filePath: path.join(root, file) });
      if (!result.ok) findings.push({ sha: commit.sha, path: file, output: result.output });
    }
  }
  return findings;
}

async function main() {
  const commits = listCommits(rangeArgs(rangeFromEnv()), root);
  const findings = await scanCommits(commits);
  console.log(`Checked ${commits.length} commit(s) for secrets.`);
  for (const f of findings) console.log(`\n${f.sha.slice(0, 8)} ${f.path}\n${f.output}`);
  if (findings.length) {
    console.log("\nA possible secret was pushed (above, masked). Remove it, and treat it as exposed: replace it at its source.");
    process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
