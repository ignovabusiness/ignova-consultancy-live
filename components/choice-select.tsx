"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

/**
 * A select-only combobox (DEC-409, design a4697e4f, the UX Consultant's Should 3): a button named by its label and its
 * own value text, which opens a list of choices. Focus stays on the button; the highlighted choice is announced by
 * aria-activedescendant. Keys: Enter, Space, Down or Up open it; in the list, Up, Down, Home, End and a first letter
 * move the highlight, Enter or Space chooses, Escape closes without choosing, Tab chooses and moves on. Styles:
 * .field.select and .listbox in components/booking/booking.css. The list is in the page only while open, and
 * aria-controls names it only then (the UX Consultant's C6, design a01a772c).
 */
export function ChoiceSelect({
  id,
  labelId,
  choices,
  value,
  placeholder,
  onChange,
  required,
  invalid,
  describedBy,
}: {
  id: string;
  labelId: string;
  choices: readonly string[];
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  required: boolean;
  invalid: boolean;
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const [hl, setHl] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`#${CSS.escape(`${id}-opt-${hl}`)}`)?.scrollIntoView({ block: "nearest" });
  }, [open, hl, id]);

  function show() {
    setHl(Math.max(0, choices.indexOf(value)));
    setOpen(true);
  }
  function choose(i: number) {
    onChange(choices[i]);
    setOpen(false);
  }

  function key(e: KeyboardEvent<HTMLButtonElement>) {
    if (!open) {
      if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    const last = choices.length - 1;
    if (e.key === "ArrowDown") setHl((h) => Math.min(last, h + 1));
    else if (e.key === "ArrowUp") setHl((h) => Math.max(0, h - 1));
    else if (e.key === "Home") setHl(0);
    else if (e.key === "End") setHl(last);
    else if (e.key === "Enter" || e.key === " ") choose(hl);
    else if (e.key === "Escape") setOpen(false);
    else if (e.key === "Tab") {
      choose(hl);
      return; // let the focus move on
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      const k = e.key.toLowerCase();
      const from = choices.findIndex((c, i) => i > hl && c.toLowerCase().startsWith(k));
      const at = from !== -1 ? from : choices.findIndex((c) => c.toLowerCase().startsWith(k));
      if (at !== -1) setHl(at);
    } else return;
    e.preventDefault();
  }

  return (
    <div className="sel-wrap" ref={wrap}>
      <button
        type="button"
        id={id}
        className={value ? "field select" : "field select empty"}
        role="combobox"
        aria-labelledby={`${labelId} ${id}-value`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-activedescendant={open ? `${id}-opt-${hl}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={key}
      >
        <span id={`${id}-value`}>{value || placeholder}</span>
        <span className="chev" aria-hidden="true" />
      </button>
      {open && (
      <ul className="listbox" id={`${id}-list`} role="listbox" aria-labelledby={labelId} ref={list}>
        {choices.map((c, i) => (
          <li
            id={`${id}-opt-${i}`}
            role="option"
            key={c}
            aria-selected={c === value}
            className={i === hl ? "hl" : undefined}
            onPointerEnter={() => setHl(i)}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => choose(i)}
          >
            {c}
          </li>
        ))}
      </ul>
      )}
    </div>
  );
}
