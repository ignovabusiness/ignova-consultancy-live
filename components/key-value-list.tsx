import type { ReactNode } from "react";
import { keepNode } from "./keep";

/**
 * Terms and their values as a definition list (DEC-402): "kv" in a hero panel (the Services hub's "In short"), "facts"
 * on a reading page (Company details). Styles: .kv and .facts in app/pages.css.
 */
export function KeyValueList({ items, variant = "kv" }: { items: readonly (readonly [string, ReactNode])[]; variant?: "kv" | "facts" }) {
  return (
    <dl className={variant}>
      {items.map(([term, value]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{keepNode(value)}</dd>
        </div>
      ))}
    </dl>
  );
}
