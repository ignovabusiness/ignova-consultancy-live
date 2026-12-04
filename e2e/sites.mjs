#!/usr/bin/env node
/**
 * The two sites the browser tests run against (DEC-390), each built and then served by the site's own
 * scripts/serve.mjs, which applies public/_headers as Cloudflare Pages would:
 *   real     this folder's own build (out/), with the content as it ships: no articles yet, so the empty states.
 *   sample   a throwaway copy of this folder in the system's temporary folder, with test articles added to the copy's
 *            content/insights/, for the list, the search and the article pages. The articles exist only there and
 *            are deleted with the copy (e2e/teardown.ts); nothing is ever written to this folder's content/.
 * Usage: node e2e/sites.mjs real|sample <port>. Set E2E_REUSE_BUILD=1 to serve an existing build as it is.
 */
import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SAMPLE_ARTICLES, sampleCopy } from "./sample-articles.mjs";

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [which, port] = process.argv.slice(2);
if (!["real", "sample"].includes(which) || !/^\d+$/.test(port ?? "")) {
  console.error("Usage: node e2e/sites.mjs real|sample <port>");
  process.exit(2);
}

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const build = (dir) => execFileSync(npm, ["run", "build"], { cwd: dir, stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });

let root = HERE;
let cleanup = () => {};
if (which === "real") {
  if (!(process.env.E2E_REUSE_BUILD === "1" && existsSync(path.join(HERE, "out", "index.html")))) build(HERE);
} else {
  // One copy per port, replaced on every run; the suite's teardown (e2e/teardown.ts) deletes it afterwards.
  root = sampleCopy(port);
  cleanup = () => rmSync(root, { recursive: true, force: true });
  cleanup();
  const skip = new Set(["node_modules", ".next", "out", "coverage", "test-results"]);
  cpSync(HERE, root, { recursive: true, filter: (src) => !skip.has(path.relative(HERE, src).split(path.sep)[0]) });
  // The packages are hard-linked file by file where the system allows it (fast, no install): the build needs a real
  // folder, not a symbolic link. Elsewhere they are copied.
  try {
    execFileSync("cp", ["-al", path.join(HERE, "node_modules"), path.join(root, "node_modules")], { stdio: "ignore" });
  } catch {
    cpSync(path.join(HERE, "node_modules"), path.join(root, "node_modules"), { recursive: true, verbatimSymlinks: true });
  }
  for (const [file, text] of Object.entries(SAMPLE_ARTICLES)) writeFileSync(path.join(root, "content", "insights", file), text);
  build(root);
}

const server = spawn(process.execPath, [path.join(root, "scripts", "serve.mjs")], { stdio: "inherit", env: { ...process.env, PORT: port } });
const stop = () => {
  server.kill();
  cleanup();
};
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => (stop(), process.exit(0)));
server.on("exit", (code) => (cleanup(), process.exit(code ?? 0)));
