import type { ReactNode } from "react";
import { reveal } from "./plates";

/**
 * The hero's second column as a panel (DEC-402: "In short", "On this page", "Choose a time"), where no picture earns
 * the place: an aside with a small heading (an h2, shown as a label in capitals) and whatever the page puts in it. A
 * lighter charcoal card on the dark hero; with light, a white card on the reading band (the legal pages' contents). One a page (its heading's id names the aside). Styles: .hero-panel in app/pages.css.
 */
export function HeroPanel({ title, children, className, light }: { title: string; children: ReactNode; className?: string; light?: boolean }) {
  return (
    <aside className={["hero-panel", light ? "light" : "", className].filter(Boolean).join(" ")} aria-labelledby="hero-panel-title" {...reveal(300)}>
      <h2 className="label-caps sq-label" id="hero-panel-title">
        {title}
      </h2>
      {children}
    </aside>
  );
}
