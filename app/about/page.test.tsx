import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import About from "./page";

// About (DEC-402 batch 2, design 4e3d1101), with the shipped profile (content/authors/founder.md: placeholders).
const html = renderToStaticMarkup(<About />);
const text = (s: string) => s.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();

describe("About", () => {
  it("has one main heading, the In short panel, then the three plates in order", () => {
    expect([...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => text(m[1]))).toEqual(["About Ignova"]);
    expect([...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => text(m[1]))).toEqual(["In short", "The founder", "The approach", "How Ignova is run"]);
    expect([...html.matchAll(/<section class="([^"]+)"(?: id="([^"]+)")?/g)].map((m) => `${m[1]}${m[2] ? `#${m[2]}` : ""}`)).toEqual([
      "page-hero dark dark-hero",
      "plate white#the-founder",
      "plate grey#the-approach",
      "plate chalk#how-ignova-is-run",
    ]);
  });

  it("keeps the In short pairs, and the page's buttons in the hero and at the end, not in the panel", () => {
    expect([...html.matchAll(/<dt>([^<]+)<\/dt><dd>([^<]+)<\/dd>/g)].map((m) => `${m[1]}: ${m[2]}`)).toEqual([
      "What: Independent IT Service Management (ITSM) consultancy",
      "Specialism: Joiners, movers, leavers and equipment returns",
      "Also: Leadership and management consultancy",
      "How: Advice and guidance",
      "Delivered: Remotely, throughout the United Kingdom, in UK working hours",
    ]);
    const panel = html.slice(html.indexOf('<aside class="hero-panel'), html.indexOf("</aside>"));
    expect(panel).not.toMatch(/class="btn/);
    const buttons = [...html.matchAll(/<a [^>]*class="btn ([^"]+)"[^>]*href="([^"]+?)\/?"|<a [^>]*href="([^"]+?)\/?"[^>]*class="btn ([^"]+)"/g)].map((m) => `${m[1] ?? m[4]} ${m[2] ?? m[3]}`);
    expect(buttons).toEqual(["primary big /book", "secondary big on-dark /contact", "primary big /book", "secondary big /contact"]);
  });

  it("has main's words, the Company details link in its sentence, and the profile's placeholders", () => {
    const t = text(html);
    expect(t).toContain("Ignova is run from the United Kingdom. Consultations and engagements are delivered remotely, in UK working hours. The company's legal details are on Company details.");
    expect(t).toContain("ITSM isn't about adding excessive controls or complex systems. It's about having the right processes, responsibilities and information in place");
    expect(t).toContain("[Founder's name] · Founder, Ignova");
    expect(html).toMatch(/<a class="link" href="\/company\/?">Company details<\/a>/);
  });

  // DEC-403 (design a88aea74): 03's standard About paragraph unchanged in three paragraphs; 02's experience, expertise
  // and foundations, the foundations above the qualifications.
  it("has the standard About paragraph as three ledes, and the founder's experience, expertise and foundations", () => {
    const hero = html.slice(0, html.indexOf("<aside"));
    expect([...hero.matchAll(/<p class="lede">([\s\S]*?)<\/p>/g)].map((m) => text(m[1]).slice(0, 40))).toEqual([
      "Ignova is an independent IT Service Mana",
      "Alongside ITSM, Ignova provides leadersh",
      "We work remotely with UK businesses duri",
    ]);
    const founder = html.slice(html.indexOf('id="the-founder"'), html.indexOf('id="the-approach"'));
    expect(text(founder)).toContain("Ignova's consultancy is underpinned by over 10 years' professional experience in IT Service Management");
    expect([...founder.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((m) => m[1])).toEqual(["Areas of expertise", "Qualifications"]);
    expect(founder.match(/Areas of expertise<\/h3><ul>(.*?)<\/ul>/)![1].match(/<li>/g)).toHaveLength(6);
    const foundations = founder.indexOf("The consultancy draws on advanced business management education");
    expect(foundations).toBeGreaterThan(founder.indexOf("Areas of expertise"));
    expect(foundations).toBeLessThan(founder.indexOf("Qualifications"));
    // The label as people read it ("30-minute" sits in a nowrap span, BUG-299).
    expect([...html.matchAll(/<a [^>]*class="btn primary[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].at(-1)![1].replace(/<[^>]+>/g, "")).toBe("Book a free 30-minute consultation");
  });
});
