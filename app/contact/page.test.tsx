import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Contact from "./page";

// Contact (DEC-402 batch 2, design 4e3d1101): the consultation first, then the email addresses; no form (DEC-207).
const html = renderToStaticMarkup(<Contact />);
const text = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();

describe("Contact", () => {
  it("offers the consultation only in the hero, then the company line and Home's note", () => {
    const copy = html.slice(html.indexOf('<div class="copy">'), html.indexOf('<aside class="hero-panel'));
    expect([...copy.matchAll(/class="btn [^"]+"/g)].map((m) => m[0])).toEqual(['class="btn primary big"']);
    expect(text(copy)).toContain("a call over Teams at a time you choose");
    expect(text(copy)).not.toContain("remote call");
    expect(copy.indexOf('class="actions"')).toBeLessThan(copy.indexOf("company-line"));
    expect(copy.indexOf("company-line")).toBeLessThan(copy.indexOf('class="note"'));
    expect(copy).toMatch(/<a class="link" href="\/company\/?">Company details<\/a>/);
  });

  it("has the Write to us panel: the email, What to include with its three points, and the privacy address", () => {
    const panel = html.slice(html.indexOf('<aside class="hero-panel light write"'), html.indexOf("</aside>"));
    expect(panel).toMatch(/<h2[^>]*>Write to us<\/h2>/);
    expect(panel).toContain('<p class="small">Email</p><p class="email-line"><a class="email" href="mailto:hello@ignova.co.uk">hello@ignova.co.uk</a>.</p>');
    expect(panel).toMatch(/<h3>What to include<\/h3><ul><li>Your organisation and roughly how many people it employs<\/li><li>Which service or process you are asking about<\/li><li>Whether you would like a call: we send a booking link<\/li><\/ul>/);
    expect(panel).toContain('<a class="link" href="mailto:privacy@ignova.co.uk">privacy@ignova.co.uk</a>');
  });

  it("is the hero only, with no form", () => {
    expect(html.match(/<section /g)).toHaveLength(1);
    expect(html).not.toMatch(/<form|<input/);
  });
});
