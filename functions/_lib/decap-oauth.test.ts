import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { COOKIE, handleAuth, handleCallback, handoverPage, sameText, settings } from "./decap-oauth";

const ENV = { GITHUB_CLIENT_ID: "Iv23liTestClient", GITHUB_CLIENT_SECRET: "test-secret-value", SITE_ORIGIN: "https://ignova.co.uk" };
const TOKEN = "ghu_TestToken1234567890";

async function start() {
  const res = await handleAuth(new Request("https://ignova.co.uk/api/decap/auth?provider=github&site_id=ignova.co.uk&scope=repo"), ENV);
  const cookie = res.headers.get("Set-Cookie")!;
  const location = new URL(res.headers.get("Location")!);
  return { res, cookie, location, pair: cookie.split(";")[0] };
}

const githubReplies = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

function callback(query: string, cookie: string | null, fetchImpl = githubReplies({ access_token: TOKEN, refresh_token: "ghr_Refresh", token_type: "bearer" })) {
  const headers = cookie ? { Cookie: cookie } : undefined;
  return { promise: handleCallback(new Request(`https://ignova.co.uk/api/decap/callback?${query}`, { headers }), ENV, fetchImpl), fetchImpl };
}

describe("settings", () => {
  it("need the client ID, the secret and an origin with no path", () => {
    expect(settings(ENV)).not.toBeNull();
    expect(settings({ ...ENV, GITHUB_CLIENT_SECRET: "" })).toBeNull();
    for (const origin of ["https://ignova.co.uk/", "https://ignova.co.uk/x", "http://ignova.co.uk", "", undefined]) expect(settings({ ...ENV, SITE_ORIGIN: origin }), String(origin)).toBeNull();
    expect(settings({ ...ENV, SITE_ORIGIN: "http://localhost:8788" })).not.toBeNull();
  });

  it("missing, both endpoints answer 500 and nothing else", async () => {
    const a = await handleAuth(new Request("https://x.y/api/decap/auth?provider=github"), {});
    expect(a.status).toBe(500);
    expect(await a.text()).toBe("The editor sign-in is not set up.");
    expect((await handleCallback(new Request("https://x.y/api/decap/callback?code=c&state=s"), {})).status).toBe(500);
  });
});

