import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AUTHORS, CATEGORIES } from "~/lib/insights.test-helpers";
import type { SearchEntry } from "~/lib/search";
import { ArticleCard, CardGrid } from "./article-card";
import { Avatar, CategoryChips, Crumbs, EmptyState, JsonLd, ShareOnLinkedIn } from "./parts";

const ENTRY: SearchEntry = {
  href: "/insights/a/",
  title: "A title",
  summary: "A summary",
  category: "ITSM consultancy",
  categoryHref: "/insights/category/itsm-consultancy/",
  date: "2026-11-01",
  dateText: "1 November 2026",
  minutes: 4,
  image: "",
  imageAlt: "",
  tags: [],
};

// Outside a build, next/link drops the trailing "/" that next.config's trailingSlash puts back; the built pages are
// checked with it in place (npm run build).
describe("the Insights parts", () => {
  it("draw a text-only card with its category, linked title (an h3), date and reading time; a picture only of its own", () => {
    const html = renderToStaticMarkup(<ArticleCard entry={ENTRY} />);
    expect(html).toMatch(/^<article class="art-card">/);
    expect(html).not.toContain("<img");
    const pictured = renderToStaticMarkup(<ArticleCard entry={{ ...ENTRY, image: "/insights/a.png", imageAlt: "A desk" }} />);
    expect(pictured).toMatch(/^<article class="art-card has-img"><img class="art-img" src="\/insights\/a.png" alt="A desk"/);
    expect(html).toContain("ITSM consultancy");
    expect(html).toContain('<h3 class="art-title"><a href="/insights/a">A title</a></h3>');
    expect(html).toContain('<time dateTime="2026-11-01">1 November 2026</time> · 4 min read');
    expect(html).not.toContain("A summary");
    const featured = renderToStaticMarkup(<ArticleCard entry={ENTRY} featured byline="[Founder's name]" />);
    expect(featured).toMatch(/^<article class="art-card featured">/);
    expect(featured).toContain('<h3 class="art-title">');
    expect(featured).not.toContain("<h2");
    expect(featured).toContain("A summary");
    expect(renderToStaticMarkup(<CardGrid entries={[ENTRY, { ...ENTRY, href: "/insights/b/" }]} />).match(/<li>/g)).toHaveLength(2);
  });

  it("mark the current category, or All", () => {
    const all = renderToStaticMarkup(<CategoryChips list={CATEGORIES} />);
    expect(all).toContain('<a class="chip on" aria-current="page" href="/insights">All</a>');
    const one = renderToStaticMarkup(<CategoryChips list={CATEGORIES} current="employee-lifecycle-management" />);
    expect(one).toContain('<a class="chip on" aria-current="page" href="/insights/category/employee-lifecycle-management">Employee Lifecycle Management</a>');
    expect(one).toContain('<a class="chip" href="/insights">All</a>');
  });

  it("say plainly when there is nothing yet, in one card with its button inside", () => {
    const html = renderToStaticMarkup(
      <EmptyState title="No articles yet" action={<a className="btn secondary" href="#services">Explore our services</a>}>
        Nothing here.
      </EmptyState>,
    );
    expect(html).toBe('<div class="empty-state"><div class="empty-box" role="status"><h2>No articles yet</h2><p class="muted">Nothing here.</p><a class="btn secondary" href="#services">Explore our services</a></div></div>');
  });

  it("show initials, or '?' for a placeholder name, when there is no photo", () => {
    expect(renderToStaticMarkup(<Avatar author={AUTHORS[0]!} />)).toContain(">?</span>");
    expect(renderToStaticMarkup(<Avatar author={{ ...AUTHORS[1]!, photo: "" }} />)).toContain(">TW</span>");
    expect(renderToStaticMarkup(<Avatar author={AUTHORS[1]!} size="large" />)).toContain('src="/authors/w.png" alt="Test Writer" width="64"');
  });

  it("share on LinkedIn by a plain link to LinkedIn's share page, with the address encoded", () => {
    const html = renderToStaticMarkup(<ShareOnLinkedIn path="/insights/a/" />);
    expect(html).toMatch(/href="https:\/\/www\.linkedin\.com\/sharing\/share-offsite\/\?url=https%3A%2F%2F[^"]+%2Finsights%2Fa%2F" target="_blank" rel="noreferrer"/);
    expect(html).toContain('Share on LinkedIn<span class="visually-hidden"> (opens in a new tab)</span>');
    expect(html).not.toContain("<script");
  });

  it("link every breadcrumb step but the current page", () => {
    const html = renderToStaticMarkup(<Crumbs trail={[{ href: "/insights/", label: "Ignova Insights" }, { label: "Category" }]} />);
    expect(html).toContain('<a class="link" href="/insights">Ignova Insights</a>');
    expect(html).toContain('<span aria-current="page">Category</span>');
  });

  it("keep structured data inside its script, whatever an article says", () => {
    const html = renderToStaticMarkup(<JsonLd data={{ headline: "</script><script>alert(1)</script>" }} />);
    expect(html).not.toContain("</script><script>");
    expect(html).toContain("\\u003c/script>");
  });
});
