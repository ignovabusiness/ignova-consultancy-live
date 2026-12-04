import type { ReactNode } from "react";
import { Label, reveal } from "./plates";
import { keepNode } from "./keep";

/**
 * A statement list (DEC-402): a label with the ember square (an h3, or an h2 with level={2} where the labels head the page's sections, as on Book; sentence case shown in capitals) over a list of
 * points, under a heavy rule. Put two in div.stmts.two or three in div.stmts.three. A point may carry a bold lead-in
 * (<b>Length:</b> 30 minutes). Styles: .stmt-list in app/pages.css.
 */
export function StatementList({ label, points, delayMs = 0, level = 3 }: { label: string; points: readonly ReactNode[]; delayMs?: number; level?: 2 | 3 }) {
  return (
    <div className="stmt-list" {...reveal(delayMs)}>
      <Label as={level === 2 ? "h2" : "h3"}>{label}</Label>
      <ul>
        {points.map((p, i) => (
          <li key={i}>{keepNode(p)}</li>
        ))}
      </ul>
    </div>
  );
}
