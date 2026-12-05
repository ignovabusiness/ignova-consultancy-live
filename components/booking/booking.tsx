"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ChoiceSelect } from "~/components/choice-select";
import { DayGrid, type GridDay } from "~/components/day-grid";
import { HeroPanel } from "~/components/hero-panel";
import { Label } from "~/components/plates";
import { TimeSlots, type TimeSlot } from "~/components/time-slots";
import {
  EMAIL_MAX,
  NAME_MAX,
  SLOT_MINUTES,
  invalidFields,
  showsFallback,
  ukDayLabel,
  ukIso,
  ukOffset,
  ukTimeLabel,
  type BookingResponse,
  type Question,
  type SlotDay,
} from "~/lib/booking-contract";
import { BOOKING_URL, HELLO_EMAIL } from "~/lib/site";
import { getQuestions, getSlots, postBooking } from "./api";
import { loadTurnstile, mountTurnstile, type TurnstileWidget } from "./turnstile";
import "./booking.css";
import { EMAIL_FIELD, KNOWN, NAME_FIELD, W, questionError, questionLabel, sizeText, type Group } from "./words";

/**
 * The Book page's online booking (DEC-409, design a4697e4f): the hero panel and the #booking section, sharing one
 * state. The page's server HTML is the email fallback, so a reader without JavaScript, or a build without a Turnstile
 * site key, never sees a form that cannot work. With a key, the form starts once the questions and the 14 days have
 * arrived. Turnstile's script is fetched only on step 3, the only point at which Turnstile writes its one item to the
 * browser's storage (the Product Manager, DEC-409 tier 2); the form itself stores nothing. Any failure on the way, or
 * later a refusal that means the function cannot book (contract: showsFallback), a network error, the client timeout
 * or Turnstile's script not arriving, puts the fallback back. The section takes no motion: motion only finds what is
 * on the page when it starts.
 */

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

/** "loading": the script runs and the questions and times are on their way (BUG-304); the fallback only once a call fails. */
type Phase = "fallback" | "loading" | "form" | "booked";
type Step = 1 | 2 | 3;
/** Where focus goes next: a heading, the error summary, the panel, the chosen (or first open) day, or a field by its id. */
type Focus = "heading" | "summary" | "done" | "panel" | "day" | { id: string } | null;

type State = {
  phase: Phase;
  days: SlotDay[];
  questions: Question[];
};

const Ctx = createContext<{ state: State; setState: (s: Partial<State>) => void; booked: BookingResponse | null; setBooked: (b: BookingResponse) => void } | null>(null);
const useBooking = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("BookingProvider is missing");
  return c;
};

/** Today in UK time, as YYYY-MM-DD: the first of the 14 days. */
const ukToday = () => ukIso(new Date()).slice(0, 10);

