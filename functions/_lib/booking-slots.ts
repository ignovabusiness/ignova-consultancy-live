/**
 * The booking function's slot rules (DEC-409), with no network: which 30-minute starts it offers, from Bookings'
 * business hours and scheduling policy, each staff member's free time (getStaffAvailability) and their existing
 * appointments. Pure, so the rules are tested on their own, including the days the clocks change. Exports no Pages
 * handler (files in functions/_lib/ must not become routes).
 */
import { BOOKING_DAYS, ukDayLabel, ukInstant, ukTimeLabel, ukIso, type SlotDay } from "../../lib/booking-contract.ts";

/** A stretch of time, in milliseconds since 1970. */
export type Period = { start: number; end: number };
/** One staff member's free stretches and existing appointments (already widened by their buffers). */
export type StaffTime = { id: string; free: Period[]; busy: Period[] };
/** Business hours per weekday (0 is Sunday), as UK wall-clock "HH:MM" pairs. */
export type Hours = Record<number, { start: string; end: string }[]>;
export type Rules = {
  hours: Hours;
  durationMs: number;
  intervalMs: number;
  preBufferMs: number;
  postBufferMs: number;
  leadMs: number;
  advanceMs: number;
};

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** Milliseconds in an ISO 8601 duration such as "PT30M", "P1D", "PT1H30M" or "PT0S". Throws on anything else. */
export function durationMs(iso: string): number {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(iso);
  if (!m || iso === "P" || iso.endsWith("T")) throw new Error("not a duration");
  const [, d = "0", h = "0", min = "0", s = "0"] = m;
  return ((Number(d) * 24 + Number(h)) * 60 + Number(min)) * 60_000 + Math.round(Number(s) * 1000);
}

/** Bookings' businessHours ([{ day: "monday", timeSlots: [{ startTime: "09:00:00.0000000", endTime }] }]) as Hours. */
export function hoursFrom(businessHours: { day?: string; timeSlots?: { startTime?: string; endTime?: string }[] }[]): Hours {
  const hours: Hours = {};
  for (const entry of businessHours ?? []) {
    const day = DAY_NAMES.indexOf(String(entry.day ?? "").toLowerCase());
    if (day < 0) continue;
    for (const slot of entry.timeSlots ?? []) {
      const start = /^(\d{2}:\d{2})/.exec(slot.startTime ?? "")?.[1];
      const end = /^(\d{2}:\d{2})/.exec(slot.endTime ?? "")?.[1];
      if (start && end && start < end) (hours[day] ??= []).push({ start, end });
    }
  }
  return hours;
}

/** The 14 calendar dates ("YYYY-MM-DD") from `from`. */
export function datesFrom(from: string): string[] {
  const first = Date.parse(`${from}T12:00:00Z`);
  return Array.from({ length: BOOKING_DAYS }, (_, i) => new Date(first + i * 86_400_000).toISOString().slice(0, 10));
}

const inside = (outer: Period, inner: Period) => outer.start <= inner.start && outer.end >= inner.end;
const overlaps = (a: Period, b: Period) => a.start < b.end && b.start < a.end;

/**
 * Every start the function offers in the 14 days from `from`, each with the first staff member free for it.
 * A start is offered when the slot (with its buffers) lies inside the day's business hours and inside one of that
 * staff member's free stretches, overlaps none of their appointments, is at least the lead time from now and no more
 * than the advance limit away.
 */
export function offeredStarts(from: string, now: Date, rules: Rules, staff: StaffTime[]): Map<number, string> {
  const starts = new Map<number, string>();
  if (rules.durationMs <= 0 || rules.intervalMs <= 0) return starts;
  const earliest = now.getTime() + rules.leadMs;
  const latest = now.getTime() + rules.advanceMs;
  for (const date of datesFrom(from)) {
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    for (const range of rules.hours[weekday] ?? []) {
      const [sh, sm] = range.start.split(":").map(Number);
      const [eh, em] = range.end.split(":").map(Number);
      const open = ukInstant(date, sh, sm).getTime();
      const close = ukInstant(date, eh, em).getTime();
      for (let t = open; t + rules.durationMs <= close; t += rules.intervalMs) {
        if (t < earliest || t > latest || starts.has(t)) continue;
        const slot = { start: t, end: t + rules.durationMs };
        const guarded = { start: t - rules.preBufferMs, end: slot.end + rules.postBufferMs };
        const who = staff.find((s) => s.free.some((p) => inside(p, guarded)) && !s.busy.some((b) => overlaps(b, guarded)));
        if (who) starts.set(t, who.id);
      }
    }
  }
  return starts;
}

/** The starts as the contract's 14 days, in order, with UK labels; a day with none is []. */
export function toDays(from: string, starts: Map<number, string>): SlotDay[] {
  const sorted = [...starts.keys()].sort((a, b) => a - b);
  return datesFrom(from).map((date) => ({
    date,
    label: ukDayLabel(new Date(`${date}T12:00:00Z`)),
    times: sorted
      .filter((t) => ukIso(new Date(t)).slice(0, 10) === date)
      .map((t) => ({ start: ukIso(new Date(t)), label: ukTimeLabel(new Date(t)) })),
  }));
}