describe("/api/decap/auth", () => {
  it("sends the browser to GitHub with state and a PKCE challenge, and keeps both in a __Host- cookie", async () => {
    const { res, cookie, location } = await start();
    expect(res.status).toBe(302);
    expect(location.origin + location.pathname).toBe("https://github.com/login/oauth/authorize");
    expect(location.searchParams.get("client_id")).toBe(ENV.GITHUB_CLIENT_ID);
    expect(location.searchParams.get("redirect_uri")).toBe("https://ignova.co.uk/api/decap/callback");
    expect(location.searchParams.get("code_challenge_method")).toBe("S256");
    expect(location.searchParams.get("scope")).toBeNull();
    const state = location.searchParams.get("state")!;
    expect(state).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(cookie).toMatch(new RegExp(`^${COOKIE}=${state}\\.[A-Za-z0-9_-]{43}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600$`));
    // The verifier is in the cookie only; the challenge is its SHA-256.
    expect(location.toString()).not.toContain(cookie.split(".")[1].split(";")[0]);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("builds the return address from SITE_ORIGIN, never the request's host", async () => {
    const res = await handleAuth(new Request("https://evil.example/api/decap/auth?provider=github", { headers: { Host: "evil.example" } }), ENV);
    expect(new URL(res.headers.get("Location")!).searchParams.get("redirect_uri")).toBe("https://ignova.co.uk/api/decap/callback");
  });

  it("refuses any provider but GitHub", async () => {
    expect((await handleAuth(new Request("https://ignova.co.uk/api/decap/auth?provider=gitlab"), ENV)).status).toBe(400);
    expect((await handleAuth(new Request("https://ignova.co.uk/api/decap/auth"), ENV)).status).toBe(400);
  });
});

describe("/api/decap/callback", () => {
  it("exchanges the code with the secret and verifier, and hands only the token to the site's origin", async () => {
    const { location, pair } = await start();
    const state = location.searchParams.get("state")!;
    const { promise, fetchImpl } = callback(`code=abc&state=${state}`, pair);
    const res = await promise;
    const html = await res.text();
    const sent = JSON.parse((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(sent).toMatchObject({ client_id: ENV.GITHUB_CLIENT_ID, client_secret: ENV.GITHUB_CLIENT_SECRET, code: "abc", redirect_uri: "https://ignova.co.uk/api/decap/callback" });
    expect(sent.code_verifier).toBe(pair.split(".")[1]);
    expect(html).toContain(TOKEN);
    expect(html).not.toContain("ghr_Refresh");
    expect(html).toContain('postMessage("authorizing:github", origin)');
    expect(html).toContain('var origin = "https://ignova.co.uk"');
    expect(html).not.toMatch(/postMessage\([^)]*["']\*["']/);
    // The token is in the page only: never a header.
    for (const [, v] of res.headers) expect(v).not.toContain(TOKEN);
    expect(res.headers.get("Set-Cookie")).toBe(`${COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`);
    expect(res.headers.get("Cross-Origin-Opener-Policy")).toBe("unsafe-none");
    const nonce = /script-src 'nonce-([A-Za-z0-9_-]+)'/.exec(res.headers.get("Content-Security-Policy")!)![1];
    expect(html).toContain(`<script nonce="${nonce}">`);
  });

  it("refuses a wrong state, a missing cookie or a cookie with no verifier, without asking GitHub", async () => {
    const { location, pair } = await start();
    const state = location.searchParams.get("state")!;
    for (const [query, cookie] of [
      [`code=abc&state=${state}x`, pair],
      [`code=abc&state=${state}`, null],
      [`code=abc&state=${state}`, `${COOKIE}=${state}`],
      [`state=${state}`, pair],
    ] as const) {
      const { promise, fetchImpl } = callback(query, cookie);
      const html = await (await promise).text();
      expect(fetchImpl).not.toHaveBeenCalled();
      expect(html).toContain("authorization:github:error:");
      expect(html).not.toContain(TOKEN);
    }
  });

  it("a replayed return finds no cookie, because the first return cleared it", async () => {
    const { location, pair } = await start();
    const first = await callback(`code=abc&state=${location.searchParams.get("state")}`, pair).promise;
    const cleared = first.headers.get("Set-Cookie")!.split(";")[0];
    expect(cleared).toBe(`${COOKIE}=`);
    const { promise, fetchImpl } = callback(`code=abc&state=${location.searchParams.get("state")}`, cleared);
    expect(await (await promise).text()).toContain("authorization:github:error:");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("shows the fixed message, never GitHub's error text", async () => {
    const { location, pair } = await start();
    const { promise } = callback(`error=access_denied&error_description=%3Cb%3Eevil%3C%2Fb%3E&state=${location.searchParams.get("state")}`, pair);
    const html = await (await promise).text();
    expect(html).toContain("Signing in with GitHub did not work.");
    expect(html).not.toContain("access_denied");
    expect(html).not.toContain("evil");
  });

  it("sends the fixed error when GitHub's reply is not 200, has no token, or fails", async () => {
    const { location, pair } = await start();
    const q = `code=abc&state=${location.searchParams.get("state")}`;
    for (const f of [githubReplies({ error: "bad_verification_code", error_description: "secret detail" }), githubReplies({ access_token: TOKEN }, 500), githubReplies({ access_token: "<script>" }), vi.fn(async () => { throw new Error("network detail"); })]) {
      const html = await (await callback(q, pair, f).promise).text();
      expect(html).toContain("authorization:github:error:");
      expect(html).not.toMatch(/secret detail|bad_verification_code|network detail|ghu_/);
    }
  });
});

describe("the handover page", () => {
  it("escapes anything that could close its script", () => {
    const html = handoverPage("https://ignova.co.uk", { error: "</script><script>alert(1)</script>" }, "n");
    expect(html.match(/<\/script>/g)).toHaveLength(1);
  });
});

describe("sameText", () => {
  it("compares whole strings", () => {
    expect(sameText("abc", "abc")).toBe(true);
    expect(sameText("abc", "abd")).toBe(false);
    expect(sameText("abc", "ab")).toBe(false);
  });
});

describe("the functions folder (the Lead's review)", () => {
  const root = path.join(import.meta.dirname, "..");
  const files: string[] = [];
  const walk = (d: string) => {
    for (const n of readdirSync(d)) {
      const full = path.join(d, n);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(ts|js|mjs)$/.test(n) && !n.includes(".test.")) files.push(path.relative(root, full));
    }
  };
  walk(root);

  it("has handlers only at the editor's sign-in and the booking form's three addresses (DEC-409); _lib exports none", () => {
    const withHandlers = files.filter((f) => /export\s+(const|async function|function)\s+onRequest/.test(readFileSync(path.join(root, f), "utf8")));
    expect(withHandlers.sort()).toEqual(["api/book/index.ts", "api/book/questions.ts", "api/book/slots.ts", "api/decap/auth.ts", "api/decap/callback.ts"]);
  });

  it("logs nothing, except the booking function's one outcome line (its fields are checked in booking.test.ts)", () => {
    for (const f of files) {
      const code = readFileSync(path.join(root, f), "utf8");
      if (f === "_lib/booking.ts") {
        expect(code.match(/console\.\w+\(/g), f).toEqual(["console.log("]);
        expect(code, f).toContain("log: (line) => console.log(JSON.stringify(line))");
      } else expect(code, f).not.toMatch(/console\./);
    }
  });
});