/** Wraps the Book page so the panel and the section share the booking. */
export function BookingProvider({ children }: { children: ReactNode }) {
  const [state, set] = useState<State>({ phase: "fallback", days: [], questions: [] });
  const [booked, setBooked] = useState<BookingResponse | null>(null);
  const setState = useCallback((s: Partial<State>) => set((old) => ({ ...old, ...s })), []);

  useEffect(() => {
    if (!SITE_KEY) return;
    let live = true;
    void (async () => {
      // With the script running, the loading state replaces the server's fallback at once (BUG-304); the fallback
      // comes back only when a call fails or passes CLIENT_TIMEOUT_MS.
      setState({ phase: "loading" });
      const [q, s] = await Promise.all([getQuestions(), getSlots(ukToday())]);
      if (!live) return;
      if (!q.ok || !s.ok) return setState({ phase: "fallback" });
      setState({ phase: "form", questions: q.value.questions, days: s.value.days });
    })();
    return () => {
      live = false;
    };
  }, [setState]);

  const value = useMemo(() => ({ state, setState, booked, setBooked }), [state, setState, booked]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The page's existing privacy sentence (main's words). */
function PanelPrivacy() {
  return (
    <p className="small fine">
      {"Your name, work email and the time you choose are held by Microsoft Bookings, in Ignova's own Microsoft 365, and used to run the call. The "}
      <Link className="link" href="/privacy/">
        privacy notice
      </Link>{" "}
      says so in its own section.
    </p>
  );
}

function ContactLine() {
  return (
    <p className="small">
      Prefer to write first?{" "}
      <Link className="link" href="/contact/">
        Contact us
      </Link>
      .
    </p>
  );
}

const mailto = `mailto:${HELLO_EMAIL}`;

/** The fallback's words and buttons: email first; Microsoft's page second, only when the build has its address. */
function FallbackBody() {
  return BOOKING_URL ? (
    <>
      <p className="small" id="bookings-note">
        {"Our online booking isn't available right now. Email "}
        <a className="link" href={mailto}>
          {HELLO_EMAIL}
        </a>
        {" and we'll send you a time, or book on Microsoft's page (it opens on Microsoft Bookings, in a new tab)."}
      </p>
      <div className="actions">
        <a className="btn primary" href={mailto}>
          {W.fallbackEmail}
        </a>
        <a className="btn secondary on-dark" href={BOOKING_URL} target="_blank" rel="noreferrer" aria-describedby="bookings-note">
          {W.fallbackMicrosoft}
        </a>
      </div>
    </>
  ) : (
    <>
      <p className="small">
        Online booking opens soon. Until then, email{" "}
        <a className="link" href={mailto}>
          {HELLO_EMAIL}
        </a>{" "}
        and we will send you a time.
      </p>
      <a className="btn primary" href={mailto}>
        {W.fallbackEmail}
      </a>
    </>
  );
}

const endOf = (start: string) => ukTimeLabel(new Date(Date.parse(start) + SLOT_MINUTES * 60_000));
const zoneOf = (instant: Date) => (ukOffset(instant) === "+01:00" ? "BST" : "GMT");
const withYear = (day: SlotDay) => `${day.label} ${day.date.slice(0, 4)}`;

/** The hero's "Choose a time" panel in its three states: the fallback (the server HTML), the way in, and booked. */
export function BookingPanel() {
  const { state, booked } = useBooking();
  if (state.phase === "booked" && booked) {
    const at = new Date(booked.start);
    return (
      <HeroPanel title={W.bookedLabel} className="book">
        <p className="small">{W.bookedPanel(ukDayLabel(at), ukTimeLabel(at), endOf(booked.start))}</p>
        <PanelPrivacy />
      </HeroPanel>
    );
  }
  return (
    <HeroPanel title={W.panelTitle} className="book">
      {state.phase === "form" || state.phase === "loading" ? (
        <>
          <p className="small">{W.panelText}</p>
          <a
            className="btn primary"
            href="#booking"
            data-forward
            onClick={(e) => {
              e.preventDefault();
              document.getElementById("bk-h2")?.focus();
            }}
          >
            {W.panelButton}
          </a>
        </>
      ) : (
        <FallbackBody />
      )}
      <ContactLine />
      <PanelPrivacy />
    </HeroPanel>
  );
}

/** The Confirm button's id: focus comes back to it after "Please try again." (BUG-303). */
const CONFIRM_ID = "bk-confirm";

/** A field's DOM id. */
const fid = (id: string) => `bk-${id}`;

type Errors = Record<string, string>;

/** The #booking section: the three steps, then the booked card. Nothing until the form can work. */
export function BookingSection() {
  const { state, setState, booked, setBooked } = useBooking();
  const { phase, days, questions } = state;
  const [step, setStep] = useState<Step>(1);
  const [day, setDay] = useState<string | null>(null);
  const [start, setStart] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const [gone, setGone] = useState(false);
  const [noTime, setNoTime] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [tsFailed, setTsFailed] = useState(false);
  // Where focus goes after the next render; every request comes with a state change, so a render follows.
  const focusNext = useRef<Focus>(null);
  const setFocus = (f: Focus) => {
    focusNext.current = f;
  };
  const widget = useRef<TurnstileWidget | null>(null);
  // The widget once it is on the page; Confirm waits for it. It rejects when Turnstile's script does not load.
  const ready = useRef<Promise<TurnstileWidget> | null>(null);
  const [holder, setHolder] = useState<HTMLDivElement | null>(null);

  const fallback = () => {
    setState({ phase: "fallback" });
    setFocus("panel");
  };

  // Focus follows each step, so a screen reader hears where it is; it lands clear of the sticky header (CSS).
  useEffect(() => {
    const focus = focusNext.current;
    if (!focus) return;
    const el =
      typeof focus === "object"
        ? document.getElementById(focus.id)
        : focus === "day"
          ? document.querySelector<HTMLElement>('#booking .day-grid [tabindex="0"]')
          : focus === "panel"
            ? document.getElementById("hero-panel-title")
            : document.getElementById(focus === "summary" ? "bk-problem" : focus === "done" ? "bk-done-h2" : "bk-h2");
    if (el) {
      if (focus === "panel") el.setAttribute("tabindex", "-1");
      el.focus();
    }
    focusNext.current = null;
  });

  // Turnstile's script is fetched, and its widget put on the page, only on step 3 (the Product Manager, DEC-409 tier 2):
  // Turnstile keeps one item in the browser's storage, which only a reader who is booking should get. If the script
  // does not arrive within the client timeout, the fallback comes back.
  useEffect(() => {
    if (phase !== "form" || step !== 3 || !holder) return;
    let live = true;
    const p = loadTurnstile().then((api) => {
      if (!live) throw new Error("left step 3");
      widget.current = mountTurnstile(api, holder, SITE_KEY);
      return widget.current;
    });
    ready.current = p;
    p.catch(() => {
      if (!live) return;
      focusNext.current = "panel";
      setState({ phase: "fallback" });
    });
    return () => {
      live = false;
      ready.current = null;
      widget.current?.remove();
      widget.current = null;
    };
  }, [phase, step, holder, setState]);

  // The section is always on the page (hidden in the fallback), so its status region is there from the first render,
  // the server HTML included, before anything is announced in it (the UX Consultant's S3).
  const shell = (status: string, body: ReactNode) => (
    <section className="plate white bk" id="booking" hidden={phase === "fallback" || undefined}>
      <div className="visually-hidden" role="status" id="bk-status">
        {status}
      </div>
      {body}
    </section>
  );

  if (phase === "fallback") return shell("", null);

  if (phase === "loading")
    return shell(
      W.checking,
      <div className="wrap">
        <Label>{W.eyebrow}</Label>
        <div className="bk-form bk-loading">
          <h2 id="bk-h2" tabIndex={-1}>
            {W.headings[0]}
          </h2>
          <p className="small muted live">{W.checking}</p>
          <div className="slots" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <span className="slot skel" key={i} />
            ))}
          </div>
        </div>
      </div>,
    );

  if (phase === "booked" && booked) {
    const at = new Date(booked.start);
    return shell(
      "",
        <div className="wrap">
          <div className="bk-grid">
            <div className="bk-done" role="status">
              <Label>{W.bookedLabel}</Label>
              <h2 id="bk-done-h2" tabIndex={-1}>
                {W.bookedHeading(ukDayLabel(at), ukTimeLabel(at), endOf(booked.start))}
              </h2>
              <p className="lede">{W.bookedText(values.email?.trim() ?? "")}</p>
              <p className="muted">{W.bookedChange(HELLO_EMAIL)}</p>
              <Label as="h3">{W.bookedNext}</Label>
              <div className="actions">
                <Link className="btn secondary" href="/services/">
                  Explore our services
                </Link>
                <Link className="btn secondary" href="/insights/">
                  Read our insights
                </Link>
              </div>
            </div>
          </div>
        </div>,
    );
  }

  const chosenDay = days.find((d) => d.date === day) ?? null;
  const chosenSlot = days.flatMap((d) => d.times).find((t) => t.start === start) ?? null;
  const go = (s: Step, focus: Focus = "heading") => {
    setStep(s);
    setFocus(focus);
  };

  // ---- step 1
  const gridDays: GridDay[] = days.map((d) => ({ date: d.date, label: withYear(d), open: d.times.length > 0 }));
  const slots: TimeSlot[] = (chosenDay?.times ?? []).map((t) => ({ value: t.start, label: t.label, end: endOf(t.start) }));
  const zone = zoneOf(chosenDay?.times[0] ? new Date(chosenDay.times[0].start) : new Date(`${day ?? ukToday()}T12:00:00Z`));

  async function reloadTimes() {
    setReloading(true);
    const s = await getSlots(ukToday());
    setReloading(false);
    if (!s.ok) return fallback();
    setState({ days: s.value.days });
  }

  // ---- step 2: the fields, name and email first, then the questions in Bookings' order
  const allRequired = questions.every((q) => q.required);
  const setValue = (id: string, v: string) => setValues((old) => ({ ...old, [id]: v }));

  function check(): Errors {
    const answers = Object.fromEntries(questions.map((q) => [q.id, (values[q.id] ?? "").trim()]).filter(([, v]) => v));
    const bad = invalidFields(
      { start: start ?? "", name: values.name ?? "", email: values.email ?? "", answers, turnstileToken: "-" },
      questions,
    );
    return messagesFor(bad);
  }
  function messagesFor(bad: string[]): Errors {
    const out: Errors = {};
    if (bad.includes("name")) out.name = NAME_FIELD.error;
    if (bad.includes("email")) out.email = EMAIL_FIELD.error;
    for (const q of questions) if (bad.includes(q.id)) out[q.id] = questionError(q);
    return out;
  }

  // ---- step 3
  async function confirm() {
    if (sending || !start) return;
    setTsFailed(false);
    setSending(true);
    let w: TurnstileWidget;
    try {
      w = await ready.current!;
    } catch {
      setSending(false); // the script did not load (the effect above shows the fallback), or the reader left step 3
      return;
    }
    let token: string;
    try {
      token = await w.token();
    } catch {
      // Leaving step 3 removes the widget, which rejects the check in flight: no message then.
      if (widget.current !== w) return setSending(false);
      widget.current?.reset();
      setSending(false);
      setTsFailed(true);
      setFocus({ id: CONFIRM_ID });
      return;
    }
    const answers = Object.fromEntries(questions.map((q) => [q.id, (values[q.id] ?? "").trim()]).filter(([, v]) => v));
    const r = await postBooking({ start, name: (values.name ?? "").trim(), email: (values.email ?? "").trim(), answers, turnstileToken: token });
    setSending(false);
    if (r.ok) {
      setBooked(r.value);
      setState({ phase: "booked" });
      setFocus("done");
      return;
    }
    widget.current?.reset();
    if (r.error === "failed" || showsFallback(r.error.code)) return fallback();
    if (r.error.code === "turnstile_failed") {
      setFocus({ id: CONFIRM_ID });
      return setTsFailed(true);
    }
    if (r.error.code === "slot_taken") {
      setStart(null);
      setGone(true);
      go(1);
      return void reloadTimes();
    }
    // invalid: back to the step that holds the field; anything the form cannot show is the fallback
    const fields = r.error.fields ?? [];
    const msgs = messagesFor(fields);
    if (Object.keys(msgs).length) {
      setErrors(msgs);
      setStep(2);
      setFocus("summary");
    } else if (fields.includes("start")) {
      setStart(null);
      setGone(true);
      go(1);
      void reloadTimes();
    } else if (fields.length === 1 && fields[0] === "turnstileToken") {
      setFocus({ id: CONFIRM_ID });
      setTsFailed(true);
    }
    else fallback();
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (step === 1) {
      if (!start) return setNoTime(true);
      setGone(false);
      return go(2);
    }
    if (step === 2) {
      const errs = check();
      setErrors(errs);
      if (Object.keys(errs).length) return setFocus("summary");
      return go(3);
    }
    void confirm();
  }

  const callRows: [string, string][] = chosenSlot
    ? [
        ["Date", withYear(chosenDay ?? days.find((d) => d.times.includes(chosenSlot))!)],
        ["Time", `${chosenSlot.label} to ${endOf(chosenSlot.start)}, UK time (${zoneOf(new Date(chosenSlot.start))})`],
        ["Where", W.where],
        ["Length", W.length],
      ]
    : [];

  // What the status region says: the times loading or missing, and a booking being sent. The messages on the page
  // stay visible as they were; only this region is live, so nothing is read out twice.
  const status = chosenDay && step === 1 ? (reloading ? W.loading(chosenDay.label) : slots.length ? "" : W.noTimes(chosenDay.label)) : sending ? W.booking : "";

  return shell(
    status,
      <div className="wrap">
        <Label>{W.eyebrow}</Label>
        <ol className="bk-steps" aria-label="Booking steps">
          {W.steps.map((s, i) => {
            const n = i + 1;
            const done = n < step;
            return (
              <li key={s} className={done ? "done" : n === step ? "cur" : undefined} aria-current={n === step ? "step" : undefined}>
                <span className="num" aria-hidden="true">
                  {done ? "✓" : n}
                </span>
                <span className="visually-hidden">{`Step ${n} of 3${done ? ", done" : ""}: `}</span>
                <span className="of" aria-hidden="true">{`Step ${n} of 3: `}</span>
                {s}
              </li>
            );
          })}
        </ol>
        <div className="bk-grid has-side">
          <aside className={`bk-side s${step}`} aria-labelledby="bk-sum">
            <Label as="h2" square={false} className="bk-sum-h">
              <span id="bk-sum">{W.summaryTitle}</span>
            </Label>
            {chosenSlot ? (
              <>
                <Rows rows={callRows} />
                {step > 1 && (
                  <button type="button" className="link as-link" onClick={() => go(1, "day")} disabled={sending}>
                    {W.changeTime}
                  </button>
                )}
              </>
            ) : (
              <p className="small muted">{W.summaryEmpty}</p>
            )}
          </aside>
          <div className="bk-form">
            <h2 id="bk-h2" tabIndex={-1}>
              {W.headings[step - 1]}
            </h2>
            {step === 1 && gone && (
              <div className="alert" role="alert">
                <p className="alert-h">{W.gone}</p>
                <p>{W.goneKept}</p>
              </div>
            )}
            {step === 2 && Object.keys(errors).length > 0 && (
              <div className="alert" tabIndex={-1} id="bk-problem" aria-labelledby="bk-problem-h">
                <p className="alert-h" id="bk-problem-h">
                  {W.problem}
                </p>
                <p>{W.problemCount(Object.keys(errors).length)}</p>
                <ul>
                  {orderedErrors(errors, questions).map(([id, msg]) => (
                    <li key={id}>
                      <a
                        href={`#${fid(id)}`}
                        onClick={(e) => {
                          e.preventDefault();
                          document.getElementById(fid(id))?.focus();
                        }}
                      >
                        {msg}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <form className="bk-step" action="#" method="post" noValidate onSubmit={submit}>
              {step === 1 && (
                <>
                  <DayGrid
                    days={gridDays}
                    chosen={day}
                    caption={W.daysCaption}
                    todayText={W.today}
                    noTimesText={W.noFreeTimes}
                    onChoose={(d) => {
                      setDay(d);
                      if (!days.find((x) => x.date === d)?.times.some((t) => t.start === start)) setStart(null);
                    }}
                  />
                  {chosenDay ? (
                    <TimeSlots
                      legend={W.timesLegend(chosenDay.label, zone)}
                      hint={W.timesHint}
                      slots={slots}
                      chosen={start}
                      onChoose={(v) => {
                        setStart(v);
                        setNoTime(false);
                      }}
                      state={reloading ? "loading" : slots.length ? "ready" : "none"}
                      message={reloading ? W.loading(chosenDay.label) : W.noTimes(chosenDay.label)}
                    />
                  ) : (
                    <p className="small muted">{W.pickDay}</p>
                  )}
                  {noTime && !start && (
                    <p className="err" role="alert">
                      {W.chooseTimeFirst}
                    </p>
                  )}
                </>
              )}
              {step === 2 && (
                <>
                  {allRequired && <p className="small muted req">{W.required}</p>}
                  <div className="fields">
                    <TextField id={NAME_FIELD.id} label={NAME_FIELD.label} autoComplete={NAME_FIELD.autoComplete} maxLength={NAME_MAX} value={values.name ?? ""} onChange={setValue} error={errors.name} />
                    <TextField
                      id={EMAIL_FIELD.id}
                      label={EMAIL_FIELD.label}
                      hint={EMAIL_FIELD.hint}
                      type="email"
                      autoComplete={EMAIL_FIELD.autoComplete}
                      maxLength={EMAIL_MAX}
                      value={values.email ?? ""}
                      onChange={setValue}
                      error={errors.email}
                    />
                    {questions.map((q) =>
                      q.type === "choice" ? (
                        <ChoiceField key={q.id} q={q} value={values[q.id] ?? ""} onChange={setValue} error={errors[q.id]} />
                      ) : (
                        <TextField
                          key={q.id}
                          id={q.id}
                          label={questionLabel(q)}
                          hint={q.key ? KNOWN[q.key].hint : undefined}
                          autoComplete={q.key ? KNOWN[q.key].autoComplete : undefined}
                          maxLength={q.maxLength}
                          multiline={q.multiline}
                          required={q.required}
                          value={values[q.id] ?? ""}
                          onChange={setValue}
                          error={errors[q.id]}
                        />
                      ),
                    )}
                  </div>
                </>
              )}
              {step === 3 && (
                <>
                  <Check title={W.groups.call} rows={callRows} onEdit={() => go(1, "day")} disabled={sending} />
                  {groupsFor(questions, values).map((g) => (
                    <Check key={g.title} title={g.title} rows={g.rows} one={g.one} onEdit={() => go(2, { id: g.first })} disabled={sending} />
                  ))}
                  <div className="ts">
                    <div className="ts-holder" ref={setHolder} />
                    <p className="small muted">{W.turnstileCaption}</p>
                    {tsFailed && (
                      <p className="err" role="alert">
                        {W.turnstileFailed}
                      </p>
                    )}
                  </div>
                </>
              )}
              <div className="actions bk-nav">
                {step > 1 && (
                  <button type="button" className="btn secondary" onClick={() => go((step - 1) as Step)} disabled={sending}>
                    {W.back}
                  </button>
                )}
                {/* While booking, Confirm is aria-disabled, never disabled, so focus stays on it (BUG-303); a second press does nothing. */}
                <button
                  type="submit"
                  id={step === 3 ? CONFIRM_ID : undefined}
                  className={step === 3 ? "btn primary big" : "btn primary"}
                  data-forward
                  aria-disabled={(step === 1 && !start) || sending || undefined}
                >
                  {step === 3 ? (sending ? W.booking : W.confirm) : W.continue}
                </button>
              </div>
              {step === 3 && (
                <>
                  <p className="small muted">{W.confirmNote((values.email ?? "").trim())}</p>
                  <p className="small fine">
                    {W.formPrivacy}
                    <Link className="link" href="/privacy/">
                      privacy notice
                    </Link>
                    {W.formPrivacyEnd}
                  </p>
                </>
              )}
            </form>
          </div>
        </div>
      </div>,
  );
}

/** The errors in the order of the fields. */
function orderedErrors(errors: Errors, questions: Question[]) {
  return ["name", "email", ...questions.map((q) => q.id)].filter((id) => errors[id]).map((id) => [id, errors[id]] as const);
}

function Rows({ rows, one }: { rows: [string, string][]; one?: boolean }) {
  return (
    <dl className={one ? "kv light one" : "kv light"}>
      {rows.map(([k, v], i) => (
        <div key={`${k}${i}`}>
          {!one && <dt>{k}</dt>}
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One group of the check step, with its Edit button ("Edit your details"). */
function Check({ title, rows, one, onEdit, disabled }: { title: string; rows: [string, string][]; one?: boolean; onEdit: () => void; disabled?: boolean }) {
  return (
    <section className="cf" aria-label={title}>
      <div className="cf-h">
        <Label as="h3">{title}</Label>
        <button type="button" className="link as-link" onClick={onEdit} disabled={disabled} aria-label={`${W.edit} ${title[0].toLowerCase()}${title.slice(1)}`}>
          {W.edit}
        </button>
      </div>
      <Rows rows={rows} one={one} />
    </section>
  );
}

/** The check step's groups after The call: Your details, Your organisation, What to discuss, Other questions. */
function groupsFor(questions: Question[], values: Record<string, string>) {
  const answer = (q: Question) => {
    const v = (values[q.id] ?? "").trim();
    if (!v) return W.notAnswered;
    return q.key === "size" ? sizeText(v) : v;
  };
  const of = (g: Group) => questions.filter((q) => q.key && KNOWN[q.key].group === g);
  const details: [string, string][] = [
    ["Name", (values.name ?? "").trim()],
    ["Email", (values.email ?? "").trim()],
    ...of("details").map((q) => [KNOWN[q.key!].row, answer(q)] as [string, string]),
  ];
  // Each group's Edit button focuses the group's first field on step 2 (`first`, a field's DOM id; the UX Consultant's S2).
  const out: { title: string; rows: [string, string][]; one?: boolean; first: string }[] = [{ title: W.groups.details, rows: details, first: fid(NAME_FIELD.id) }];
  const known = (g: Group) => of(g).map((q) => [KNOWN[q.key!].row, answer(q)] as [string, string]);
  if (of("organisation").length) out.push({ title: W.groups.organisation, rows: known("organisation"), first: fid(of("organisation")[0].id) });
  if (of("discuss").length) out.push({ title: W.groups.discuss, rows: known("discuss"), one: true, first: fid(of("discuss")[0].id) });
  const unknown = questions.filter((q) => !q.key);
  if (unknown.length) out.push({ title: W.groups.other, rows: unknown.map((q) => [q.label, answer(q)] as [string, string]), first: fid(unknown[0].id) });
  return out;
}

const describedBy = (...ids: (string | false | undefined)[]) => ids.filter(Boolean).join(" ") || undefined;

function TextField({
  id,
  label,
  hint,
  type = "text",
  autoComplete,
  maxLength,
  multiline,
  required = true,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  hint?: string;
  type?: "text" | "email";
  autoComplete?: string;
  maxLength: number;
  multiline?: boolean;
  required?: boolean;
  value: string;
  onChange: (id: string, v: string) => void;
  error?: string;
}) {
  const f = fid(id);
  const props = {
    id: f,
    name: id,
    className: "field",
    maxLength,
    value,
    required,
    autoComplete,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy(hint && `${f}-hint`, error && `${f}-error`),
  };
  return (
    <div className={error ? "f has-err" : "f"}>
      <label htmlFor={f}>{label}</label>
      {hint && (
        <p className="hint" id={`${f}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="err" id={`${f}-error`}>
          {error}
        </p>
      )}
      {multiline ? (
        <textarea {...props} rows={5} onChange={(e) => onChange(id, e.target.value)} />
      ) : (
        <input {...props} type={type} inputMode={type === "email" ? "email" : undefined} onChange={(e) => onChange(id, e.target.value)} />
      )}
    </div>
  );
}

function ChoiceField({ q, value, onChange, error }: { q: Question; value: string; onChange: (id: string, v: string) => void; error?: string }) {
  const f = fid(q.id);
  const hint = q.key ? KNOWN[q.key].hint : undefined;
  return (
    <div className={error ? "f has-err" : "f"}>
      <label htmlFor={f} id={`${f}-label`}>
        {questionLabel(q)}
      </label>
      {hint && (
        <p className="hint" id={`${f}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="err" id={`${f}-error`}>
          {error}
        </p>
      )}
      <ChoiceSelect
        id={f}
        labelId={`${f}-label`}
        choices={q.choices ?? []}
        value={value}
        placeholder={W.choose}
        onChange={(v) => onChange(q.id, v)}
        required={q.required}
        invalid={Boolean(error)}
        describedBy={describedBy(hint && `${f}-hint`, error && `${f}-error`)}
      />
    </div>
  );
}
