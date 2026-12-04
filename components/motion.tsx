"use client";

import { useEffect } from "react";

/** What motion animates (components/plates.tsx). */
export const MOTION_TARGETS = "[data-reveal],[data-wipe],[data-draw]";

/** The share of the window's foot the observer ignores (its rootMargin), so the scroll check matches it. */
const FOOT = 0.12;

type Target = Pick<Element, "classList" | "getBoundingClientRect">;

/** What startMotion needs from the browser, so that it can be tested without one. */
export type MotionEnv = {
  root: Pick<Element, "classList">;
  targets: () => Target[];
  reducedMotion: Pick<MediaQueryList, "matches" | "addEventListener" | "removeEventListener">;
  Observer: typeof IntersectionObserver | undefined;
  /** The window's height. */
  height: () => number;
  /** Runs a function before the next frame (requestAnimationFrame). */
  frame: (fn: () => void) => void;
  on: (type: "beforeprint" | "scroll" | "resize", fn: () => void) => void;
  off: (type: "beforeprint" | "scroll" | "resize", fn: () => void) => void;
};

/**
 * Starts a page's motion and returns what stops it. "motion" goes on <html> only for a reader who has not asked for
 * reduced motion and whose browser can tell when something scrolls into view; each target then gets "in" as it enters
 * the window. Asking for reduced motion while the page is open, printing it, or leaving it settles everything at once.
 *
 * The observer reports only what it sees inside the window, so a part the page jumps clean past (the End key, an
 * in-page link, a fast flick, a busy browser) would stay hidden above the window. So on every scroll (once a frame)
 * any part whose top has passed the observer's line also arrives; at the start, any part already above the window
 * (a page opened part-way down) arrives at once, with no animation.
 */
export function startMotion(env: MotionEnv): () => void {
  const { root, targets, reducedMotion, Observer } = env;
  if (!Observer) return () => {};
  const waiting = new Set<Target>();
  const arrive = (el: Target) => {
    el.classList.add("in");
    waiting.delete(el);
    observer.unobserve(el as Element);
  };
  const observer = new Observer(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) arrive(e.target);
    },
    { rootMargin: `0px 0px -${FOOT * 100}% 0px`, threshold: 0.1 },
  );
  /** Every waiting part whose top is above the line. */
  const passed = (line: number) => {
    for (const el of [...waiting]) if (el.getBoundingClientRect().top < line) arrive(el);
  };
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    env.frame(() => {
      queued = false;
      passed(env.height() * (1 - FOOT));
    });
  };
  const settle = () => {
    observer.disconnect();
    waiting.clear();
    root.classList.remove("motion");
    for (const el of targets()) el.classList.add("in");
  };
  const onChange = () => {
    if (reducedMotion.matches) settle();
  };
  if (reducedMotion.matches) settle();
  else {
    for (const el of targets()) {
      if (el.classList.contains("in")) continue;
      waiting.add(el);
      observer.observe(el as Element);
    }
    // Above the window already: shown before motion starts, so they never fade.
    for (const el of [...waiting]) if (el.getBoundingClientRect().bottom <= 0) arrive(el);
    root.classList.add("motion");
    env.on("scroll", onScroll);
    env.on("resize", onScroll);
  }
  reducedMotion.addEventListener("change", onChange);
  env.on("beforeprint", settle);
  return () => {
    reducedMotion.removeEventListener("change", onChange);
    env.off("beforeprint", settle);
    env.off("scroll", onScroll);
    env.off("resize", onScroll);
    settle();
  };
}

/**
 * A page's motion (DEC-400 part B, design e7; shared by DEC-402): headings wipe in, cards rise in, the quotation's
 * underline draws, each as it scrolls into view. Put it once in a page that uses the plates. It is a class on <html>,
 * "motion", added by this component once the page's script runs. Without it (reduced motion, no JavaScript, before the
 * script, or printing) the page is simply its settled state: nothing is hidden. The header's compact state
 * (html.scrolled) and its reading line are the header's own (components/header.tsx).
 */
export function PageMotion() {
  useEffect(
    () =>
      startMotion({
        root: document.documentElement,
        targets: () => Array.from(document.querySelectorAll(MOTION_TARGETS)),
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)"),
        Observer: typeof IntersectionObserver === "undefined" ? undefined : IntersectionObserver,
        height: () => window.innerHeight,
        frame: (fn) => void requestAnimationFrame(fn),
        on: (type, fn) => window.addEventListener(type, fn, { passive: true }),
        off: (type, fn) => window.removeEventListener(type, fn),
      }),
    [],
  );
  return null;
}
