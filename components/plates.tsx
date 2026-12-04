import type { CSSProperties, ReactNode } from "react";
import { keepNode } from "./keep";

/**
 * The pieces of the site's page layout (DEC-400 part B, design e7; shared with every page by DEC-402). Each section is
 * a full-width plate (white, grey, chalk or dark) that opens with a label and a heading, and, where the section has an
 * introduction, the lede paragraphs beside them from 1024px. The styles are in app/plates.css.
 *
 * Motion (components/motion.tsx, PageMotion) reads three attributes: data-reveal (fades and rises in), data-wipe (a
 * heading wiped in from the left; its text sits in a .w span) and data-draw (the quotation's underline is drawn).
 * Without PageMotion on the page, or before its script runs, they do nothing: the page is its settled state.
 */

/** A reveal, optionally after a delay (the cards of a row arrive one after another). */
export const reveal = (delayMs = 0) => ({ "data-reveal": "", style: delayMs ? ({ "--d": `${delayMs}ms` } as CSSProperties) : undefined });

export type PlateTheme = "white" | "grey" | "chalk" | "dark";

/** A full-width plate. The dark ones carry the dotted texture (as does a hero with .dark-hero); .dark also turns the focus rings white (site.css). */
export function Plate({ theme, id, className, children }: { theme: PlateTheme; id?: string; className?: string; children: ReactNode }) {
  return (
    <section className={["plate", theme, className].filter(Boolean).join(" ")} id={id}>
      {children}
    </section>
  );
}

/**
 * A label above a heading: typed in sentence case and shown in capitals (.label-caps), so a screen reader reads the
 * words rather than spelling them out. "square" adds the small ember square before it.
 */
export function Label({ children, square = true, as: Tag = "p", className }: { children: ReactNode; square?: boolean; as?: "p" | "h2" | "h3"; className?: string }) {
  return <Tag className={["label-caps", "sq-label", square ? "sq" : "", className].filter(Boolean).join(" ")}>{children}</Tag>;
}

/** A section heading that wipes in. The heading comes before the lede paragraphs in the markup, whatever the layout. */
export function WipeHeading({ children }: { children: ReactNode }) {
  return (
    <h2 data-wipe="">
      <span className="w">{keepNode(children)}</span>
    </h2>
  );
}

/** A plate's opener: the label and heading, then the ledes (beside them from 1024px). */
export function Opener({ label, labelSquare = true, heading, ledes }: { label?: string; labelSquare?: boolean; heading: string; ledes?: ReactNode }) {
  return (
    <div className={ledes ? "opener has-ledes" : "opener"}>
      <div className="t">
        {label && <Label square={labelSquare}>{label}</Label>}
        <WipeHeading>{heading}</WipeHeading>
      </div>
      {ledes && (
        <div className="ledes" {...reveal(150)}>
          {ledes}
        </div>
      )}
    </div>
  );
}

/**
 * The square picture placeholder beside the hero's copy, until the real picture arrives. It is decoration, hidden from
 * screen readers; the picture's alt text is decided when it replaces this (empty if the picture is mood only, a short
 * description if it shows people or the product: the UX Consultant's note on rounds 3 to 7).
 */
export function HeroPlaceholder() {
  return (
    <div className="hero-ph" aria-hidden="true">
      <svg viewBox="0 0 48 48">
        <rect x="6" y="10" width="36" height="28" rx="3" />
        <path d="M6 33l10-10 8 8 6-6 12 12" />
        <circle cx="32" cy="18" r="3" />
      </svg>
      <span>Image</span>
    </div>
  );
}

/**
 * The one handwritten quotation on the site (Caveat, here only), with a hand-drawn ember line under its last words.
 * The line is decoration; the quotation reads the same without it.
 */
export function HandQuote({ before, underlined, after }: { before: string; underlined: string; after: string }) {
  return (
    <p className="hand-quote" {...reveal()}>
      {"“"}
      {before}
      <span className="ul-word">
        {underlined}
        <svg className="hand-line" viewBox="0 0 180 18" preserveAspectRatio="none" aria-hidden="true" focusable="false" data-draw="">
          <path d="M3 8c28-5 58-4 86-5 26-1 52 1 78 2M9 14c30-4 62-3 92-4 24-1 46 1 64 2" pathLength={100} />
        </svg>
      </span>
      {after}
      {"”"}
    </p>
  );
}
