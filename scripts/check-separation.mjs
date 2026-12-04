#!/usr/bin/env node
/**
 * The Consultancy Website stands alone (DEC-390): no file in this folder may import from, or refer to, a path outside
 * it (the platform's src/, the Reclaim Website's site/, the admin console's admin/, or the repository's own
 * node_modules). So the folder can be lifted into its own repository unchanged. Run by `npm run lint`; exits 1 on any
 * crossing. The platform's own lint checks the other direction (nothing outside imports this folder).
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKIP = new Set(["node_modules", ".next", "out", "coverage", "public/admin"]);
/** The check's own test names crossings on purpose. */
const OWN_TEST = "scripts/check-separation.test.mjs";
const CODE = /\.(ts|tsx|mts|mjs|js|cjs|css|json)$/;

/**
 * The specifiers a file names, each with its kind: "code" for imports, exports, dynamic imports, require() and
 * "extends" (always file paths), "css" for CSS @import and url() (where "/..." is a page address on the site).
 */
export function specifiersIn(code) {
  const found = new Map();
  const patterns = [
    ["code", /(?:\bfrom|\bimport|\brequire|\bmock)\s*\(?\s*["']([^"']+)["']/g],
    ["css", /@import\s+(?:url\()?\s*["']([^"']+)["']/g],
    ["css", /url\(\s*["']?([^"')]+)["']?\s*\)/g],
    ["code", /"extends"\s*:\s*"([^"]+)"/g],
  ];
  for (const [kind, p] of patterns) for (const m of code.matchAll(p)) if (!found.has(m[1]) || kind === "code") found.set(m[1], kind);
  return [...found].map(([spec, kind]) => ({ spec, kind }));
}

/** Why a specifier of a kind, written in a file at `fileFromRoot` (relative to this folder), leaves the folder; null if it stays. */
export function leaves(fileFromRoot, specifier, kind = "code") {
  if (/^@(site|admin)?\//.test(specifier)) return "the platform's path alias";
  if (/^[A-Za-z]:[\\/]/.test(specifier)) return "an absolute file path";
  if (specifier.startsWith("/") && !specifier.startsWith("//")) {
    // In CSS, "/brand/logo.png" is an address on the site; in code every path starting "/" is a file path.
    return kind === "css" ? null : "an absolute file path";
  }
  if (!specifier.startsWith(".")) return null;
  const target = path.posix.normalize(path.posix.join(path.posix.dirname(fileFromRoot), specifier));
  return target === ".." || target.startsWith("../") ? "a path outside the folder" : null;
}

/** Every crossing in the folder: "file: specifier (why)". */
export function crossings(root = ROOT) {
  const found = [];
  const walk = (dir) => {
    for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = dir ? `${dir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (!SKIP.has(entry.name) && !SKIP.has(rel)) walk(rel);
      } else if (CODE.test(entry.name) && entry.name !== "package-lock.json" && rel !== OWN_TEST) {
        for (const { spec, kind } of specifiersIn(readFileSync(path.join(root, rel), "utf8"))) {
          const why = leaves(rel, spec, kind);
          if (why) found.push(`${rel}: ${spec} (${why})`);
        }
      }
    }
  };
  walk("");
  return found;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const found = crossings();
  if (found.length) {
    console.error("The Consultancy Website must stand alone (DEC-390): nothing in consultancy/ may reach outside it. Copy what you need into the folder.\n  " + found.join("\n  "));
    process.exit(1);
  }
  console.log("PASS  consultancy/ reaches nothing outside itself");
}
