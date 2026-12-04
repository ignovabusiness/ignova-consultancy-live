import { describe, expect, it } from "vitest";
import { CONTENTS_FROM, legalDocs, legalSections, longDate } from "./legal";
import { markdownToHtml } from "./markdown";

describe("the legal pages", () => {
  it("are the five pages the footer links to, each a draft for legal review", () => {
    const docs = legalDocs();
    expect(docs.map((d) => d.slug).sort()).toEqual(["accessibility", "cookies", "privacy", "security", "terms"]);
    for (const d of docs) {
      expect(d.draftForReview, d.slug).toBe(true);
      expect(d.updated, d.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("describe only what the site does: no cookies, cookie-free statistics, the two addresses", () => {
    const text = Object.fromEntries(legalDocs().map((d) => [d.slug, d.html]));
    expect(text.cookies).toContain("sets <strong>no cookies for visitors</strong>");
    expect(text.privacy).toContain("Cloudflare Web Analytics");
    expect(text.privacy).toContain("Microsoft Bookings");
    expect(text.privacy).toContain("mailto:privacy@ignova.co.uk");
    expect(text.privacy).toContain("hello@ignova.co.uk");
    // The booking asks for the trial sign-up's details plus the topic (DEC-392).
    for (const detail of ["its sector and its size", "your department and job title", "what you would like to discuss"]) expect(text.privacy).toContain(detail);
  });

  it("writes dates in full", () => {
    expect(longDate("2026-12-02")).toBe("2 December 2026");
  });

  it("lists a document's sections by the renderer's h2 ids, numbered as the headings are, without tags or entities", () => {
    const html = markdownToHtml("## 1. Who we are\n\nText.\n\n### A smaller heading\n\n## 2. What *we* collect & why\n\n## Ignova's rights\n");
    expect(legalSections(html)).toEqual([
      { id: "1-who-we-are", name: "1. Who we are" },
      { id: "2-what-we-collect-why", name: "2. What we collect & why" },
      // The renderer's own id for an apostrophe, unchanged (DEC-402: the ids stay as they are).
      { id: "ignova-39-s-rights", name: "Ignova's rights" },
    ]);
    expect(html).toContain('<h2 id="1-who-we-are">');
  });

  it("gives the pages with four or more sections a contents list: not the security policy (three) or the terms (none)", () => {
    const counts = Object.fromEntries(legalDocs().map((d) => [d.slug, legalSections(d.html).length]));
    expect(CONTENTS_FROM).toBe(4);
    for (const slug of ["privacy", "cookies", "accessibility"]) expect(counts[slug], slug).toBeGreaterThanOrEqual(CONTENTS_FROM);
    for (const slug of ["security", "terms"]) expect(counts[slug], slug).toBeLessThan(CONTENTS_FROM);
  });
});
