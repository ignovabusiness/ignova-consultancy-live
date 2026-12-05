"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ChoiceSelect } from "~/components/choice-select";
import { DayGrid, type GridDay } from "~/components/day-grid";
import { Label } from "~/components/plates";
import { TimeSlots, type TimeSlot } from "~/components/time-slots";
import {
  EMAIL_MAX,
  NAME_MAX,
  SLOT_MINUTES,
  TURNSTILE_GIVE_UP_MS,
  invalidFields,
  showsFallback,
  ukDayLabel,
  ukIso,
  ukOffset,
  ukTimeLabel,
  type BookingRequest,
  type BookingResponse,
  type Question,
  type QuestionKey,
  type SlotDay,
} from "~/lib/booking-contract";
import { BOOKING_URL, HELLO_EMAIL } from "~/lib/site";
import { getQuestions, getSlots, postBooking } from "./api";
import { loadTurnstile, mountTurnstile, type TurnstileWidget } from "./turnstile";
import "./booking.css";
import { EMAIL_FIELD, KNOWN, NAME_FIELD, W, questionError, questionLabel, sizeText, type Group } from "./words";

/**
 * The Book page's online booking (DEC-409, design a4697e4f; DEC-411/412, design a01a772c): the #booking section, the
 * page itself under its white opener. Its server HTML is the fallback ("Online booking isn't available right now", in
 * the form's place), so a reader without JavaScript, or a build without a Turnstile site key, never sees a form that
 * cannot work. With a key, the loading state replaces it at once (BUG-304), and the form starts once the questions and
 * the 14 days have arrived, with the first free day chosen. Turnstile's script is fetched only on step 3 (DEC-409 tier
 * 2); when it cannot load, errs, or gives no token within TURNSTILE_GIVE_UP_MS, the booking goes without a token
 * (DEC-412, option A: nothing different is shown), and the server's own checks take its place. The form keeps the
 * server's form token in memory only and stores nothing. The section takes no motion.
 */

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

/** "loading": the script runs and the questions and times are on their way (BUG-304); the fallback only once a call fails. */
type Phase = "fallback" | "loading" | "form" | "booked";
type Step = 1 | 2 | 3;
/** Where focus goes next: the step's heading, the error summary, the booked heading, the chosen day, or a field by its id. */
type Focus = "heading" | "summary" | "done" | "day" | { id: string } | null;
/** The alert over step 1: the time has just gone (slot_taken), or the times were refreshed (expired). */
type Alert = "gone" | "refreshed" | null;

/** Today in UK time, as YYYY-MM-DD: the first of the 14 days. */
const ukToday = () => ukIso(new Date()).slice(0, 10);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** How many times the form waits and sends again after too_fast before it gives way to the fallback. */
const MAX_RESENDS = 3;

/**
 * The questions in the order of their meaning, not Bookings' (the PM on the UX Consultant's S1, design a01a772c): your
 * job title and department, your organisation's name, size and sector, any question the form does not know, then what
 * to discuss last. Name and email come before them all.
 */
const RANK: Record<QuestionKey, number> = { job_title: 0, department: 1, organisation: 2, size: 3, sector: 4, discuss: 9 };
export const byMeaning = (questions: Question[]) =>
  questions
    .map((q, i) => ({ q, i }))
    .sort((a, b) => (a.q.key ? RANK[a.q.key] : 5) - (b.q.key ? RANK[b.q.key] : 5) || a.i - b.i)
    .map(({ q }) => q);

const endOf = (start: string) => ukTimeLabel(new Date(Date.parse(start) + SLOT_MINUTES * 60_000));
const zoneOf = (instant: Date) => (ukOffset(instant) === "+01:00" ? "BST" : "GMT");
const withYear = (day: SlotDay) => `${day.label} ${day.date.slice(0, 4)}`;

/** The fallback's email address, with the chosen time as its subject once there is one (the UX Consultant's C5). */
export function mailtoFor(start: string | null) {
  if (!start) return `mailto:${HELLO_EMAIL}`;
  const at = new Date(start);
  return `mailto:${HELLO_EMAIL}?subject=${encodeURIComponent(W.subject(ukDayLabel(at), ukTimeLabel(at)))}`;
}

/**
 * The fallback, in the form's place (design a01a772c, (d)): one heading and one sentence for every cause; email first,
 * Microsoft's page second only when the build has its address; then Contact and the privacy sentence.
 */
