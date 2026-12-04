import { describe, expect, it } from "vitest";
import {
  articleHref,
  articles,
  closeFor,
  featuredArticle,
  inCategory,
  inSentence,
  lastChanged,
  longDate,
  parseArticle,
  readingMinutes,
  relatedArticles,
  SUMMARY_MAX,
  TITLE_MAX,
} from "./insights";
import { article, folder, KNOWN } from "./insights.test-helpers";

describe("an Insights article file", () => {
  it("is read with its fields, its author and category, its HTML and its reading time", () => {
    const a = parseArticle(
      "a-test.md",
      article({ tags: ["leavers", " "], image: "/insights/a.png", image_alt: "A picture", featured: true, updated: "2026-11-05" }, "## Heading\n\n> A pull quote\n\n<script>x</script>\n"),
      KNOWN,
    );
    expect(a).toMatchObject({ slug: "a-test", title: "Test article", date: "2026-11-01", updated: "2026-11-05", image: "/insights/a.png", imageAlt: "A picture", featured: true, draft: false, tags: ["leavers"], minutes: 1 });
    expect(a.category.name).toBe("ITSM Consultancy");
    expect(a.author.slug).toBe("founder");
    expect(a.html).toContain("<blockquote>");
    expect(a.html).toContain("&lt;script&gt;");
    expect(a.html).not.toContain("<script>");
    expect(articleHref(a)).toBe("/insights/a-test/");
    expect(lastChanged(a)).toBe("2026-11-05");
  });

  it("reads a date YAML took as a date", () => {
    expect(parseArticle("d.md", "---\ntitle: T\nsummary: S\ndate: 2026-11-01\ncategory: itsm-consultancy\nauthor: founder\n---\nx", KNOWN).date).toBe("2026-11-01");
  });

  it.each([
    ["no title", article({ title: "" }), "has no title"],
    ["a long title", article({ title: "x".repeat(TITLE_MAX + 1) }), "title longer"],
    ["no summary", article({ summary: undefined }), "has no summary"],
    ["a long summary", article({ summary: "x".repeat(SUMMARY_MAX + 1) }), "summary longer"],
    ["no date", article({ date: undefined }), "publication date"],
    ["an impossible date", article({ date: "2026-02-30" }), "publication date"],
    ["a bad updated date", article({ updated: "soon" }), "updated date"],
    ["an unknown category", article({ category: "nothing" }), 'category that does not exist ("nothing")'],
    ["an unknown author", article({ author: "someone" }), 'author that does not exist ("someone")'],
    ["a picture with no description", article({ image: "/insights/a.png" }), "no description (image_alt)"],
    ["a picture from elsewhere", article({ image: "https://example.test/a.png", image_alt: "A" }), "outside /insights/"],
  ])("stops the build, naming the file, for %s", (_, source, message) => {
    expect(() => parseArticle("bad.md", source, KNOWN)).toThrow(`The article bad.md ${""}`);
    expect(() => parseArticle("bad.md", source, KNOWN)).toThrow(message);
  });

  it("must have a file name that works as an address", () => {
    expect(() => parseArticle("Bad Name.md", article({}), KNOWN)).toThrow("not a web address");
  });
});

describe("the published articles", () => {
  it("leave drafts out and come newest first, then by title", () => {
    const f = folder({
      "old.md": article({ title: "Old", date: "2026-10-01" }),
      "b.md": article({ title: "B", date: "2026-11-01" }),
      "a.md": article({ title: "A", date: "2026-11-01" }),
      "draft.md": article({ title: "Draft", date: "2026-12-01", draft: true }),
      "notes.txt": "not an article",
    });
    try {
      expect(articles(f.dir, KNOWN).map((a) => a.title)).toEqual(["A", "B", "Old"]);
    } finally {
      f.done();
    }
  });

  it("are none while the Founder has written none: the site ships no invented articles", () => {
    expect(articles()).toEqual([]);
    expect(articles("/no/such/folder", KNOWN)).toEqual([]);
  });

  it("lead with the newest featured one, and relate the same category first", () => {
    const f = folder({
      "j1.md": article({ title: "J1", date: "2026-11-04", category: "employee-lifecycle-management" }),
      "j2.md": article({ title: "J2", date: "2026-11-03", category: "employee-lifecycle-management", featured: true }),
      "i1.md": article({ title: "I1", date: "2026-11-05", featured: true }),
      "i2.md": article({ title: "I2", date: "2026-11-01" }),
      "j3.md": article({ title: "J3", date: "2026-11-02", category: "employee-lifecycle-management" }),
    });
    try {
      const list = articles(f.dir, KNOWN);
      expect(featuredArticle(list)?.title).toBe("I1");
      expect(relatedArticles(list.find((a) => a.title === "J1")!, list).map((a) => a.title)).toEqual(["J2", "J3", "I1"]);
      expect(inCategory(list, { slug: "itsm-consultancy" }).map((a) => a.title)).toEqual(["I1", "I2"]);
      expect(featuredArticle(list.filter((a) => !a.featured))).toBeUndefined();
    } finally {
      f.done();
    }
  });
});

describe("the small helpers", () => {
  it("count reading time at 200 words a minute, at least one minute", () => {
    expect(readingMinutes("")).toBe(1);
    expect(readingMinutes("word ".repeat(201))).toBe(2);
  });

  it("put a category's name in a sentence without breaking capitals", () => {
    expect(inSentence("Employee Lifecycle Management")).toBe("employee lifecycle management");
    expect(inSentence("Leadership and Management")).toBe("leadership and management");
    expect(inSentence("ITSM Consultancy")).toBe("ITSM consultancy");
    expect(inSentence("IT service desks")).toBe("IT service desks");
  });

  it("write dates as people read them", () => {
    expect(longDate("2026-12-02")).toBe("2 December 2026");
  });

  it("give the leaver category its own closing question, and every other the general one", () => {
    expect(closeFor({ slug: "employee-lifecycle-management" }).title).toBe("Is this your leaver process?");
    expect(closeFor({ slug: "itsm-consultancy" }).title).toBe("Rather talk it through?");
    expect(closeFor().title).toBe("Rather talk it through?");
  });
});
