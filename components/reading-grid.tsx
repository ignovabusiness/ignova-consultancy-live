import type { ReactNode } from "react";

/**
 * The reading grid (DEC-402 batch 2, design 3292f31c): the text of a reading page, with an optional side column (the
 * legal pages' contents; the article's author card) beside it from 1024px, sticky under the header. Text runs at about
 * 38rem a line and tables take the whole column, so the row still reaches the container's edge (DEC-399). On a phone
 * the side column comes after the text, or before it with sideFirst (the contents): then it is first in the markup too,
 * so the reading order matches what is seen (the UX Consultant, batch 2). Use inside a white Plate with the
 * class "read", under a ReadingBand. Styles: .read-grid in app/pages.css.
 */
export function ReadingGrid({ children, side, sideFirst = false }: { children: ReactNode; side?: ReactNode; sideFirst?: boolean }) {
  const className = ["read-grid", side ? "has-side" : "", side && sideFirst ? "side-first" : ""].filter(Boolean).join(" ");
  return (
    <div className={className}>
      {side && sideFirst && <div className="read-side">{side}</div>}
      <div className="read-main">{children}</div>
      {side && !sideFirst && <div className="read-side">{side}</div>}
    </div>
  );
}
