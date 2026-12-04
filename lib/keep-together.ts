/**
 * Compound numbers that must never break at their hyphen ("30- / minute"), BUG-300: a number, in figures or in words,
 * joined to a unit of time ("30-minute", "five-day", "half-hour"). Dates ("2026-12-04") and words such as "pre-launch"
 * are not matched. The one rule for the whole site: whatever renders text wraps each match in a nowrap span
 * (components/keep.tsx for React, keepTogetherHtml for HTML made from Markdown). The words themselves never change (no
 * non-breaking hyphen), so copying, searching and the words check see the same text.
 */
export const KEEP_TOGETHER = /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|half)-(?:minute|hour|day|week|month|year)s?\b/gi;

/** The text cut into plain runs and the compound numbers between them: [text, match, text, match, ..., text]. */
export function splitKeep(text: string): string[] {
  const parts: string[] = [];
  let last = 0;
  for (const m of text.matchAll(KEEP_TOGETHER)) {
    parts.push(text.slice(last, m.index), m[0]);
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return parts;
}

/** The same rule for HTML made from Markdown (articles, the legal pages): only the text between tags changes. */
export const keepTogetherHtml = (html: string) =>
  html.replace(/(^|>)([^<]+)/g, (_, open: string, text: string) => open + text.replace(KEEP_TOGETHER, (m) => `<span class="nowrap">${m}</span>`));