export function Fallback({ start }: { start: string | null }) {
  const mailto = mailtoFor(start);
  const [before, after] = BOOKING_URL ? W.fallbackWithMicrosoft : W.fallbackEmailOnly;
  return (
    <div className="bk-grid">
      <div className="bk-form bk-fallback">
        <h2 id="bk-h2" tabIndex={-1}>
          {W.fallbackHeading}
        </h2>
        <p id="bookings-note">
          {before}
          <a className="link" href={mailto}>
            {HELLO_EMAIL}
          </a>
          {after}
        </p>
        <div className="actions">
          <a className="btn primary" href={mailto}>
            {W.fallbackEmail}
          </a>
          {BOOKING_URL && (
            <a className="btn secondary" href={BOOKING_URL} target="_blank" rel="noreferrer" aria-describedby="bookings-note">
              {W.fallbackMicrosoft}
            </a>
          )}
        </div>
        <p className="small">
          Prefer to write first?{" "}
          <Link className="link" href="/contact/">
            Contact us
          </Link>
          .
        </p>
        <Privacy />
      </div>
    </div>
  );
}

function Privacy() {
  return (
    <p className="small fine">
      {W.formPrivacy}
      <Link className="link" href="/privacy/">
        privacy notice
      </Link>
      {W.formPrivacyEnd}
    </p>
  );
}

/** The Confirm button's id: focus stays on it while booking and comes back to it after "Please try again." (BUG-303). */
const CONFIRM_ID = "bk-confirm";
/** The hidden field only robots fill in (DEC-412): a name browsers do not autofill. */
const HONEYPOT_ID = "bk-hp";

/** A field's DOM id. */
const fid = (id: string) => `bk-${id}`;

type Errors = Record<string, string>;

