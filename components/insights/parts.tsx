import Link from "next/link";
import type { Author } from "~/lib/authors";
import { initials } from "~/lib/authors";
import type { Category } from "~/lib/categories";
import { categoryHref } from "~/lib/categories";
import { INSIGHTS_PATH } from "~/lib/insights";
import { SITE_URL } from "~/lib/site";

/**
 * The category chips: All, then every category; the current one is filled and marked as the page. Pill links (a
 * category is a page), in the hero's panel (DEC-402 batch 3).
 */
export function CategoryChips({ list, current }: { list: Category[]; current?: string }) {
  return (
    <nav aria-label="Categories">
      <ul className="chips cat-chips" role="list">
        <li>
          <Link className={current ? "chip" : "chip on"} href={INSIGHTS_PATH} aria-current={current ? undefined : "page"}>
            All
          </Link>
        </li>
        {list.map((c) => (
          <li key={c.slug}>
            <Link className={current === c.slug ? "chip on" : "chip"} href={categoryHref(c)} aria-current={current === c.slug ? "page" : undefined}>
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** "Ignova Insights › …": every step but the page itself is a link. */
export function Crumbs({ trail }: { trail: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="crumbs">
      <ol>
        {trail.map((t) => (
          <li key={t.label}>{t.href ? <Link className="link" href={t.href}>{t.label}</Link> : <span aria-current="page">{t.label}</span>}</li>
        ))}
      </ol>
    </nav>
  );
}

/**
 * Nothing to show yet: said plainly, never filled with made-up articles. One left-aligned card with its button inside
 * (DEC-402 batch 3, the UX Consultant), for the list and a category alike.
 */
export function EmptyState({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="empty-state">
      <div className="empty-box" role="status">
        <h2>{title}</h2>
        <p className="muted">{children}</p>
        {action}
      </div>
    </div>
  );
}

/** The author's photograph, or their initials ("?" while the name is still a placeholder). */
export function Avatar({ author, size = "small" }: { author: Author; size?: "small" | "large" }) {
  if (author.photo) {
    // eslint-disable-next-line @next/next/no-img-element -- a static export serves the picture as it is
    return <img className={`avatar ${size}`} src={author.photo} alt={author.photoAlt} width={size === "large" ? 64 : 40} height={size === "large" ? 64 : 40} />;
  }
  return (
    <span className={`avatar ${size} initials`} aria-hidden="true">
      {initials(author.name)}
    </span>
  );
}

/**
 * Share on LinkedIn: a plain link to LinkedIn's own share page (no script, no tracking, DEC-388), in a new tab, which
 * the link says to a screen reader. An article has two (the band's and the side column's); the stylesheet shows one at a
 * time (DEC-402 batch 3).
 */
export function ShareOnLinkedIn({ path }: { path: string }) {
  const href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${SITE_URL}${path}`)}`;
  return (
    <a className="btn secondary share" href={href} target="_blank" rel="noreferrer">
      Share on LinkedIn<span className="visually-hidden"> (opens in a new tab)</span>
    </a>
  );
}

/** Structured data for search engines; "<" is escaped so no text can close the script. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
