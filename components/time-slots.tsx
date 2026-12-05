"use client";

import { useRef, type KeyboardEvent } from "react";

/** One time: its value (an ISO instant), its label ("10:00") and its end ("10:30"). */
export type TimeSlot = { value: string; label: string; end: string };

/**
 * The free times of one day as buttons (DEC-409, design a4697e4f): a fieldset with its legend, then a radio group, or
 * a message in its place while the times load or when there are none. The messages are not live regions: a page that
 * uses this announces them in its own status region (the booking form's #bk-status), so nothing is read out twice. One tab stop; the arrow keys, Home and End move
 * between the times; Enter or Space chooses. Styles: .times and .slots in components/booking/booking.css.
 */
export function TimeSlots({
  legend,
  hint,
  slots,
  chosen,
  onChoose,
  state,
  message,
}: {
  legend: string;
  hint: string;
  slots: readonly TimeSlot[];
  chosen: string | null;
  onChoose: (value: string) => void;
  state: "ready" | "loading" | "none";
  /** The words read out while loading, or shown when there are no times. */
  message?: string;
}) {
  const group = useRef<HTMLDivElement>(null);
  const stop = chosen && slots.some((s) => s.value === chosen) ? chosen : slots[0]?.value;

  function move(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = Math.min(slots.length - 1, i + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = Math.max(0, i - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = slots.length - 1;
    else return;
    e.preventDefault();
    group.current?.querySelectorAll<HTMLButtonElement>("button.slot")[next]?.focus();
  }

  return (
    <fieldset className="times">
      <legend>{legend}</legend>
      {state === "loading" ? (
        <>
          <p className="small muted live">
            {message}
          </p>
          <div className="slots">
            {Array.from({ length: 8 }, (_, i) => (
              <span className="slot skel" aria-hidden="true" key={i} />
            ))}
          </div>
        </>
      ) : state === "none" ? (
        <p className="empty-times">
          {message}
        </p>
      ) : (
        <>
          <p className="small muted">{hint}</p>
          <div className="slots" role="radiogroup" aria-label={legend} ref={group}>
            {slots.map((s, i) => {
              const sel = s.value === chosen;
              return (
                <button
                  type="button"
                  role="radio"
                  key={s.value}
                  className={sel ? "slot sel" : "slot"}
                  aria-checked={sel}
                  aria-label={`${s.label} to ${s.end}`}
                  tabIndex={s.value === stop ? 0 : -1}
                  onClick={() => onChoose(s.value)}
                  onKeyDown={(e) => move(e, i)}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </>
      )}
    </fieldset>
  );
}
