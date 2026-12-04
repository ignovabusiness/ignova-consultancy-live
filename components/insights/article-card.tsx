import Link from "next/link";
import type { SearchEntry } from "~/lib/search";

/**
 * An article's card (DEC-402 batch 3, design ff533423): the category, the title as an h3 (the featured card's too: the
 * list has one h2 over all the cards), the date and the reading time; the featured card is wider, in the display face,
 * and adds the summary and the author. The picture shows only when the article has one of its own (1200:627, LinkedIn's
 * share size); otherwise the card is text only, and the featured card goes to two columns only with a picture. The whole
 * card is the title link's target. Used by the server pages and by the search results. Styles: app/insights/insights.css.
 */
export function ArticleCard({ entry, featured = false, byline }: { entry: SearchEntry; featured?: boolean; byline?: string }) {
  return (
    <article className={["art-card", featured ? "featured" : "", entry.image ? "has-img" : ""].filter(Boolean).join(" ")}>
      {entry.image && (
        // eslint-disable-next-line @next/next/no-img-element -- a static export serves the picture as it is
        <img className="art-img" src={entry.image} alt={entry.imageAlt} width={1200} height={627} loading="lazy" />
      )}
      <div className="art-text">
        <p className="art-cat">{entry.category}</p>
        <h3 className="art-title">
          <Link href={entry.href}>{entry.title}</Link>
        </h3>
        {featured && <p className="lede">{entry.summary}</p>}
        <p className="small">
          {byline ? `${byline} · ` : ""}
          <time dateTime={entry.date}>{entry.dateText}</time> · {entry.minutes} min read
        </p>
      </div>
    </article>
  );
}

/** Cards in a grid: one column on a phone, three from 768px. */
export function CardGrid({ entries }: { entries: SearchEntry[] }) {
  return (
    <ul className="art-grid" role="list">
      {entries.map((e) => (
        <li key={e.href}>
          <ArticleCard entry={e} />
        </li>
      ))}
    </ul>
  );
}
