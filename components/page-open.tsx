import Link from "next/link";
import type { ReactNode } from "react";
import { Keep, keepTogether } from "./keep";

/** Home's note under the opener's buttons, shown on every inner page (the PM's alignment with Home, DEC-402). */
export const HERO_NOTE = "A free, 30-minute conversation over Teams. No obligation or commitment needed. Supporting UK businesses.";

/**
 * An inner page's white opener (DEC-411, design a01a772c, light/build.py): the dark hero's place, with the same
 * label, heading, lede, buttons and Home's note on white, a hairline rule under it, and an optional side panel (pass a
 * HeroPanel with `light`). It replaced the dark PageHero (removed after DEC-411). A page whose own content
 * carries its action passes buttons={false}; other buttons go in actions; a line after them in extra. Book passes
 * className="book", buttons={false}, note={false} and the note's line as its lede: the heading and one line, then
 * the booking form straight away. The heading takes no motion. Styles: .page-open in app/pages.css.
 */
export function PageOpen({
  label,
  title,
  lede,
  aside,
  buttons = true,
  actions,
  extra,
  note = true,
  className,
}: {
  label: ReactNode;
  title: string;
  lede?: ReactNode;
  aside?: ReactNode;
  buttons?: boolean;
  actions?: ReactNode;
  extra?: ReactNode;
  note?: boolean;
  className?: string;
}) {
  return (
    <section className={["page-open", className].filter(Boolean).join(" ")}>
      <div className={aside ? "wrap open-grid has-side" : "wrap open-grid"}>
        <div className="copy">
          {typeof label === "string" ? <p className="label-caps sq-label">{label}</p> : label}
          <h1>{keepTogether(title)}</h1>
          {typeof lede === "string" ? lede && <p className="lede">{keepTogether(lede)}</p> : lede}
          {buttons && (
            <div className="actions">
              {actions ?? (
                <>
                  <Link className="btn primary big" href="/book/" data-forward>
                    <span>
                      <Keep>Book a free 30-minute consultation</Keep>
                    </span>
                  </Link>
                  <Link className="btn secondary big" href="/contact/">
                    Contact us
                  </Link>
                </>
              )}
            </div>
          )}
          {extra}
          {note && <p className="note">{keepTogether(HERO_NOTE)}</p>}
        </div>
        {aside}
      </div>
    </section>
  );
}
