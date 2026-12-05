#!/usr/bin/env node
/**
 * Puts the blog editor into the static build (DEC-389, part (e)): out/admin/ gets Decap's self-contained bundle and
 * its chunks from node_modules (pinned in package.json, never a CDN), this folder's admin page and previews, the
 * site's CSS for the previews, and config.yml filled from the build's settings:
 *   NEXT_PUBLIC_SITE_URL   the site's origin, https://host (http://localhost:port allowed for local checks)
 *   DECAP_REPO             owner/name of the repository the editor commits to (default ignovabusiness/ignova-consultancy,
 *                          the site's own repository since DEC-406)
 *   DECAP_BRANCH           its branch (default main)
 *   DECAP_CONTENT_ROOT     the site's folder inside that repository: "" (the root, the default since DEC-406)
 */
import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

/** The site's origin, checked: https://host[:port] with no path, or http://localhost[:port]. */
export function siteOrigin(value) {
  const v = (value ?? "https://ignova.co.uk").trim();
  if (!/^(https:\/\/[a-z0-9.-]+(:\d+)?|http:\/\/localhost(:\d+)?)$/i.test(v)) throw new Error(`NEXT_PUBLIC_SITE_URL must be an origin such as https://ignova.co.uk, with no path or trailing slash (got "${v}").`);
  return v;
}

/** The editor's settings from the environment, each checked. */
export function editorSettings(env = process.env) {
  const repo = (env.DECAP_REPO ?? "ignovabusiness/ignova-consultancy").trim();
  const branch = (env.DECAP_BRANCH ?? "main").trim();
  const root = env.DECAP_CONTENT_ROOT ?? "";
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) throw new Error(`DECAP_REPO must be owner/name (got "${repo}").`);
  if (!/^[A-Za-z0-9_./-]+$/.test(branch)) throw new Error(`DECAP_BRANCH is not a branch name (got "${branch}").`);
  if (root !== "" && !/^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*\/$/.test(root)) throw new Error(`DECAP_CONTENT_ROOT must be "" or a folder ending in "/" (got "${root}").`);
  return { SITE_ORIGIN: siteOrigin(env.NEXT_PUBLIC_SITE_URL), REPO: repo, BRANCH: branch, ROOT: root };
}

/** The config template with the build's settings in place of {{SITE_ORIGIN}}, {{REPO}}, {{BRANCH}} and {{ROOT}}. */
export function fillConfig(template, settings) {
  return template.replace(/\{\{(SITE_ORIGIN|REPO|BRANCH|ROOT)\}\}/g, (_, k) => settings[k]);
}

/** Every CSS file of the site's build, in a stable order. */
function siteCss(dir) {
  const found = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const full = path.join(d, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name.endsWith(".css")) found.push(full);
    }
  };
  walk(dir);
  return found.sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const settings = editorSettings();
  const out = path.join(ROOT, "out", "admin");
  mkdirSync(out, { recursive: true });
  const dist = path.join(ROOT, "node_modules", "decap-cms", "dist");
  const bundle = readdirSync(dist).filter((f) => /^(\d+\.)?decap-cms\.js$/.test(f));
  for (const f of bundle) copyFileSync(path.join(dist, f), path.join(out, f));
  for (const f of ["index.html", "preview.js"]) copyFileSync(path.join(ROOT, "admin", f), path.join(out, f));
  writeFileSync(path.join(out, "config.yml"), fillConfig(readFileSync(path.join(ROOT, "admin", "config.template.yml"), "utf8"), settings));
  writeFileSync(path.join(out, "preview.css"), siteCss(path.join(ROOT, "out", "_next", "static")).map((f) => readFileSync(f, "utf8")).join("\n"));
  console.log(`The editor is in out/admin/: ${bundle.length} Decap files, for ${settings.REPO} on ${settings.BRANCH}, at ${settings.SITE_ORIGIN}/admin/`);
}
