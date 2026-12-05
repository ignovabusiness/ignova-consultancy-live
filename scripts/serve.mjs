#!/usr/bin/env node
/**
 * Serves the static build (out/) on http://localhost:3961 (or PORT), for checking pages and taking pictures, with the
 * headers Cloudflare Pages would add (from out/_headers) and its redirects (from out/_redirects). Local use only: production is Cloudflare Pages.
 *
 * With a .dev.vars file in this folder (see .dev.vars.example), it also runs the editor's sign-in helper at
 * /api/decap/auth and /api/decap/callback from functions/_lib/decap-oauth.ts, as Pages Functions would, so the
 * sign-in round trip can be proved locally with no other tool (PORT=8788, SITE_ORIGIN=http://localhost:8788).
 *
 * With BOOKING_HARNESS set to one of scripts/booking-harness.mjs's modes ("ok", "graph_down", ...), it runs the
 * REAL booking function (functions/_lib/booking.ts) at /api/book, as Pages Functions would, against a fake Microsoft
 * that lives in the harness (DEC-409): the test copy on port 3002 rehearses the whole booking with no Microsoft
 * account. Production never runs this server: Cloudflare Pages runs functions/api/book/, with no harness.
 */
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { headersFor, parseHeaders } from "./headers.mjs";
import { parseRedirects, redirectFor } from "./redirects.mjs";

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(HERE, "out");
const PORT = Number(process.env.PORT ?? 3961);
/** Local only: never reachable from outside this machine (the live test reaches it through an SSH tunnel). */
export const HOST = "127.0.0.1";
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".ico": "image/x-icon", ".yml": "text/yaml" };

/** The file a request path maps to inside out/, or null when there is none (never a path outside out/). */
export function fileFor(urlPath) {
  const clean = path.normalize(decodeURIComponent(urlPath.split("?")[0])).replace(/^(\.\.[/\\])+/, "");
  let file = path.join(OUT, clean);
  if (!file.startsWith(OUT)) return null;
  if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, "index.html");
  return existsSync(file) ? file : null;
}

/** KEY=value lines, as in .dev.vars. */
export function readVars(text) {
  return Object.fromEntries(
    text
      .split(/\r?\n/)
      .filter((l) => /^[A-Z_][A-Z0-9_]*=/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
  );
}

const VARS_FILE = path.join(HERE, ".dev.vars");
const ENV = existsSync(VARS_FILE) ? readVars(readFileSync(VARS_FILE, "utf8")) : null;
const RULES = existsSync(path.join(OUT, "_headers")) ? parseHeaders(readFileSync(path.join(OUT, "_headers"), "utf8")) : [];
/** The moved addresses, from out/_redirects, as Pages applies them (DEC-403). */
const REDIRECTS = existsSync(path.join(OUT, "_redirects")) ? parseRedirects(readFileSync(path.join(OUT, "_redirects"), "utf8")) : [];

const BOOKING_HARNESS = process.env.BOOKING_HARNESS ?? "";
let harness = null;

/** The booking function's three addresses, run as Pages Functions would, with the harness's fake Microsoft. */
async function runBooking(req, res, urlPath) {
  if (!harness) {
    const [{ MODES, harnessEnv, fakeMicrosoft }, booking] = await Promise.all([import("./booking-harness.mjs"), import("../functions/_lib/booking.ts")]);
    if (!MODES.includes(BOOKING_HARNESS)) throw new Error(`BOOKING_HARNESS must be one of: ${MODES.join(", ")}`);
    harness = { booking, env: harnessEnv(BOOKING_HARNESS), deps: { fetch: fakeMicrosoft(BOOKING_HARNESS), now: () => new Date(), log: (line) => console.log(JSON.stringify(line)) } };
  }
  const route = { "GET /api/book/slots": "handleSlots", "GET /api/book/questions": "handleQuestions", "POST /api/book": "handleBook" }[`${req.method} ${urlPath}`];
  if (!route) {
    res.writeHead(urlPath === "/api/book" || urlPath === "/api/book/slots" || urlPath === "/api/book/questions" ? 405 : 404, { "content-type": "text/plain" });
    res.end();
    return;
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  // As Cloudflare does: the visitor's address in CF-Connecting-IP, whatever the request claimed.
  const headers = new Headers(Object.entries(req.headers).filter(([k]) => k !== "cf-connecting-ip").map(([k, v]) => [k, String(v)]));
  headers.set("cf-connecting-ip", req.socket.remoteAddress ?? "127.0.0.1");
  const body = req.method === "POST" ? Buffer.concat(chunks) : undefined;
  const response = await harness.booking[route](new Request(`http://localhost:${PORT}${req.url}`, { method: req.method, headers, body }), harness.env, harness.deps);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

async function runFunction(req, res) {
  const { handleAuth, handleCallback } = await import("../functions/_lib/decap-oauth.ts");
  const request = new Request(`http://localhost:${PORT}${req.url}`, { headers: req.headers });
  const response = req.url.startsWith("/api/decap/auth") ? await handleAuth(request, ENV) : await handleCallback(request, ENV);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createServer((req, res) => {
    const urlPath = (req.url ?? "/").split("?")[0];
    if (ENV && (urlPath === "/api/decap/auth" || urlPath === "/api/decap/callback")) {
      runFunction(req, res).catch(() => {
        res.writeHead(500, { "content-type": "text/plain" });
        res.end("The sign-in helper failed.");
      });
      return;
    }
    if (BOOKING_HARNESS && (urlPath === "/api/book" || urlPath.startsWith("/api/book/"))) {
      runBooking(req, res, urlPath).catch(() => {
        res.writeHead(500, { "content-type": "text/plain" });
        res.end("The booking rehearsal failed.");
      });
      return;
    }
    const moved = redirectFor(REDIRECTS, req.url ?? "/");
    if (moved) {
      res.writeHead(moved.status, { ...Object.fromEntries(headersFor(RULES, urlPath)), location: moved.to });
      res.end();
      return;
    }
    const file = fileFor(req.url ?? "/");
    const served = file ?? path.join(OUT, "404.html");
    const extra = Object.fromEntries(headersFor(RULES, urlPath));
    res.writeHead(file ? 200 : 404, { ...extra, "content-type": TYPES[path.extname(served)] ?? "application/octet-stream" });
    createReadStream(served).pipe(res);
  }).listen(PORT, HOST, () => console.log(`Serving out/ on http://localhost:${PORT}${ENV ? ", with the editor's sign-in helper" : ""}${BOOKING_HARNESS ? `, with the booking function rehearsal (${BOOKING_HARNESS})` : ""}`));
}
