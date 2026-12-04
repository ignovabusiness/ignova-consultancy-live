"use client";

import { useEffect, useRef, useState } from "react";
import { HeroPanel } from "~/components/hero-panel";
import { PageHero } from "~/components/page-hero";
import { Plate } from "~/components/plates";
import { search, type SearchEntry } from "~/lib/search";
import { CardGrid } from "./article-card";

/**
 * The Insights list's hero and articles, with the search (DEC-402 batch 3, design ff533423): the search form and the
 * category chips sit in the hero's "Search articles" panel, and the articles, or the search's results, in the grey
 * plate under it, below the list's one h2 ("Articles", visually hidden; every card title is an h3). Only for a list
 * with articles: an empty list has no panel (nothing to search or filter).
 *
 * The index is fetched once, on the first search, and filtered here in the browser (no search service). The query is
 * kept in the address (?q=), so a search can be shared or reloaded. Without JavaScript the search cannot run (a static
 * site has no server to filter on), so a note says so (BUG-289).
 */
export function InsightsSearch({
  hero,
  indexPath,
  chips,
  children,
}: {
  hero: { label: string; title: string; lede: string };
  indexPath: string;
  chips: React.ReactNode;
  children: React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("");
  const [results, setResults] = useState<SearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const index = useRef<SearchEntry[] | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function run(q: string) {
    const trimmed = q.trim();
    setActive(trimmed);
    const url = new URL(window.location.href);
    if (trimmed) url.searchParams.set("q", trimmed);
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
    if (!trimmed) {
      setResults(null);
      return;
    }
    try {
      if (!index.current) {
        const response = await fetch(indexPath);
        if (!response.ok) throw new Error(String(response.status));
        index.current = (await response.json()) as SearchEntry[];
      }
      setFailed(false);
      setResults(search(index.current, trimmed));
    } catch {
      setFailed(true);
      setResults(null);
    }
  }

  // A search in the address (a shared link, or the form sent without JavaScript) runs once the page loads.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q") ?? "";
    if (!q.trim()) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the address once, after the static page loads
    setQuery(q);
    void run(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on load
  }, []);

  function clear() {
    setQuery("");
    void run("");
    input.current?.focus();
  }

  return (
    <>
      <PageHero
        {...hero}
        buttons={false}
        note={false}
        aside={
          <HeroPanel title="Search articles" className="find">
            <form
              role="search"
              className="search"
              action="/insights/"
              onSubmit={(e) => {
                e.preventDefault();
                void run(query);
              }}
            >
              <label className="visually-hidden" htmlFor="insights-q">
                Search articles
              </label>
              <input ref={input} id="insights-q" name="q" type="search" placeholder="Search articles" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={200} autoComplete="off" />
              <button type="submit" className="btn secondary on-dark">
                Search
              </button>
            </form>
            <noscript>
              <p className="small">The search needs JavaScript, which is switched off in this browser. Browse a category instead.</p>
            </noscript>
            {failed && (
              <p className="small" role="alert">
                The search could not load. Please try again, or browse a category.
              </p>
            )}
            {chips}
          </HeroPanel>
        }
      />
      <Plate theme="grey" id="articles">
        <div className="wrap insights-list">
          <h2 className="visually-hidden">Articles</h2>
          {results === null ? (
            children
          ) : (
            <div className="search-results">
              {results.length ? (
                <>
                  <p className="small muted" role="status">
                    {results.length === 1 ? "1 article matches" : `${results.length} articles match`} &ldquo;{active}&rdquo;.
                  </p>
                  <CardGrid entries={results} />
                </>
              ) : (
                <div className="empty-box" role="status">
                  <h3>No articles match &ldquo;{active}&rdquo;</h3>
                  <p className="muted">
                    Try fewer words, or browse a category above. The search looks at titles, summaries, categories and tags; it runs in your browser, with no service
                    behind it.
                  </p>
                </div>
              )}
              <button type="button" className="btn secondary clear" onClick={clear}>
                Clear the search
              </button>
            </div>
          )}
        </div>
      </Plate>
    </>
  );
}
