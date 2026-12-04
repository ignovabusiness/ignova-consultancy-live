import { describe, expect, it } from "vitest";
import { parseArticle } from "./insights";
import { article, KNOWN } from "./insights.test-helpers";
import { normalise, queryWords, search, searchEntry, type SearchEntry } from "./search";

const entry = (title: string, more: Partial<SearchEntry> = {}): SearchEntry => ({
  href: `/insights/${title}/`,
  title,
  summary: "",
  category: "ITSM consultancy",
  categoryHref: "/insights/category/itsm-consultancy/",
  date: "2026-11-01",
  dateText: "1 November 2026",
  minutes: 3,
  image: "",
  imageAlt: "",
  tags: [],
  ...more,
});
const INDEX = [
  entry("Why leaver processes fail quietly", { category: "Joiners, movers, leavers and returns", tags: ["offboarding"] }),
  entry("Approvals that are really notifications", { summary: "Workflow approvals, redesigned." }),
  entry("Café catalogue"),
];
const titles = (list: SearchEntry[]) => list.map((e) => e.title);

describe("the Insights search", () => {
  it("finds every word, at the start of a word, in titles, summaries, categories and tags", () => {
    expect(titles(search(INDEX, "leaver"))).toEqual(["Why leaver processes fail quietly"]);
    expect(titles(search(INDEX, "LEAVERS returns"))).toEqual(["Why leaver processes fail quietly"]);
    expect(titles(search(INDEX, "offboard"))).toEqual(["Why leaver processes fail quietly"]);
    expect(titles(search(INDEX, "workflow"))).toEqual(["Approvals that are really notifications"]);
    expect(titles(search(INDEX, "eaver"))).toEqual([]);
    expect(titles(search(INDEX, "leaver workflow"))).toEqual([]);
  });

  it("ignores case, accents and punctuation, and an empty query shows everything", () => {
    expect(titles(search(INDEX, "cafe"))).toEqual(["Café catalogue"]);
    expect(titles(search(INDEX, "  ''  "))).toEqual(titles(INDEX));
    expect(normalise("Movers' ACCESS!")).toBe("movers access");
  });

  it("uses at most 12 words of a query", () => {
    expect(queryWords(Array.from({ length: 20 }, (_, i) => `w${i}`).join(" "))).toHaveLength(12);
  });

  it("indexes an article with no picture when it has none of its own", () => {
    const a = parseArticle("a.md", article({ tags: ["x"] }), KNOWN);
    expect(searchEntry(a, "1 November 2026")).toEqual({
      href: "/insights/a/",
      title: "Test article",
      summary: "A test summary.",
      category: "ITSM Consultancy",
      categoryHref: "/insights/category/itsm-consultancy/",
      date: "2026-11-01",
      dateText: "1 November 2026",
      minutes: 1,
      image: "",
      imageAlt: "",
      tags: ["x"],
    });
    const b = parseArticle("b.md", article({ image: "/insights/b.png", image_alt: "B" }), KNOWN);
    expect(searchEntry(b, "")).toMatchObject({ image: "/insights/b.png", imageAlt: "B" });
  });
});
