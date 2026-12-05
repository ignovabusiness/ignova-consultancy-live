import {
  BOOKING_API,
  CLIENT_TIMEOUT_MS,
  type BookingError,
  type BookingRequest,
  type BookingResponse,
  type ErrorCode,
  type QuestionsResponse,
  type SlotsResponse,
} from "~/lib/booking-contract";

/** What a call to the booking function comes to: its answer, a refusal with its code, or "failed" (network, timeout, nonsense). */
export type Result<T> = { ok: true; value: T } | { ok: false; error: BookingError | "failed" };

const CODES: readonly ErrorCode[] = [
  "slot_taken", "turnstile_failed", "invalid", "rate_limited", "unavailable", "not_configured",
  "expired", "too_fast", "check_failed",
];

/**
 * One call to /api/book*, given up after CLIENT_TIMEOUT_MS (the contract). Any answer that is not the contract's
 * (a page from somewhere else, an unknown code) counts as "failed", which the form treats as the fallback.
 */
async function call<T>(path: string, init: RequestInit, good: number, valid: (body: unknown) => body is T): Promise<Result<T>> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), CLIENT_TIMEOUT_MS);
  try {
    const res = await fetch(path, { ...init, signal: abort.signal, credentials: "same-origin", cache: "no-store" });
    const body: unknown = await res.json().catch(() => null);
    if (res.status === good && valid(body)) return { ok: true, value: body };
    const code = (body as { code?: unknown } | null)?.code;
    if (typeof code === "string" && (CODES as readonly string[]).includes(code)) {
      const { fields, retryAfter } = body as { fields?: unknown; retryAfter?: unknown };
      const error: BookingError = { code: code as ErrorCode, fields: Array.isArray(fields) ? fields.filter((f): f is string => typeof f === "string") : undefined };
      // too_fast (DEC-412) says how many seconds to wait; the form waits at least one.
      if (typeof retryAfter === "number" && Number.isFinite(retryAfter) && retryAfter >= 0) error.retryAfter = retryAfter;
      return { ok: false, error };
    }
    return { ok: false, error: "failed" };
  } catch {
    return { ok: false, error: "failed" };
  } finally {
    clearTimeout(timer);
  }
}

const isObject = (b: unknown): b is Record<string, unknown> => typeof b === "object" && b !== null && !Array.isArray(b);
const isSlots = (b: unknown): b is SlotsResponse => isObject(b) && Array.isArray(b.days) && b.days.length > 0 && typeof b.formToken === "string";
const isQuestions = (b: unknown): b is QuestionsResponse => isObject(b) && Array.isArray(b.questions);
const isBooked = (b: unknown): b is BookingResponse => isObject(b) && typeof b.reference === "string" && typeof b.start === "string" && typeof b.label === "string";

export const getSlots = (from: string) => call(`${BOOKING_API.slots}?from=${encodeURIComponent(from)}`, { method: "GET" }, 200, isSlots);
export const getQuestions = () => call(BOOKING_API.questions, { method: "GET" }, 200, isQuestions);
export const postBooking = (body: BookingRequest) =>
  call(BOOKING_API.book, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }, 201, isBooked);
