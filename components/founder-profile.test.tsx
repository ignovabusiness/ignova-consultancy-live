import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Author } from "~/lib/authors";
import { FounderProfile } from "./founder-profile";

const base: Author = { slug: "founder", name: "[Founder's name]", role: "Founder, Ignova", experience: "", bio: "[A short bio, written by the Founder]", photo: "", photoAlt: "", qualifications: ["MBA (Distinction)", "ITIL 4 Managing Professional"] };
const render = (a: Partial<Author>) => renderToStaticMarkup(<FounderProfile author={{ ...base, ...a }} />);

describe("FounderProfile", () => {
  it("shows the placeholders as they are, and no photograph box while there is no photograph", () => {
    for (const name of ["[Founder's name]", "Example Person"]) {
      const html = render({ name });
      expect(html).toMatch(/^<div class="profile"/);
      expect(html).not.toMatch(/profile-grid|<img |photograph|No photograph yet/);
    }
    const html = render({});
    expect(html).toContain("[Founder&#x27;s name] <span>· Founder, Ignova</span>");
    expect(html).toContain("[A short bio, written by the Founder]");
  });

  it("shows the photograph, with its description, in place of the placeholder", () => {
    const html = render({ name: "Example Person", photo: "/images/example.jpg", photoAlt: "Example Person at a desk" });
    expect(html).toMatch(/<img class="profile-photo" src="\/images\/example.jpg" alt="Example Person at a desk" width="480" height="600"\/>/);
    expect(html).toMatch(/^<link[^>]*\/><div class="profile-grid"><div data-reveal=""><img /);
  });

  it("lists the qualifications as a statement list, and leaves out what is empty", () => {
    const html = render({});
    expect(html).toMatch(/<h3 class="label-caps sq-label sq">Qualifications<\/h3><ul><li>MBA \(Distinction\)<\/li><li>ITIL 4 Managing Professional<\/li><\/ul>/);
    expect(html.match(/<p class="muted">/g)).toHaveLength(1); // the bio; no experience given
    expect(render({ qualifications: [] })).not.toContain("Qualifications");
  });

  it("puts the page's areas of expertise and foundations after the bio and above the qualifications (DEC-403)", () => {
    const html = renderToStaticMarkup(<FounderProfile author={base} expertise={["One area.", "Another."]} foundations="The foundations." />);
    expect(html).toMatch(/<h3 class="label-caps sq-label sq">Areas of expertise<\/h3><ul><li>One area.<\/li><li>Another.<\/li><\/ul><\/div><p class="muted">The foundations.<\/p><div class="stmt-list"[^>]*><h3[^>]*>Qualifications/);
    expect(render({})).not.toMatch(/Areas of expertise/);
  });
});
