/**
 * The blog editor's GitHub sign-in (DEC-389 condition 4, DEC-391; design reviewed by the Lead Developer). Plain Web
 * standard Request and Response only, so it runs on Cloudflare Pages Functions and under Node's own test runner
 * alike. It exports no Pages handler (files in functions/_lib/ must not become routes).
 *
 * Flow: /api/decap/auth makes a single-use state and a PKCE verifier, keeps both in a short-lived __Host- cookie and
 * sends the browser to GitHub; /api/decap/callback checks the state against that cookie, exchanges the code (with the
 * client secret and the verifier), keeps only the access token, and hands it to the editor window by postMessage to
 * the site's exact origin. The token never appears in a URL, a redirect, a cookie or a log.
 */
export type Env = { GITHUB_CLIENT_ID?: string; GITHUB_CLIENT_SECRET?: string; SITE_ORIGIN?: string };
type Settings = { clientId: string; clientSecret: string; origin: string };
type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export const COOKIE = "__Host-decap_oauth";
const COOKIE_SECONDS = 600;
const NOT_SET_UP = "The editor sign-in is not set up.";
const FAILED = "Signing in with GitHub did not work. Close this window and try again.";

const BASE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

/** The settings, checked: SITE_ORIGIN must be https://host (or http://localhost for local checks), with no path. */
export function settings(env: Env): Settings | null {
  const clientId = env.GITHUB_CLIENT_ID?.trim() ?? "";
  const clientSecret = env.GITHUB_CLIENT_SECRET?.trim() ?? "";
  const origin = env.SITE_ORIGIN?.trim() ?? "";
  if (!clientId || !clientSecret) return null;
  if (!/^(https:\/\/[a-z0-9.-]+(:\d+)?|http:\/\/localhost(:\d+)?)$/i.test(origin)) return null;
  return { clientId, clientSecret, origin };
}

const callbackUrl = (s: Settings) => `${s.origin}/api/decap/callback`;

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const random = (n = 32) => base64url(crypto.getRandomValues(new Uint8Array(n)));
async function challengeFor(verifier: string) {
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

/** Equal strings, compared in time that does not depend on where they differ. */
export function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function cookieValue(request: Request): string | null {
  for (const part of (request.headers.get("Cookie") ?? "").split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE) return rest.join("=");
  }
  return null;
}

const setCookie = (value: string, maxAge: number) => `${COOKIE}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;

function plain(status: number, text: string, extra: Record<string, string> = {}) {
  return new Response(text, { status, headers: { ...BASE_HEADERS, "Content-Type": "text/plain; charset=utf-8", ...extra } });
}

/** GET /api/decap/auth: start signing in. */
export async function handleAuth(request: Request, env: Env): Promise<Response> {
  const s = settings(env);
  if (!s) return plain(500, NOT_SET_UP);
  const provider = new URL(request.url).searchParams.get("provider");
  if (provider !== "github") return plain(400, "Only GitHub sign-in is offered.");
  const state = random();
  const verifier = random();
  const authorize = new URL("https://github.com/login/oauth/authorize");
  authorize.searchParams.set("client_id", s.clientId);
  authorize.searchParams.set("redirect_uri", callbackUrl(s));
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("code_challenge", await challengeFor(verifier));
  authorize.searchParams.set("code_challenge_method", "S256");
  return new Response(null, { status: 302, headers: { ...BASE_HEADERS, Location: authorize.toString(), "Set-Cookie": setCookie(`${state}.${verifier}`, COOKIE_SECONDS) } });
}

/** The JSON for an inline script: <, > and & escaped, so no text can close the script. */
const scriptJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");

/** The page that hands the outcome to the editor window, by Decap's handshake, to the site's exact origin only. */
export function handoverPage(origin: string, outcome: { token: string } | { error: string }, nonce: string): string {
  const message = "token" in outcome ? `authorization:github:success:${JSON.stringify({ token: outcome.token, provider: "github" })}` : `authorization:github:error:${JSON.stringify({ message: outcome.error })}`;
  return `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="robots" content="noindex, nofollow"><title>Signing in</title></head>
<body><p>${"token" in outcome ? "Signed in. This window closes by itself." : "Signing in did not work. You can close this window."}</p>
<script nonce="${nonce}">
(function () {
  var origin = ${scriptJson(origin)};
  var message = ${scriptJson(message)};
  if (!window.opener) return;
  window.addEventListener("message", function (e) {
    if (e.origin !== origin || e.source !== window.opener) return;
    window.opener.postMessage(message, origin);
    window.close();
  });
  window.opener.postMessage("authorizing:github", origin);
})();
</script></body></html>`;
}

function handover(s: Settings, outcome: { token: string } | { error: string }) {
  const nonce = random(16);
  return new Response(handoverPage(s.origin, outcome, nonce), {
    status: 200,
    headers: {
      ...BASE_HEADERS,
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
      // The editor window must stay this window's opener for the handover (the Lead's review, part (b)).
      "Cross-Origin-Opener-Policy": "unsafe-none",
      // The state is single-use: whatever happens, the cookie goes.
      "Set-Cookie": setCookie("", 0),
    },
  });
}

/** GET /api/decap/callback: GitHub's return. */
export async function handleCallback(request: Request, env: Env, fetchImpl: Fetch = fetch): Promise<Response> {
  const s = settings(env);
  if (!s) return plain(500, NOT_SET_UP, { "Set-Cookie": setCookie("", 0) });
  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  const state = params.get("state");
  const stored = cookieValue(request);
  // GitHub's own error text (error, error_description) is never shown: the fixed message only.
  if (params.has("error") || !code || !state || !stored) return handover(s, { error: FAILED });
  const dot = stored.indexOf(".");
  const storedState = dot > 0 ? stored.slice(0, dot) : "";
  const verifier = dot > 0 ? stored.slice(dot + 1) : "";
  if (!storedState || !verifier || !sameText(storedState, state)) return handover(s, { error: FAILED });

  let token = "";
  try {
    const reply = await fetchImpl("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "ignova-website-editor" },
      body: JSON.stringify({ client_id: s.clientId, client_secret: s.clientSecret, code, redirect_uri: callbackUrl(s), code_verifier: verifier }),
    });
    if (reply.status === 200) {
      const data = (await reply.json()) as { access_token?: unknown };
      // Only the access token is kept: the refresh token and everything else in the reply are dropped.
      if (typeof data.access_token === "string" && /^[A-Za-z0-9_]+$/.test(data.access_token)) token = data.access_token;
    }
  } catch {
    token = "";
  }
  return token ? handover(s, { token }) : handover(s, { error: FAILED });
}
