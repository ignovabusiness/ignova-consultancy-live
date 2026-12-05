/**
 * The booking form's server function (DEC-409; plan: the platform's project/technical/CONSULTANCY-BOOKING-FORM-PLAN.md).
 * Plain Web standard Request and Response only, so it runs on Cloudflare Pages Functions and in the unit tests alike.
 * It exports no Pages handler (files in functions/_lib/ must not become routes); functions/api/book/ holds the routes.
 *
 * - GET /api/book/slots?from=YYYY-MM-DD: the 30-minute starts for 14 days, from Bookings' free time and its rules.
 * - GET /api/book/questions: the service's booking questions, in Bookings' order.
 * - POST /api/book: validates, checks Turnstile, applies the daily caps, re-checks the time is still free, and asks
 *   Bookings to make the appointment (Bookings then sends its own confirmation with the Teams link).
 * - DEC-412, the basic path: a booking with no Turnstile token (Turnstile could not load in the visitor's browser), or
 *   one whose token Cloudflare could not check (its service down), must instead carry a valid, unused form token from
 *   /slots at least MIN_FILL_MS old, and counts toward lower daily limits as well. A token that fails Cloudflare's
 *   check never falls back. The hidden field (`leaveBlank`) must be empty on either path.
 *
 * Safety rules, each with a test:
 * - Every Microsoft address is built from the settings and from ids Microsoft itself returned, never from the request.
 * - The secrets (the app's client secret, the Turnstile secret, the caps key) are read from settings and sent only to
 *   Microsoft's sign-in service, Cloudflare's Turnstile check and WebCrypto; never logged or returned.
 * - The log line holds only the route, the outcome, Microsoft's status and the time taken: no name, email, answer,
 *   IP address, Teams link, token or Microsoft reply body.
 * - The reply never echoes what was typed: a fixed shape with a code, or the booking's reference and time.
 * - No cookies.
 */
import {
  ERROR_STATUS, FORM_TOKEN_MAX_AGE_MS, MAX_BODY_BYTES, MIN_FILL_MS, invalidFields, ukBookingLabel, ukInstant, ukIso,
  type BookingRequest, type ErrorCode, type Question, type QuestionKey,
} from "../../lib/booking-contract.ts";
import { durationMs, hoursFrom, offeredStarts, toDays, type Rules, type StaffTime, type Period } from "./booking-slots.ts";

/** The small part of Cloudflare KV the caps use. */
export type CapStore = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
};

/** The Cloudflare settings (production project only; the preview has none, so its form shows the fallback). */
export type Env = {
  BOOKING_TENANT_ID?: string;
  BOOKING_CLIENT_ID?: string;
  BOOKING_CLIENT_SECRET?: string;
  /** The Bookings page's address, for example IgnovaFree30minuteConsultation@ignova.co.uk. */
  BOOKING_BUSINESS_ID?: string;
  /** Optional: the service's exact name in Bookings, needed only if the page has more than one bookable service. */
  BOOKING_SERVICE_NAME?: string;
  TURNSTILE_SECRET_KEY?: string;
  /** The key for the caps' hashed counters (HMAC-SHA-256). */
  BOOKING_CAPS_KEY?: string;
  /** The KV namespace binding for the daily caps. */
  BOOKING_CAPS?: CapStore;
};

type Settings = {
  tenant: string; clientId: string; clientSecret: string; business: string; serviceName: string | null;
  turnstileSecret: string; capsKey: string; caps: CapStore;
};

export type Route = "slots" | "questions" | "book";
/** `rate_limited_basic` is logged when a basic-path limit refuses; the visitor sees `rate_limited`. */
export type Outcome = "ok" | "booked" | "booked_basic" | "booked_verify_down" | "rate_limited_basic" | ErrorCode;
/** The only thing ever logged: one line per request. */
/** `stage` names the last step reached (a fixed word, never data): where a failure happened. */
export type LogLine = { route: Route; outcome: Outcome; graphStatus: number | null; stage: string | null; ms: number };
type Status = { last: number | null; stage: string | null };