/** The #booking section: the fallback, the loading state, the three steps, then the booked card. */
export function Booking() {
  const [phase, setPhase] = useState<Phase>("fallback");
  const [days, setDays] = useState<SlotDay[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  // The server's latest form token, kept in memory only (DEC-412): each /slots answer brings a new one.
  const formToken = useRef("");
  const [booked, setBooked] = useState<BookingResponse | null>(null);
  const [step, setStep] = useState<Step>(1);
  const [day, setDay] = useState<string | null>(null);
  const [start, setStart] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const [alert, setAlert] = useState<Alert>(null);
  const [noTime, setNoTime] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [leaveBlank, setLeaveBlank] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [tsFailed, setTsFailed] = useState(false);
  const [tsBlocked, setTsBlocked] = useState(false);
  // Where focus goes after the next render; every request comes with a state change, so a render follows.
  const focusNext = useRef<Focus>(null);
  const setFocus = (f: Focus) => {
    focusNext.current = f;
  };
  const widget = useRef<TurnstileWidget | null>(null);
  // The widget once it is on the page, or null when Turnstile cannot load; Confirm waits for it.
  const ready = useRef<Promise<TurnstileWidget | null> | null>(null);
  const [holder, setHolder] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!SITE_KEY) return;
    let live = true;
    void (async () => {
      // With the script running, the loading state replaces the server's fallback at once (BUG-304); the fallback
      // comes back only when a call fails or passes CLIENT_TIMEOUT_MS.
      setPhase("loading");
      const [q, s] = await Promise.all([getQuestions(), getSlots(ukToday())]);
      if (!live) return;
      if (!q.ok || !s.ok) return setPhase("fallback");
      formToken.current = s.value.formToken;
      setQuestions(byMeaning(q.value.questions));
      setDays(s.value.days);
      setPhase("form");
    })();
    return () => {
      live = false;
    };
  }, []);

  const fallback = () => {
    setPhase("fallback");
    setFocus("heading");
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
          : document.getElementById(focus === "summary" ? "bk-problem" : focus === "done" ? "bk-done-h2" : "bk-h2");
    el?.focus();
    focusNext.current = null;
  });

  // Turnstile's script is fetched, and its widget put on the page, only on step 3 (the Product Manager, DEC-409 tier 2):
  // Turnstile keeps one item in the browser's storage, which only a reader who is booking should get. When it cannot
  // load (blocked, or past CLIENT_TIMEOUT_MS), its area goes and the booking goes without it (DEC-412, option A).
  useEffect(() => {
    if (phase !== "form" || step !== 3 || !holder) return;
    let live = true;
    const p = loadTurnstile().then((api) => {
      if (!live) return null;
      widget.current = mountTurnstile(api, holder, SITE_KEY);
      return widget.current;
    });
    ready.current = p.catch(() => null);
    p.catch(() => {
      if (live) setTsBlocked(true);
    });
    return () => {
      live = false;
      ready.current = null;
      widget.current?.remove();
      widget.current = null;
    };
  }, [phase, step, holder]);

  // The section is always on the page, with its status region there from the first render, the server HTML included,
  // before anything is announced in it (the UX Consultant's S3).
  const shell = (status: string, body: ReactNode) => (
    <section className="plate white bk" id="booking">
      <div className="visually-hidden" role="status" id="bk-status">
        {status}
      </div>
      <div className="wrap">{body}</div>
    </section>
  );

  if (phase === "fallback") return shell("", <Fallback start={start} />);

  if (phase === "loading")
    return shell(
      W.checking,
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
      </div>,
    );

  if (phase === "booked" && booked) {
    const at = new Date(booked.start);
    // Not a status: focus on its heading is enough (the UX Consultant's C6).
    return shell(
      "",
      <div className="bk-grid">
        <div className="bk-done">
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
      </div>,
    );
  }

  // The first day with free times is chosen on arrival (the UX Consultant's C2), until the reader chooses another.
  const shownDay = day ?? days.find((d) => d.times.length > 0)?.date ?? null;
  const chosenDay = days.find((d) => d.date === shownDay) ?? null;
  const chosenSlot = days.flatMap((d) => d.times).find((t) => t.start === start) ?? null;
  const go = (s: Step, focus: Focus = "heading") => {
    setStep(s);
    setFocus(focus);
  };

  // ---- step 1
  const gridDays: GridDay[] = days.map((d) => ({ date: d.date, label: withYear(d), open: d.times.length > 0 }));
  const slots: TimeSlot[] = (chosenDay?.times ?? []).map((t) => ({ value: t.start, label: t.label, end: endOf(t.start) }));
  const zone = zoneOf(chosenDay?.times[0] ? new Date(chosenDay.times[0].start) : new Date(`${shownDay ?? ukToday()}T12:00:00Z`));

  /** Back to step 1 with an alert and fresh times (and so a fresh form token); the answers stay. */
  async function backToTimes(why: Exclude<Alert, null>) {
    setStart(null);
    setAlert(why);
    go(1);
    setReloading(true);
    const s = await getSlots(ukToday());
    setReloading(false);
    if (!s.ok) return fallback();
    formToken.current = s.value.formToken;
    setDays(s.value.days);
  }

  // ---- step 2: name and email first, then the questions by meaning
  const allRequired = questions.every((q) => q.required);
  const setValue = (id: string, v: string) => setValues((old) => ({ ...old, [id]: v }));
  const answers = () => Object.fromEntries(questions.map((q) => [q.id, (values[q.id] ?? "").trim()]).filter(([, v]) => v));

  function check(): Errors {
    const bad = invalidFields(
      { start: start ?? "", name: values.name ?? "", email: values.email ?? "", answers: answers(), formToken: "-", leaveBlank: "" },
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
  /**
   * Turnstile's token, or null when the booking goes without one (DEC-412, option A): the script did not load, the
   * widget reported an error, or it gave no token within TURNSTILE_GIVE_UP_MS of Confirm.
   */
  async function turnstileToken(): Promise<string | null> {
    const waiting = ready.current;
    if (!waiting) return null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const giveUp = new Promise<null>((r) => {
      timer = setTimeout(() => r(null), TURNSTILE_GIVE_UP_MS);
    });
    // At most TURNSTILE_GIVE_UP_MS from Confirm. The script's own load limit (CLIENT_TIMEOUT_MS) runs from step 3
    // opening, so a script that hangs is usually given up before Confirm (QA, 6 Dec); a reader who confirms early sees
    // "Booking…" until one of the two limits ends the wait.
    const token = await Promise.race([waiting.then((w) => (w ? w.token().catch(() => null) : null)), giveUp]);
    clearTimeout(timer);
    if (!token) widget.current?.reset();
    return token;
  }

  async function confirm() {
    if (sending || !start) return;
    setTsFailed(false);
    setSending(true);
    const token = await turnstileToken();
    const body: BookingRequest = {
      start,
      name: (values.name ?? "").trim(),
      email: (values.email ?? "").trim(),
      answers: answers(),
      formToken: formToken.current,
      leaveBlank,
      ...(token ? { turnstileToken: token } : {}),
    };
    // "Booking…" covers the whole send: the basic path's minimum wait (too_fast) and the resend included.
    let r = await postBooking(body);
    for (let i = 0; i < MAX_RESENDS && !r.ok && r.error !== "failed" && r.error.code === "too_fast"; i++) {
      await sleep(Math.max(1, r.error.retryAfter ?? 1) * 1000);
      r = await postBooking(body);
    }
    setSending(false);
    if (token) widget.current?.reset(); // a token is used once
    if (r.ok) {
      setBooked(r.value);
      setPhase("booked");
      setFocus("done");
      return;
    }
    if (r.error === "failed" || showsFallback(r.error.code)) return fallback();
    const { code, fields = [] } = r.error;
    if (code === "turnstile_failed") {
      setFocus({ id: CONFIRM_ID });
      return setTsFailed(true);
    }
    if (code === "slot_taken") return void backToTimes("gone");
    if (code === "expired") return void backToTimes("refreshed");
    // invalid: back to the step that holds the field; anything the form cannot show is the fallback
    const msgs = messagesFor(fields);
    if (code === "invalid" && Object.keys(msgs).length) {
      setErrors(msgs);
      setStep(2);
      setFocus("summary");
    } else if (code === "invalid" && fields.includes("start")) void backToTimes("gone");
    else if (code === "invalid" && fields.includes("formToken")) void backToTimes("refreshed");
    else if (code === "invalid" && fields.length === 1 && fields[0] === "turnstileToken") {
      setFocus({ id: CONFIRM_ID });
      setTsFailed(true);
    } else fallback();
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (step === 1) {
      if (!start) return setNoTime(true);
      setAlert(null);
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
        ["Date", withYear(days.find((d) => d.times.includes(chosenSlot))!)],
        ["Time", `${chosenSlot.label} to ${endOf(chosenSlot.start)}, UK time (${zoneOf(new Date(chosenSlot.start))})`],
        ["Where", W.where],
        ["Length", W.length],
      ]
    : [];

  const alertWords = alert === "gone" ? [W.gone, W.goneKept] : alert === "refreshed" ? [W.refreshed, W.refreshedKept] : null;
  // What the status region says: "Booking…" while sending; on step 1 the times loading, then the alert and the day
  // having no times, either or both. The messages on the page stay visible; only this region is live, so nothing is read out twice.
  const status = sending
    ? W.booking
    : step === 1 && chosenDay
      ? reloading
        ? W.loading(chosenDay.label)
        : [...(alertWords ?? []), ...(slots.length ? [] : [W.noTimes(chosenDay.label)])].join(" ")
      : "";

  return shell(
    status,
    <>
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
          ) : chosenDay ? (
            <>
              <Rows rows={[["Date", withYear(chosenDay)]]} />
              <p className="small muted">{W.summaryPickTime}</p>
            </>
          ) : (
            <p className="small muted">{W.summaryEmpty}</p>
          )}
        </aside>
        <div className="bk-form">
          <h2 id="bk-h2" tabIndex={-1}>
            {W.headings[step - 1]}
          </h2>
          {step === 1 && alertWords && (
            <div className="alert">
              <p className="alert-h">{alertWords[0]}</p>
              <p>{alertWords[1]}</p>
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
          <form className="bk-step" method="post" noValidate onSubmit={submit}>
            {/* Only robots fill this in (DEC-412): hidden from people and from screen readers, never focused by Tab, and
                named so browsers do not fill it. Its value is sent as leaveBlank; the server refuses a filled one. */}
            <div className="bk-hp" aria-hidden="true">
              <label htmlFor={HONEYPOT_ID}>Leave this empty</label>
              <input id={HONEYPOT_ID} name="bk_hp_extra" type="text" tabIndex={-1} autoComplete="off" value={leaveBlank} onChange={(e) => setLeaveBlank(e.target.value)} />
            </div>
            {step === 1 && (
              <>
                <DayGrid
                  days={gridDays}
                  chosen={shownDay}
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
                {/* With the check blocked, its area and caption go: nothing else is different (DEC-412, option A). */}
                {!tsBlocked && (
                  <div className="ts">
                    <div className="ts-holder" ref={setHolder} />
                    <p className="small muted">{W.turnstileCaption}</p>
                    {tsFailed && (
                      <p className="err" role="alert">
                        {W.turnstileFailed}
                      </p>
                    )}
                  </div>
                )}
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
                <Privacy />
              </>
            )}
          </form>
        </div>
      </div>
    </>,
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
