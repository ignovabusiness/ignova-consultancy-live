"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { nextCompact, pageProgress } from "~/lib/scroll";
import { AREAS, areaHref, offeringHref } from "~/lib/services";
import { Keep } from "./keep";

const NAV = [
  { href: "/insights/", label: "Insights" },
  { href: "/about/", label: "About" },
  { href: "/contact/", label: "Contact" },
];

const Chevron = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 4.5 6 7.5 9 4.5" />
  </svg>
);

const MenuIcon = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
  </svg>
);

const noSubscribe = () => () => {};

/**
 * The header on every page (DEC-400): sticky and dark charcoal, full height at the top of the page and compact once
 * the page has scrolled (html.scrolled), with the ember reading line along its bottom edge. The logo; Services (a
 * disclosure that opens the mega menu, never on hover alone), Insights, About and Contact; the solid "Book a free
 * consultation". Below 1024px a menu button opens a full-width sheet with the full navigation, Services as an
 * accordion. Both menus hang from the header's bottom edge, so they follow its height. The menus' links are in the
 * page's HTML even while closed, so search engines see them. The Services menu comes straight after its button, so
 * the next Tab goes into it (BUG-288). Until the page's script runs (or with JavaScript off), Services is a link to
 * /services/ and Menu a link that opens the same sheet through its address (#site-menu), so neither is a button that
 * does nothing (BUG-289) and Services, Insights and About stay in reach.
 */
