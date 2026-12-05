import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import wording from "./home-wording.json";
import Home from "./page";

// Home's markup (DEC-400 part B): the order screen readers and search engines meet, whatever the layout shows.
const html = renderToStaticMarkup(<Home />);
const text = (s: string) =>
  s
    .replace(/<svg[\s\S]*?<\/svg>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
const all = (re: RegExp) => [...html.matchAll(re)].map((m) => text(m[1]));

describe("Home", () => {
  it("has one main heading, then a heading for each plate in order", () => {
    expect(all(/<h1[^>]*>([\s\S]*?)<\/h1>/g)).toEqual(["We help SMEs take control of their IT services."]);
    expect(all(/<h2[^>]*>([\s\S]*?)<\/h2>/g)).toEqual([
      "More control. Less administration.",
      "From new hire to final equipment return",
      "How we work with you",
      "How we help your team make a change",
      "Why choose Ignova?",
      "Which process takes more chasing than it should?",
    ]);
  });

  it("puts each opener's heading before its lede paragraphs", () => {
    for (const opener of html.match(/<div class="opener has-ledes">[\s\S]*?<\/div><\/div>/g) ?? []) {
      expect(opener.indexOf("<h2")).toBeGreaterThan(-1);
      expect(opener.indexOf("<h2")).toBeLessThan(opener.indexOf('class="lede"'));
    }
    expect(html.match(/opener has-ledes/g)).toHaveLength(2); // What we do and the specialism (the Founder's wording of 4 December)
  });

  it("types its labels in sentence case (the stylesheet shows them in capitals)", () => {
    const labels = all(/<(?:p|h3) class="label-caps[^"]*"[^>]*>([\s\S]*?)<\/(?:p|h3)>/g);
    expect(labels.length).toBe(11); // the descriptor, two plate labels, the four stages, Hourly consultancy, Design, Advise, Empower
    for (const label of labels) {
      const acronymOnly = /^[A-Z]{2,4}$/.test(label);
      expect(acronymOnly || label !== label.toUpperCase(), label).toBe(true);
    }
  });

  it("has the one handwritten quotation, its underline hidden from screen readers", () => {
    expect(html.match(/class="hand-quote"/g)).toHaveLength(1);
    expect(all(/<p class="hand-quote"[^>]*>([\s\S]*?)<\/p>/g)).toEqual(["“We believe that technology enables change, but people make it happen.”"]);
    expect(html).toMatch(/<svg class="hand-line"[^>]*aria-hidden="true"/);
  });

  it("keeps the hero picture a placeholder hidden from screen readers until the real picture (and its alt text) arrives", () => {
    expect(html).toMatch(/<div class="hero-ph" aria-hidden="true">/);
    expect(html).not.toMatch(/<img /);
  });

  it("hides nothing in its HTML: without the script, the page is its settled state", () => {
    expect(html).not.toMatch(/opacity|clip-path|class="[^"]*\bmotion\b/);
  });

  it("offers the consultation and the services from the hero, the specialism's page, and the consultation and contact at the close", () => {
    // Outside Next, next/link drops the trailing slash; the build keeps it (trailingSlash in next.config).
    const links = [...html.matchAll(/<a ([^>]*class="btn [^"]+"[^>]*)>/g)].map((m) => `${/class="btn ([^"]+)"/.exec(m[1])![1]} ${/href="([^"]+?)\/?"/.exec(m[1])![1]}`);
    expect(links).toEqual(["primary big /book", "secondary big on-dark /services", "secondary /services/employee-lifecycle-management", "primary big /book", "secondary big on-dark /contact"]);
  });

  it("numbers the four stages as an ordered list", () => {
    expect(all(/<li class="step-card"[^>]*>([\s\S]*?)<\/li>/g).map((s) => s.slice(0, 9))).toEqual(["1EngageCh", "2Discover", "3Delivery", "4Improvem"]);
  });

  // The Founder's wording of 4 December 2026 (app/home-wording.json, from the platform repository's c15ac62a).
  it("says every text of the Founder's wording, word for word, and none of the words 04 rules out", () => {
    const t = text(html).replace(/\s+/g, " ");
    const missing = wording.texts.filter((s) => !t.includes(s));
    expect(wording.texts.length).toBe(59);
    expect(missing).toEqual([]);
    for (const s of ["onboarding", "seamless", "users", "resources", "ensure", "solutions", "3rd party", "discovery call", "more than ten years"]) expect(t.toLowerCase()).not.toContain(s.toLowerCase());
    expect(all(/<a [^>]*class="btn primary[^"]*"[^>]*>([\s\S]*?)<\/a>/g)).toEqual(["Book a free 30-minute consultation", "Book a free 30-minute consultation"]);
  });

  it("names the four parts of the specialism, and Design, Advise and Empower, as h3s in sentence case", () => {
    const jml = html.slice(html.indexOf('id="jml"'), html.indexOf('id="work"'));
    expect([...jml.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((m) => m[1])).toEqual(["Joiners", "Movers", "Leavers", "Equipment returns"]);
    expect(jml).toContain('<div class="cols-4">');
    const how = html.slice(html.indexOf('id="do"'), html.indexOf('id="why"'));
    expect([...how.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((m) => m[1])).toEqual(["Design", "Advise", "Empower"]);
  });

  it("names the four service areas as their pages are named, linked to them, each with one paragraph (DEC-403 S7; no offerings since 4 December)", () => {
    const what = html.slice(html.indexOf('id="what"'), html.indexOf('id="jml"'));
    // Outside Next, next/link drops the trailing slash; the build keeps it (trailingSlash in next.config).
    expect([...what.matchAll(/<h3><a class="link" href="([^"]+?)\/?">([^<]+)<\/a><\/h3>/g)].map((m) => `${m[2]} ${m[1]}`)).toEqual([
      "ITSM Consultancy /services/itsm-consultancy",
      "Employee Lifecycle Management /services/employee-lifecycle-management",
      "Automation and Productivity /services/automation-and-productivity",
      "Leadership and Management /services/leadership-and-management",
    ]);
    expect(what).not.toMatch(/class="offerings"/);
    expect(what).not.toMatch(/small-label/);
  });

  it("shows no cost lines on Home (the Founder's wording; the Services hub and Book keep theirs)", () => {
    expect(html).not.toMatch(/class="step-cost"/);
  });
});