export type Deps = { fetch: typeof fetch; now: () => Date; log: (line: LogLine) => void };
const defaultDeps = (): Deps => ({ fetch: (...a) => fetch(...a), now: () => new Date(), log: (line) => console.log(JSON.stringify(line)) });

export const GRAPH = "https://graph.microsoft.com/v1.0";
export const TURNSTILE_VERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TIMEOUT_MS = 8_000;
const SETUP_TTL_MS = 10 * 60_000;
/** The daily caps (plan part 2). */
export const CAPS = { email: 3, ip: 10, site: 30 } as const;
/** DEC-412: the basic path's own daily limits, counted as well as CAPS (agreed by the PM, 6 December 2026). */
export const CAPS_BASIC = { ip: 2, site: 8 } as const;
const DAY_SECONDS = 86_400;

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUSINESS = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function settingsFrom(env: Env): Settings | null {
  const s = (v: string | undefined) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const tenant = s(env.BOOKING_TENANT_ID), clientId = s(env.BOOKING_CLIENT_ID), clientSecret = s(env.BOOKING_CLIENT_SECRET);
  const business = s(env.BOOKING_BUSINESS_ID), turnstileSecret = s(env.TURNSTILE_SECRET_KEY), capsKey = s(env.BOOKING_CAPS_KEY);
  if (!tenant || !clientId || !clientSecret || !business || !turnstileSecret || !capsKey || !env.BOOKING_CAPS) return null;
  if (!GUID.test(tenant) || !GUID.test(clientId) || !BUSINESS.test(business)) return null;
  return { tenant, clientId, clientSecret, business, serviceName: s(env.BOOKING_SERVICE_NAME), turnstileSecret, capsKey, caps: env.BOOKING_CAPS };
}

class Failure extends Error {
  code: ErrorCode;
  graphStatus: number | null;
  fields?: string[];
  retryAfter?: number;
  /** What the log line says, when it differs from the code the visitor gets. */
  outcome?: Outcome;
  constructor(code: ErrorCode, graphStatus: number | null = null, fields?: string[]) {
    super(code);
    this.code = code;
    this.graphStatus = graphStatus;
    this.fields = fields;
  }
}

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });

// ---- Microsoft -------------------------------------------------------------------------------------------------

let tokenCache: { key: string; token: string; until: number } | null = null;
type SetupData = { service: Service; questions: Question[]; rules: Rules; staffIds: string[] };
let setupCache: { key: string; data: SetupData; until: number } | null = null;
/** For the tests: forget the cached token and set-up. */
export function resetCaches() { tokenCache = null; setupCache = null; }

type Service = { id: string; displayName: string; customQuestions: { questionId: string; isRequired: boolean }[] };

async function call(deps: Deps, url: string, init: RequestInit, status: Status): Promise<Response> {
  let res: Response;
  try {
    res = await deps.fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new Failure("unavailable", status.last);
  }
  status.last = res.status;
  return res;
}

