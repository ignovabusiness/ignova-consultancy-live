import type { ReactNode } from "react";
import { reveal, WipeHeading } from "./plates";

/**
 * A section's opener with its number as the label (DEC-402; the area pages' offerings): the ember numeral in the
 * display face, hidden from screen readers so they hear the section's name only, the heading, and the ledes beside
 * them from 1024px. Styles: .opener in app/plates.css, .numeral in app/pages.css.
 */
export function NumberedOpener({ number, heading, ledes }: { number: string; heading: string; ledes?: ReactNode }) {
  return (
    <div className={ledes ? "opener has-ledes" : "opener"}>
      <div className="t">
        <p className="numeral" aria-hidden="true">
          {number}
        </p>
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
