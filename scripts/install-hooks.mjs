#!/usr/bin/env node
/**
 * Switches on the pre-commit secret check (.githooks/pre-commit), but only when this folder is the root of its own git
 * repository (DEC-404). Inside the platform repository (consultancy/ as a folder), in a copy without git (the lift-out
 * check, a Cloudflare build) or in CI, it does nothing and never fails, so `npm ci` works everywhere.
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
try {
  const top = execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd: here, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  if (path.resolve(top) === here) execFileSync("git", ["config", "core.hooksPath", ".githooks"], { cwd: here });
} catch {
  // Not a git repository: nothing to switch on.
}