export function Header() {
  const pathname = usePathname() ?? "/";
  // False in the static HTML and until the page's script has run; true after.
  const live = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  // Each menu remembers the page it was opened on, so going to another page closes it.
  const [megaAt, setMegaAt] = useState<string | null>(null);
  const [sheetAt, setSheetAt] = useState<string | null>(null);
  const mega = megaAt === pathname;
  const sheet = sheetAt === pathname;
  const setMega = (open: boolean | ((was: boolean) => boolean)) => setMegaAt((typeof open === "function" ? open(mega) : open) ? pathname : null);
  const setSheet = (open: boolean | ((was: boolean) => boolean)) => setSheetAt((typeof open === "function" ? open(sheet) : open) ? pathname : null);
  const megaButton = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const current = (href: string) => (pathname === href || (href !== "/" && pathname.startsWith(href)) ? "page" : undefined);

  // The compact state and the reading line follow the scroll. The line grows with the page; for a reader who asked
  // for reduced motion it is a full, still line (the CSS ignores --p).
  useEffect(() => {
    const root = document.documentElement;
    let frame = 0;
    const update = () => {
      frame = 0;
      root.classList.toggle("scrolled", nextCompact(root.classList.contains("scrolled"), root.scrollTop));
      rail.current?.style.setProperty("--p", pageProgress(root.scrollTop, root.scrollHeight, window.innerHeight).toFixed(4));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      root.classList.remove("scrolled");
    };
  }, []);

  // While the phone sheet is open, the page behind it does not scroll.
  useEffect(() => {
    document.body.classList.toggle("menu-open", sheet);
    return () => document.body.classList.remove("menu-open");
  }, [sheet]);

  // Escape closes a menu and returns focus to its button; a click outside the header closes them.
  useEffect(() => {
    if (!mega && !sheet) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (mega) megaButton.current?.focus();
      if (sheet) menuButton.current?.focus();
      setMegaAt(null);
      setSheetAt(null);
    };
    // Tabbing out of the Services menu closes it.
    const onFocus = (e: FocusEvent) => {
      const target = e.target as Node;
      if (megaButton.current?.contains(target) || document.getElementById("services-menu")?.contains(target)) return;
      setMegaAt(null);
    };
    const onClick = (e: MouseEvent) => {
      if (header.current && !header.current.contains(e.target as Node)) {
        setMegaAt(null);
        setSheetAt(null);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    if (mega) document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [mega, sheet]);

  // A link to a section of the page already open still closes the menu.
  const close = () => {
    setMega(false);
    setSheet(false);
  };

  return (
    <header className="topbar" ref={header}>
      <div className="wrap">
        <Link className="logo" href="/" aria-label="Ignova home">
          {/* eslint-disable-next-line @next/next/no-img-element -- a static export serves the logo as it is */}
          <img src="/brand/ignova-logo-light.png" alt="Ignova" width={1580} height={426} />
        </Link>
        <nav className="main" aria-label="Main">
          {live ? (
            <button
              ref={megaButton}
              type="button"
              aria-expanded={mega}
              aria-controls="services-menu"
              aria-current={pathname.startsWith("/services/") ? "page" : undefined}
              onClick={() => setMega((open) => !open)}
            >
              Services
              <Chevron className="chev" />
            </button>
          ) : (
            <Link href="/services/" aria-current={current("/services/")}>
              Services
              <Chevron className="chev" />
            </Link>
          )}
          <div className="mega" id="services-menu" hidden={!mega}>
            <div className="wrap">
              <div className="mega-grid">
                {AREAS.map((area) => (
                  <div className="mega-col" key={area.slug}>
                    <Link className="mega-cat" href={areaHref(area)} onClick={close}>
                      {area.name}
                    </Link>
                    <ul>
                      {area.offerings.map((o) => (
                        <li key={o.id}>
                          <Link href={offeringHref(area, o)} onClick={close}>
                            <b>{o.name}</b>
                            <span>{o.summary}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <div className="mega-foot">
                <Link className="link" href="/services/" onClick={close}>
                  Explore all services
                </Link>
                <Link className="link" href="/book/" aria-current={current("/book/")} onClick={close}>
                  <Keep>Book a free 30-minute consultation</Keep>
                </Link>
              </div>
            </div>
          </div>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={current(n.href)}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="right">
          {/* On /book/ the header's button is the current page and outlined, so the page's own Bookings button is its one
              orange action (the UX Consultant, batch 1). */}
          {/* The label by width: "Book a free 30-minute consultation" from 1024px (DEC-403 C1/F12), "Book a free
              consultation" from 380px, and "Book" below 380px, so the menu button stays on the screen (BUG-297; the short
              label needs 364px). Below 380px the rest of the short label is hidden visually but still read, so the name is "Book a free
              consultation", starting with the word people see (WCAG 2.5.3). At every width the name contains the
              visible label. */}
          <Link className={current("/book/") ? "btn secondary on-dark" : "btn primary"} href="/book/" aria-current={current("/book/")}>
            <span className="label-long"><Keep>Book a free 30-minute consultation</Keep></span>
            <span className="label-short">
              Book<span className="label-rest"> a free consultation</span>
            </span>
          </Link>
          {live ? (
            <button ref={menuButton} type="button" className="menu" aria-label="Menu" aria-expanded={sheet} aria-controls="site-menu" onClick={() => setSheet((open) => !open)}>
              <MenuIcon open={sheet} />
            </button>
          ) : (
            <a className="menu" href="#site-menu" aria-label="Menu">
              <MenuIcon open={false} />
            </a>
          )}
        </div>
        <div className="rail" ref={rail} aria-hidden="true" />
      </div>

      {/* Without the script the sheet has no hidden attribute and opens through its address (CSS :target). */}
      <nav className={live ? "sheet-menu" : "sheet-menu no-script"} id="site-menu" aria-label="Menu" hidden={live ? !sheet : undefined}>
        <details>
          <summary>
            Services
            <Chevron />
          </summary>
          {AREAS.map((area) => (
            <div key={area.slug}>
              <Link className="group" href={areaHref(area)} onClick={close}>
                {area.name}
              </Link>
              <ul>
                {area.offerings.map((o) => (
                  <li key={o.id}>
                    <Link href={offeringHref(area, o)} onClick={close}>
                      {o.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <Link className="all" href="/services/" onClick={close}>
            Explore all services
          </Link>
        </details>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-current={current(n.href)} onClick={close}>
            {n.label}
          </Link>
        ))}
        <Link href="/book/" aria-current={current("/book/")} onClick={close}>
          <span>
            <Keep>Book a free 30-minute consultation</Keep>
          </span>
        </Link>
      </nav>
    </header>
  );
}