async function token(s: Settings, deps: Deps, status: Status): Promise<string> {
  const key = `${s.tenant}/${s.clientId}`;
  if (tokenCache && tokenCache.key === key && tokenCache.until > deps.now().getTime()) return tokenCache.token;
  status.stage = "token";
  const res = await call(deps, `https://login.microsoftonline.com/${encodeURIComponent(s.tenant)}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: s.clientId, client_secret: s.clientSecret, scope: `${GRAPH.replace("/v1.0", "")}/.default`, grant_type: "client_credentials" }),
  }, status);
  if (!res.ok) throw new Failure("unavailable", res.status);
  const body = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) throw new Failure("unavailable", res.status);
  tokenCache = { key, token: body.access_token, until: deps.now().getTime() + Math.max(0, (body.expires_in ?? 0) - 300) * 1000 };
  return body.access_token;
}

/** A call to the one Bookings business in the settings. `path` is made only of constants and ids Microsoft returned. */
async function graph<T>(s: Settings, deps: Deps, status: Status, path: string, init: RequestInit = {}): Promise<{ status: number; body: T }> {
  const bearer = await token(s, deps, status);
  status.stage = path.split("?")[0].replace(/^\//, "") || "business";
  const url = `${GRAPH}/solutions/bookingBusinesses/${encodeURIComponent(s.business)}${path}`;
  const res = await call(deps, url, { ...init, headers: { ...(init.headers ?? {}), authorization: `Bearer ${bearer}`, accept: "application/json" } }, status);
  if (!res.ok) throw new Failure(res.status === 409 ? "slot_taken" : "unavailable", res.status);
  return { status: res.status, body: (await res.json()) as T };
}

const KEY_PATTERNS: [QuestionKey, RegExp][] = [
  ["size", /\bsize\b|how many (people|employees|staff)|employees/i],
  ["sector", /\bsector\b|industry/i],
  ["department", /department|\bteam\b/i],
  ["job_title", /job|title|\brole\b|position/i],
  ["discuss", /discuss|talk about|help with|topic|tell us/i],
  ["organisation", /organi[sz]ation|company|business name|employer/i],
];

/** The service's questions in Bookings' order, each matched to the design's meaning by its text where it can be. */
export function questionsFrom(
  service: Service,
  all: { id: string; displayName?: string; answerInputType?: string; answerOptions?: string[] }[],
): Question[] {
  const byId = new Map(all.map((q) => [q.id, q]));
  const used = new Set<QuestionKey>();
  const out: Question[] = [];
  for (const ref of service.customQuestions ?? []) {
    const q = byId.get(ref.questionId);
    if (!q || !q.displayName) continue;
    const choices = (q.answerOptions ?? []).filter((c) => typeof c === "string" && c.trim());
    const choice = q.answerInputType === "radioButton" && choices.length > 0;
    const key = KEY_PATTERNS.find(([k, p]) => !used.has(k) && p.test(q.displayName!))?.[0];
    if (key) used.add(key);
    const long = !choice && (key === "discuss" || key === undefined);
    out.push({
      id: q.id,
      ...(key ? { key } : {}),
      label: q.displayName,
      type: choice ? "choice" : "text",
      required: Boolean(ref.isRequired),
      maxLength: long ? 1000 : 100,
      multiline: long,
      ...(choice ? { choices } : {}),
    });
  }
  return out;
}

async function setup(s: Settings, deps: Deps, status: Status): Promise<SetupData> {
  const key = `${s.business}/${s.serviceName ?? ""}`;
  if (setupCache && setupCache.key === key && setupCache.until > deps.now().getTime()) return setupCache.data;
  type Policy = { timeSlotInterval?: string; minimumLeadTime?: string; maximumAdvance?: string };
  const business = (await graph<{ businessHours?: Parameters<typeof hoursFrom>[0]; schedulingPolicy?: Policy }>(s, deps, status, "")).body;
  type RawService = Service & { isHiddenFromCustomers?: boolean; defaultDuration?: string; preBuffer?: string; postBuffer?: string; schedulingPolicy?: Policy | null; staffMemberIds?: string[] };
  const services = (await graph<{ value: RawService[] }>(s, deps, status, "/services")).body.value ?? [];
  const named = s.serviceName ? services.filter((x) => x.displayName === s.serviceName) : services.filter((x) => !x.isHiddenFromCustomers);
  if (named.length !== 1) { status.stage = "service"; throw new Failure("unavailable", status.last); }
  const service = named[0];
  const questions = (await graph<{ value: { id: string; displayName?: string; answerInputType?: string; answerOptions?: string[] }[] }>(s, deps, status, "/customQuestions")).body.value ?? [];
  let staffIds = (service.staffMemberIds ?? []).filter(Boolean);
  if (!staffIds.length) staffIds = ((await graph<{ value: { id: string }[] }>(s, deps, status, "/staffMembers")).body.value ?? []).map((x) => x.id);
  const policy = service.schedulingPolicy ?? business.schedulingPolicy ?? {};
  let rules: Rules;
  try {
    rules = {
      hours: hoursFrom(business.businessHours ?? []),
      durationMs: durationMs(service.defaultDuration ?? "PT30M"),
      intervalMs: durationMs(policy.timeSlotInterval ?? "PT30M"),
      preBufferMs: durationMs(service.preBuffer ?? "PT0S"),
      postBufferMs: durationMs(service.postBuffer ?? "PT0S"),
      leadMs: durationMs(policy.minimumLeadTime ?? "PT0S"),
      advanceMs: durationMs(policy.maximumAdvance ?? "P365D"),
    };
  } catch {
    status.stage = "rules";
    throw new Failure("unavailable", status.last);
  }
  const data = { service: { id: service.id, displayName: service.displayName, customQuestions: service.customQuestions ?? [] }, questions: questionsFrom(service, questions), rules, staffIds };
  setupCache = { key, data, until: deps.now().getTime() + SETUP_TTL_MS };
  return data;
}

type GraphTime = { dateTime?: string; timeZone?: string };
/** A Microsoft date and time as milliseconds; UTC and UK time only (the function always asks in UTC). */
export function graphTime(t: GraphTime | undefined, status?: Status): number {
  // Microsoft writes these several ways: "2026-12-07T09:00:00", "…00.0000000", "…00.0000000Z", "…00+00:00".
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})?$/.exec((t?.dateTime ?? "").trim());
  const fail = () => { if (status) status.stage = "times"; return new Failure("unavailable", status?.last ?? null); };
  if (!m) throw fail();
  if (m[5]) return Date.parse(`${m[1]}T${m[2]}:${m[3]}:${m[4]}${m[5]}`);
  const zone = (t?.timeZone ?? "UTC").trim();
  if (/^(utc|etc\/utc|gmt|z|coordinated universal time|tzone:\/\/microsoft\/utc|\(utc\) coordinated universal time)$/i.test(zone) || zone === "") return Date.parse(`${m[1]}T${m[2]}:${m[3]}:${m[4]}Z`);
  if (/^(gmt standard time|europe\/london)$/i.test(zone)) return ukInstant(m[1], Number(m[2]), Number(m[3])).getTime() + Number(m[4]) * 1000;
  throw fail();
}
const utc = (ms: number) => ({ dateTime: new Date(ms).toISOString().slice(0, 19), timeZone: "UTC" });

/** Each staff member's free stretches and appointments over the 14 days from `from`. */
async function staffTimes(s: Settings, deps: Deps, status: Status, data: SetupData, from: string): Promise<StaffTime[]> {
  const start = ukInstant(from, 0, 0).getTime();
  const end = start + 15 * 86_400_000;
  type Item = { status?: string; startDateTime?: GraphTime; endDateTime?: GraphTime };
  const availability = (await graph<{ value: { staffId: string; availabilityItems?: Item[] }[] }>(s, deps, status, "/getStaffAvailability", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ staffIds: data.staffIds, startDateTime: utc(start), endDateTime: utc(end) }),
  })).body.value ?? [];
  type Appointment = { staffMemberIds?: string[]; startDateTime?: GraphTime; endDateTime?: GraphTime; preBuffer?: string; postBuffer?: string };
  const query = new URLSearchParams({ start: new Date(start).toISOString(), end: new Date(end).toISOString() });
  const appointments = (await graph<{ value: Appointment[] }>(s, deps, status, `/calendarView?${query}`)).body.value ?? [];
  return data.staffIds.map((id) => {
    const free: Period[] = availability
      .filter((a) => a.staffId === id)
      .flatMap((a) => a.availabilityItems ?? [])
      .filter((i) => i.status === "available")
      .map((i) => ({ start: graphTime(i.startDateTime, status), end: graphTime(i.endDateTime, status) }));
    const busy: Period[] = appointments
      .filter((a) => (a.staffMemberIds ?? []).includes(id))
      .map((a) => {
        let pre = 0, post = 0;
        try { pre = durationMs(a.preBuffer ?? "PT0S"); post = durationMs(a.postBuffer ?? "PT0S"); } catch { /* no buffers */ }
        return { start: graphTime(a.startDateTime, status) - pre, end: graphTime(a.endDateTime, status) + post };
      });
    return { id, free, busy };
  });
}

// ---- Turnstile and the caps --------------------------------------------------------------------------------------

/** Cloudflare's answer on a Turnstile token: passed, failed, or "down" (no answer in time, or not a proper answer). */
async function turnstileCheck(s: Settings, deps: Deps, tokenValue: string, ip: string | null): Promise<"ok" | "failed" | "down"> {
  const form = new URLSearchParams({ secret: s.turnstileSecret, response: tokenValue });
  if (ip) form.set("remoteip", ip);
  try {
    const res = await deps.fetch(TURNSTILE_VERIFY, { method: "POST", body: form, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return "down";
    const body = (await res.json()) as { success?: boolean };
    return body.success === true ? "ok" : "failed";
  } catch {
    return "down";
  }
}

async function hmac(key: string, text: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(text)));
  return [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * The counters for today: per email, per IP and for the whole site, plus (basic path) the lower per-IP and site
 * limits. Keys are hashes, never the email or IP.
 */
async function capKeys(s: Settings, deps: Deps, email: string, ip: string | null, basic: boolean) {
  const day = deps.now().toISOString().slice(0, 10);
  const ipHash = await hmac(s.capsKey, `ip:${ip ?? "none"}`);
  const keys: { key: string; limit: number; basic: boolean }[] = [
    { key: `book:${day}:e:${await hmac(s.capsKey, `email:${email.trim().toLowerCase()}`)}`, limit: CAPS.email, basic: false },
    { key: `book:${day}:i:${ipHash}`, limit: CAPS.ip, basic: false },
    { key: `book:${day}:site`, limit: CAPS.site, basic: false },
  ];
  if (basic) {
    keys.push({ key: `book:${day}:bi:${ipHash}`, limit: CAPS_BASIC.ip, basic: true });
    keys.push({ key: `book:${day}:bsite`, limit: CAPS_BASIC.site, basic: true });
  }
  return keys;
}

// ---- DEC-412: the form token -------------------------------------------------------------------------------------

/** The form token's own key: derived from the caps key with a fixed label, so it needs no setting of its own. */
const formKey = (s: Settings) => hmac(s.capsKey, "form-token-key:v1");
const HEX = /^[0-9a-f]+$/;

/** A new form token: "<issued ms>.<random hex>.<signature hex>". Holds no data about the visitor. */
export async function issueFormToken(s: { capsKey: string }, now: Date): Promise<string> {
  const nonce = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const issued = String(now.getTime());
  return `${issued}.${nonce}.${await hmac(await formKey(s as Settings), `${issued}.${nonce}`)}`;
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Checks a form token for the basic path. Missing, malformed, altered, too old or already used: `expired`. Younger than
 * MIN_FILL_MS: `too_fast` with the seconds left. Returns the key that marks it used, written once the caps pass.
 */
async function checkFormToken(s: Settings, deps: Deps, value: unknown): Promise<string> {
  const parts = typeof value === "string" ? value.split(".") : [];
  const [issued, nonce, sig] = parts;
  if (parts.length !== 3 || !/^\d{13}$/.test(issued) || nonce.length !== 32 || !HEX.test(nonce) || sig.length !== 64 || !HEX.test(sig)) {
    throw new Failure("expired");
  }
  const key = await formKey(s);
  if (!sameText(sig, await hmac(key, `${issued}.${nonce}`))) throw new Failure("expired");
  const age = deps.now().getTime() - Number(issued);
  if (age > FORM_TOKEN_MAX_AGE_MS) throw new Failure("expired");
  if (age < MIN_FILL_MS) {
    const f = new Failure("too_fast");
    f.retryAfter = Math.max(1, Math.ceil((MIN_FILL_MS - age) / 1000));
    throw f;
  }
  const usedKey = `book:used:${await hmac(key, `used:${nonce}`)}`;
  if (await s.caps.get(usedKey)) throw new Failure("expired");
  return usedKey;
}

// ---- The three routes --------------------------------------------------------------------------------------------

async function run(route: Route, deps: Deps, work: (status: Status) => Promise<{ status: number; body: unknown; outcome: Outcome }>): Promise<Response> {
  const began = Date.now();
  const status: Status = { last: null, stage: null };
  try {
    const r = await work(status);
    deps.log({ route, outcome: r.outcome, graphStatus: status.last, stage: status.stage, ms: Date.now() - began });
    return reply(r.status, r.body);
  } catch (e) {
    const f = e instanceof Failure ? e : new Failure("unavailable", status.last);
    deps.log({ route, outcome: f.outcome ?? f.code, graphStatus: f.graphStatus ?? status.last, stage: status.stage, ms: Date.now() - began });
    const body: { code: ErrorCode; fields?: string[]; retryAfter?: number } = { code: f.code };
    if (f.fields) body.fields = f.fields;
    if (f.retryAfter !== undefined) body.retryAfter = f.retryAfter;
    return reply(ERROR_STATUS[f.code], body);
  }
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function handleSlots(request: Request, env: Env, deps: Deps = defaultDeps()): Promise<Response> {
  return run("slots", deps, async (status) => {
    const s = settingsFrom(env);
    if (!s) throw new Failure("not_configured");
    const from = new URL(request.url).searchParams.get("from") ?? "";
    const today = ukIso(deps.now()).slice(0, 10);
    const fromMs = Date.parse(`${from}T12:00:00Z`);
    const todayMs = Date.parse(`${today}T12:00:00Z`);
    if (!DATE.test(from) || Number.isNaN(fromMs) || new Date(fromMs).toISOString().slice(0, 10) !== from || fromMs < todayMs - 86_400_000 || fromMs > todayMs + 366 * 86_400_000) {
      throw new Failure("invalid", null, ["from"]);
    }
    const data = await setup(s, deps, status);
    const starts = offeredStarts(from, deps.now(), data.rules, await staffTimes(s, deps, status, data, from));
    return { status: 200, body: { days: toDays(from, starts), formToken: await issueFormToken(s, deps.now()) }, outcome: "ok" };
  });
}

export function handleQuestions(_request: Request, env: Env, deps: Deps = defaultDeps()): Promise<Response> {
  return run("questions", deps, async (status) => {
    const s = settingsFrom(env);
    if (!s) throw new Failure("not_configured");
    const data = await setup(s, deps, status);
    return { status: 200, body: { questions: data.questions }, outcome: "ok" };
  });
}

/** The booking's short reference: from Microsoft's appointment id, never from anything typed. */
async function referenceFor(id: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id)));
  return `IGN-${[...digest.slice(0, 3)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

export function handleBook(request: Request, env: Env, deps: Deps = defaultDeps()): Promise<Response> {
  return run("book", deps, async (status) => {
    const s = settingsFrom(env);
    if (!s) throw new Failure("not_configured");
    const declared = Number(request.headers.get("content-length") ?? "0");
    if (declared > MAX_BODY_BYTES) throw new Failure("invalid", null, ["body"]);
    const raw = new Uint8Array(await request.arrayBuffer());
    if (raw.byteLength > MAX_BODY_BYTES) throw new Failure("invalid", null, ["body"]);
    let body: unknown;
    try { body = JSON.parse(new TextDecoder().decode(raw)); } catch { throw new Failure("invalid", null, ["body"]); }

    // DEC-412: the hidden field, first and on either path. Only robots fill it in; never a pretend success.
    status.stage = "honeypot";
    const trap = (body as { leaveBlank?: unknown } | null)?.leaveBlank;
    if (typeof trap === "string" && trap !== "") throw new Failure("check_failed");
    status.stage = null;

    // Validation first (no outside call), so a mistake does not use up the visitor's single-use Turnstile token.
    const data = await setup(s, deps, status);
    const fields = invalidFields(body, data.questions);
    if (fields.length) throw new Failure("invalid", null, fields);
    const b = body as BookingRequest;

    // With a Turnstile token: it must pass (a failure never falls back). Without one, or if Cloudflare cannot check
    // it: the basic path (DEC-412).
    const ip = request.headers.get("cf-connecting-ip");
    let path: "turnstile" | "basic" | "verify_down" = "basic";
    if (b.turnstileToken !== undefined) {
      status.stage = "turnstile";
      const verdict = await turnstileCheck(s, deps, b.turnstileToken, ip);
      if (verdict === "failed") throw new Failure("turnstile_failed");
      path = verdict === "ok" ? "turnstile" : "verify_down";
    }
    let usedKey: string | null = null;
    if (path !== "turnstile") {
      status.stage = "form_token";
      usedKey = await checkFormToken(s, deps, b.formToken);
    }
    status.stage = "caps";

    const counters = await capKeys(s, deps, b.email, ip, path !== "turnstile");
    const counts = await Promise.all(counters.map(async (c) => Number((await s.caps.get(c.key)) ?? "0") || 0));
    if (counters.some((c, i) => !c.basic && counts[i] >= c.limit)) throw new Failure("rate_limited");
    if (counters.some((c, i) => c.basic && counts[i] >= c.limit)) {
      const f = new Failure("rate_limited");
      f.outcome = "rate_limited_basic";
      throw f;
    }
    // A form token books once. Marked before Microsoft is asked, so a quick replay cannot slip in meanwhile.
    if (usedKey) await s.caps.put(usedKey, "1", { expirationTtl: Math.ceil(FORM_TOKEN_MAX_AGE_MS / 1000) });

    // The time must be one the function itself offers now, for that UK day.
    const startMs = Date.parse(b.start);
    const day = ukIso(new Date(startMs)).slice(0, 10);
    const starts = offeredStarts(day, deps.now(), data.rules, await staffTimes(s, deps, status, data, day));
    const staffId = starts.get(startMs);
    if (!staffId) throw new Failure("slot_taken", status.last);

    const answers = data.questions
      .map((q) => ({ q, value: (b.answers[q.id] ?? "").trim() }))
      .filter(({ value }) => value)
      .map(({ q, value }) => ({
        questionId: q.id,
        question: q.label,
        answerInputType: q.type === "choice" ? "radioButton" : "text",
        answerOptions: q.choices ?? [],
        isRequired: q.required,
        answer: q.type === "choice" ? "" : value,
        selectedOptions: q.type === "choice" ? [value] : [],
      }));
    const created = await graph<{ id?: string }>(s, deps, status, "/appointments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        "@odata.type": "#microsoft.graph.bookingAppointment",
        serviceId: data.service.id,
        serviceName: data.service.displayName,
        staffMemberIds: [staffId],
        startDateTime: utc(startMs),
        endDateTime: utc(startMs + data.rules.durationMs),
        isLocationOnline: true,
        optOutOfCustomerEmail: false,
        smsNotificationsEnabled: false,
        maximumAttendeesCount: 1,
        customerTimeZone: "GMT Standard Time",
        customers: [{
          "@odata.type": "#microsoft.graph.bookingCustomerInformation",
          name: b.name.trim(),
          emailAddress: b.email.trim(),
          timeZone: "GMT Standard Time",
          customQuestionAnswers: answers,
        }],
      }),
    });
    if (created.status !== 201 || !created.body.id) throw new Failure("unavailable", created.status);

    await Promise.all(counters.map((c, i) => s.caps.put(c.key, String(counts[i] + 1), { expirationTtl: DAY_SECONDS })));
    const at = new Date(startMs);
    const outcome: Outcome = path === "turnstile" ? "booked" : path === "basic" ? "booked_basic" : "booked_verify_down";
    return { status: 201, body: { reference: await referenceFor(created.body.id), start: ukIso(at), label: ukBookingLabel(at) }, outcome };
  });
}
