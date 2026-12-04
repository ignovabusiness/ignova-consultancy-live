import Link from "next/link";

/** The two-digit number of a section (01, 02…), shown beside its link and over its opener. */
export const sectionNumber = (index: number) => String(index + 1).padStart(2, "0");

/**
 * The page contents (DEC-402, "On this page"): a navigation with a numbered list of links to the page's sections (the
 * section ids in lib/services.ts, or a legal page's h2 ids). The numbers are decoration; the ordered list already gives
 * the order. The legal pages leave them out (numbered={false}): their headings carry their own. Styles: .toc in app/pages.css.
 */
export function PageContents({ sections, numbered = true }: { sections: readonly { id: string; name: string }[]; numbered?: boolean }) {
  return (
    <nav aria-label="On this page">
      <ol className="toc">
        {sections.map((s, i) => (
          <li key={s.id}>
            <Link href={`#${s.id}`}>
              {numbered && (
                <span className="num" aria-hidden="true">
                  {sectionNumber(i)}
                </span>
              )}
              {s.name}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
