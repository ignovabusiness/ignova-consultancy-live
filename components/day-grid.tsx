"use client";

import { useRef, type KeyboardEvent } from "react";

/** One day the grid shows: "2026-12-11", its long label ("Friday 11 December 2026") and whether it has free times. */
export type GridDay = { date: string; label: string; open: boolean };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const MONTH_ONLY = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });

/** The weekday (Monday 0) of "YYYY-MM-DD", read as a calendar date. */
const weekday = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
const dayNumber = (date: string) => Number(date.slice(8, 10));

/** "December 2026", or "December 2026 and January 2027", or "November and December 2026". */
export function monthHeading(days: readonly GridDay[]): string {
  if (!days.length) return "";
  const first = new Date(`${days[0].date}T00:00:00Z`);
  const last = new Date(`${days[days.length - 1].date}T00:00:00Z`);
  if (first.getUTCMonth() === last.getUTCMonth() && first.getUTCFullYear() === last.getUTCFullYear()) return MONTH.format(first);
  if (first.getUTCFullYear() === last.getUTCFullYear()) return `${MONTH_ONLY.format(first)} and ${MONTH.format(last)}`;
  return `${MONTH.format(first)} and ${MONTH.format(last)}`;
}

/**
 * The next days on a Monday-to-Sunday grid (DEC-409, design a4697e4f): a radio group of day buttons. Days with no free
 * times are crossed out and skipped; the first day is marked "Today". One tab stop (the chosen day, or the first open
 * one); the arrow keys, Home and End move between the open days; Enter or Space chooses. Styles: .day-grid in
 * components/booking/booking.css.
 */
export function DayGrid({
  days,
  chosen,
  onChoose,
  caption,
  todayText,
  noTimesText,
}: {
  days: readonly GridDay[];
  chosen: string | null;
  onChoose: (date: string) => void;
  caption: string;
  todayText: string;
  noTimesText: string;
}) {
  const grid = useRef<HTMLDivElement>(null);
  const heading = monthHeading(days);
  const open = days.filter((d) => d.open);
  const stop = chosen && open.some((d) => d.date === chosen) ? chosen : open[0]?.date;

  function move(e: KeyboardEvent<HTMLButtonElement>, date: string) {
    const i = open.findIndex((d) => d.date === date);
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = Math.min(open.length - 1, i + (e.key === "ArrowDown" ? nextWeek(i) : 1));
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = Math.max(0, i - (e.key === "ArrowUp" ? lastWeek(i) : 1));
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = open.length - 1;
    else return;
    e.preventDefault();
    grid.current?.querySelector<HTMLButtonElement>(`[data-date="${open[next].date}"]`)?.focus();
  }
  // Up and down go to the open day nearest a week away (or the next open one in that direction).
  function nextWeek(i: number) {
    const target = addDays(open[i].date, 7);
    const j = open.findIndex((d) => d.date >= target);
    return j === -1 ? open.length - 1 - i : j - i;
  }
  function lastWeek(i: number) {
    const target = addDays(open[i].date, -7);
    let j = -1;
    open.forEach((d, k) => { if (d.date <= target) j = k; });
    return j === -1 ? i : i - j;
  }

  const lead = days.length ? weekday(days[0].date) : 0;
  const trail = days.length ? (7 - ((lead + days.length) % 7)) % 7 : 0;
  return (
    <div className="days">
      <div className="days-head">
        <h3>{heading}</h3>
        <p className="small muted">{caption}</p>
      </div>
      <div className="day-grid" role="radiogroup" aria-label={`${heading}: ${caption}`} ref={grid}>
        {WEEKDAYS.map((w) => (
          <span className="wd" aria-hidden="true" key={w}>
            {w}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span className="day blank" aria-hidden="true" key={`a${i}`} />
        ))}
        {days.map((d, i) => {
          const sel = d.date === chosen;
          const today = i === 0;
          const label = d.label + (d.open ? "" : `, ${noTimesText}`) + (today ? `, ${todayText.toLowerCase()}` : "");
          return (
            <button
              type="button"
              role="radio"
              key={d.date}
              data-date={d.date}
              className={["day", d.open ? "" : "off", sel ? "sel" : "", today ? "today" : ""].filter(Boolean).join(" ")}
              aria-label={label}
              aria-checked={sel}
              aria-disabled={d.open ? undefined : true}
              tabIndex={d.open && d.date === stop ? 0 : -1}
              onClick={() => d.open && onChoose(d.date)}
              onKeyDown={(e) => d.open && move(e, d.date)}
            >
              <span className="num">{dayNumber(d.date)}</span>
              {today && <span className="td">{todayText}</span>}
            </button>
          );
        })}
        {Array.from({ length: trail }, (_, i) => (
          <span className="day blank" aria-hidden="true" key={`z${i}`} />
        ))}
      </div>
    </div>
  );
}

function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
