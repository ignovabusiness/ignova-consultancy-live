import { describe, expect, it } from "vitest";
import { COMPACT_AFTER, EXPAND_BELOW, HEADER_SHRINK, nextCompact, pageProgress } from "./scroll";

describe("the reading line", () => {
  it("runs from 0 at the top to 1 at the foot", () => {
    expect(pageProgress(0, 3000, 1000)).toBe(0);
    expect(pageProgress(1000, 3000, 1000)).toBe(0.5);
    expect(pageProgress(2000, 3000, 1000)).toBe(1);
  });
  it("stays between 0 and 1 when the page overscrolls", () => {
    expect(pageProgress(-40, 3000, 1000)).toBe(0);
    expect(pageProgress(2100, 3000, 1000)).toBe(1);
  });
  it("is full on a page that does not scroll", () => {
    expect(pageProgress(0, 800, 1000)).toBe(1);
  });
  it("turns the header compact past 48px and full again only under 8px (BUG-294)", () => {
    expect(nextCompact(false, 48)).toBe(false);
    expect(nextCompact(false, 49)).toBe(true);
    expect(nextCompact(true, 20)).toBe(true);
    expect(nextCompact(true, 8)).toBe(true);
    expect(nextCompact(true, 7)).toBe(false);
  });
  it("cannot flicker: compacting shortens the page less than the gap between the two lines", () => {
    expect(COMPACT_AFTER - EXPAND_BELOW).toBeGreaterThan(HEADER_SHRINK);
    // At the foot of any page, compacting pulls the scroll back by at most the shrink, and the header stays compact.
    for (let range = 0; range <= 200; range++) {
      let compact = false;
      let top = range;
      for (let step = 0; step < 6; step++) {
        const next = nextCompact(compact, top);
        if (next !== compact) top = Math.max(0, Math.min(top, range + (compact ? HEADER_SHRINK : 0) - (next ? HEADER_SHRINK : 0)));
        if (step >= 2) expect(next, `range ${range}`).toBe(compact);
        compact = next;
      }
    }
  });
});
