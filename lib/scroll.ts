/**
 * The header turns compact once the page has scrolled past COMPACT_AFTER (px) and full again only near the top, under
 * EXPAND_BELOW. Compact, the header is 16px shorter and so is the page; the 40px between the two is wider than that,
 * so the page getting shorter can never bring the scroll back across the line and the header cannot flicker
 * (BUG-294). A state, not motion, so it is set for every reader.
 */
export const COMPACT_AFTER = 48;
export const EXPAND_BELOW = 8;
/** How much shorter the compact header is (4.5rem to 3.5rem). */
export const HEADER_SHRINK = 16;

export function nextCompact(wasCompact: boolean, scrollTop: number): boolean {
  return wasCompact ? scrollTop >= EXPAND_BELOW : scrollTop > COMPACT_AFTER;
}

/** How far down the page the reader is, from 0 at the top to 1 at the foot (1 if the page does not scroll). */
export function pageProgress(scrollTop: number, scrollHeight: number, viewport: number): number {
  const total = scrollHeight - viewport;
  return total > 0 ? Math.min(1, Math.max(0, scrollTop / total)) : 1;
}
