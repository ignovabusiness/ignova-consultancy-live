import type { ReactNode } from "react";
import { Label } from "./plates";
import { keepTogether } from "./keep";

/**
 * The reading band (DEC-402 batch 2): the calmer, lighter page head of the reading pages (Company details, the legal
 * pages, an Insights article). Grey, a rule beneath, no dots, no glow and no buttons: the label, the h1, then an
 * optional lede and a meta row. The text goes under it in a white Plate with the class "read", in a ReadingGrid.
 * Styles: .read-head in app/pages.css.
 */
export function ReadingBand({ label, title, lede, meta }: { label: ReactNode; title: string; lede?: string; meta?: ReactNode }) {
  return (
    <section className="read-head">
      <div className="wrap hero-grid">
        <div className="copy">
          {typeof label === "string" ? <Label square={false}>{label}</Label> : label}
          <h1 data-wipe="">
            <span className="w">{keepTogether(title)}</span>
          </h1>
          {lede && <p className="lede">{keepTogether(lede)}</p>}
          {meta && <div className="meta">{meta}</div>}
        </div>
      </div>
    </section>
  );
}
