import { describe, expect, it } from "vitest";
import { startMotion, type MotionEnv } from "./motion";

/** A stand-in element: a class list and a place on the screen (its top and bottom against the window, in pixels). */
const el = (top: number, ...classes: string[]) => {
  const set = new Set(classes);
  const box = { top, bottom: top + 100 };
  return {
    box,
    classList: { add: (c: string) => void set.add(c), remove: (c: string) => void set.delete(c), contains: (c: string) => set.has(c) } as unknown as DOMTokenList,
    getBoundingClientRect: () => ({ top: box.top, bottom: box.bottom }) as DOMRect,
    has: (c: string) => set.has(c),
  };
};

const HEIGHT = 1000;

/**
 * A browser in miniature, its window 1000px tall: reduced motion on or off, an observer that records what it watches,
 * scroll, resize and print events, and frames that run when the test says.
 */
function fakeEnv({ reduce = false, observer = true, tops = [100, 2000, 3000] } = {}) {
  const root = el(0);
  const items = tops.map((t) => el(t));
  const watched = new Set<unknown>();
  let callback: IntersectionObserverCallback = () => {};
  const listeners: Record<string, (() => void)[]> = { change: [], beforeprint: [], scroll: [], resize: [] };
  let frames: (() => void)[] = [];
  const reducedMotion = {
    matches: reduce,
    addEventListener: (_: string, fn: () => void) => listeners.change.push(fn),
    removeEventListener: (_: string, fn: () => void) => (listeners.change = listeners.change.filter((f) => f !== fn)),
  };
  class Observer {
    constructor(cb: IntersectionObserverCallback) {
      callback = cb;
    }
    observe(t: unknown) {
      watched.add(t);
    }
    unobserve(t: unknown) {
      watched.delete(t);
    }
    disconnect() {
      watched.clear();
    }
  }
  const env: MotionEnv = {
    root,
    targets: () => items,
    reducedMotion: reducedMotion as unknown as MotionEnv["reducedMotion"],
    Observer: observer ? (Observer as unknown as typeof IntersectionObserver) : undefined,
    height: () => HEIGHT,
    frame: (fn) => void frames.push(fn),
    on: (type, fn) => listeners[type].push(fn),
    off: (type, fn) => (listeners[type] = listeners[type].filter((f) => f !== fn)),
  };
  const enter = (i: number) => callback([{ isIntersecting: true, target: items[i] } as unknown as IntersectionObserverEntry], {} as IntersectionObserver);
  const fire = (type: "change" | "beforeprint" | "scroll" | "resize") => listeners[type].forEach((f) => f());
  /** The page scrolls by dy pixels in one jump; the observer, as in a busy browser, reports nothing. */
  const jump = (dy: number) => {
    for (const i of items) {
      i.box.top -= dy;
      i.box.bottom -= dy;
    }
    fire("scroll");
  };
  const runFrames = () => {
    const due = frames;
    frames = [];
    due.forEach((f) => f());
    return due.length;
  };
  return { env, root, items, watched, reducedMotion, enter, fire, jump, runFrames, listeners };
}

describe("Page motion", () => {
  it("adds motion and watches every part", () => {
    const f = fakeEnv();
    startMotion(f.env);
    expect(f.root.has("motion")).toBe(true);
    expect(f.watched.size).toBe(3);
  });

  it("brings each part in as it enters the window, once", () => {
    const f = fakeEnv();
    startMotion(f.env);
    f.enter(1);
    expect(f.items[1].has("in")).toBe(true);
    expect(f.items[2].has("in")).toBe(false);
    expect(f.watched.has(f.items[1])).toBe(false);
  });

  it("brings in a part the page jumped clean past, which the observer never saw", () => {
    const f = fakeEnv();
    startMotion(f.env);
    f.jump(2500); // the End key: the first two parts are now above the window, the third in it
    expect(f.items.some((i) => i.has("in"))).toBe(false); // nothing until the frame
    expect(f.runFrames()).toBe(1);
    expect(f.items.every((i) => i.has("in"))).toBe(true);
    expect(f.watched.size).toBe(0);
  });

  it("leaves a part below the window waiting", () => {
    const f = fakeEnv();
    startMotion(f.env);
    f.jump(500); // the third part's top is at 2500, below the window
    f.runFrames();
    expect(f.items[2].has("in")).toBe(false);
    expect(f.watched.has(f.items[2])).toBe(true);
  });

  it("checks once a frame, however many scroll events arrive", () => {
    const f = fakeEnv();
    startMotion(f.env);
    f.fire("scroll");
    f.fire("scroll");
    f.fire("scroll");
    expect(f.runFrames()).toBe(1);
  });

  it("shows at once, without fading, a part already above the window when the page opens part-way down", () => {
    const f = fakeEnv({ tops: [-900, 100, 2000] });
    startMotion(f.env);
    expect(f.items[0].has("in")).toBe(true);
    expect(f.items[1].has("in")).toBe(false);
    expect(f.watched.has(f.items[0])).toBe(false);
  });

  it("does nothing to hide anything for a reader who asked for reduced motion", () => {
    const f = fakeEnv({ reduce: true });
    startMotion(f.env);
    expect(f.root.has("motion")).toBe(false);
    expect(f.items.every((i) => i.has("in"))).toBe(true);
    expect(f.listeners.scroll).toHaveLength(0);
  });

  it("settles at once when reduced motion is asked for while the page is open", () => {
    const f = fakeEnv();
    startMotion(f.env);
    f.reducedMotion.matches = true;
    f.fire("change");
    expect(f.root.has("motion")).toBe(false);
    expect(f.items.every((i) => i.has("in"))).toBe(true);
  });

  it("shows everything before printing", () => {
    const f = fakeEnv();
    startMotion(f.env);
    f.fire("beforeprint");
    expect(f.root.has("motion")).toBe(false);
    expect(f.items.every((i) => i.has("in"))).toBe(true);
  });

  it("leaves the page settled and stops listening when the page is left", () => {
    const f = fakeEnv();
    const stop = startMotion(f.env);
    stop();
    expect(f.root.has("motion")).toBe(false);
    for (const type of ["change", "beforeprint", "scroll", "resize"]) expect(f.listeners[type], type).toHaveLength(0);
  });

  it("never adds motion in a browser that cannot tell when something scrolls into view", () => {
    const f = fakeEnv({ observer: false });
    startMotion(f.env);
    expect(f.root.has("motion")).toBe(false);
  });
});
