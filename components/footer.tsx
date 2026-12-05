import Link from "next/link";
import { Lockup } from "~/components/lockup";
import { legalLine } from "~/lib/company";

/** The footer's three groups of company, privacy and legal links (DEC-400). */
export const FOOTER_GROUPS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Company",
    links: [
      { href: "/company/", label: "Company details" },
      { href: "/contact/", label: "Contact" },
    ],
  },
  {
    title: "Privacy",
    links: [
      { href: "/privacy/", label: "Privacy notice" },
      { href: "/cookies/", label: "Cookies" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/terms/", label: "Website terms of use" },
      { href: "/accessibility/", label: "Accessibility statement" },
      { href: "/security/", label: "Security reporting policy" },
    ],
  },
];

/**
 * The footer on every page (DEC-400): the header's solid charcoal under a hairline; the lockup; one navigation of three
 * groups, each a heading and a list; the legal line and the cookie note. The site's own navigation is in the header.
 */
export function Footer() {
  return (
    <footer className="site" id="site-footer">
      <div className="wrap">
        <div className="foot-top">
          <Lockup tone="dark" />
          <nav className="foot-groups" aria-label="Company, privacy and legal">
            {FOOTER_GROUPS.map((group) => (
              <div className="grp" key={group.title}>
                <h2>{group.title}</h2>
                <ul>
                  {group.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href}>{l.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <p className="legal">{legalLine(new Date().getFullYear())}</p>
        <p className="legal-note">This site sets no cookies for visitors and shows no consent banner. Its visitor statistics are cookie-free. On the Book page, a security check stores one item in your browser when you reach the final step to check and confirm a booking.</p>
      </div>
    </footer>
  );
}
