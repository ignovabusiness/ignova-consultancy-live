import { Fragment, type ReactNode } from "react";
import { splitKeep } from "~/lib/keep-together";

/**
 * React's side of BUG-300's one rule (lib/keep-together.ts): each compound number ("30-minute") in its own nowrap span.
 * Use it for every piece of text a component renders. Inside a flex or grid box (a button, a link styled as one) the
 * text must sit in one wrapper span, or the nowrap span becomes an item of its own (BUG-299).
 */
export function keepTogether(text: string): ReactNode {
  const parts = splitKeep(text);
  if (parts.length === 1) return text;
  return (
    <Fragment>
      {parts.map((p, i) =>
        i % 2 ? (
          <span className="nowrap" key={i}>
            {p}
          </span>
        ) : (
          p
        ),
      )}
    </Fragment>
  );
}

/** keepTogether for a node that may be a string (a component's text prop); any other node passes through as it is. */
export const keepNode = (node: ReactNode): ReactNode => (typeof node === "string" ? keepTogether(node) : node);

/** For literal text in a page: <Keep>A free, 30-minute call</Keep>. */
export function Keep({ children }: { children: string }) {
  return keepTogether(children);
}
