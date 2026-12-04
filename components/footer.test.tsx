import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { legalDocs } from "~/lib/legal";
import { FOOTER_GROUPS, Footer } from "./footer";
import { Lockup } from "./lockup";

describe("the footer (DEC-400)", () => {
  const html = renderToStaticMarkup(<Footer />);

  it("is one navigation of three groups, each a heading followed by a list", () => {
    expect(html.match(/<nav /g)).toHaveLength(1);
    expect(html).toContain('aria-label="Company, privacy and legal"');
    expect([...html.matchAll(/<h2>([^<]+)<\/h2><ul>/g)].map((m) => m[1])).toEqual(["Company", "Privacy", "Legal"]);
  });

  it("links to every legal page, the company details and Contact", () => {
    const hrefs = FOOTER_GROUPS.flatMap((g) => g.links.map((l) => l.href));
    for (const d of legalDocs()) expect(hrefs).toContain(`/${d.slug}/`);
    expect(hrefs).toEqual(expect.arrayContaining(["/company/", "/contact/"]));
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("keeps the legal line from the company details and the cookie note", () => {
    expect(html).toMatch(/© \d{4} Ignova Limited\. Registered in England and Wales, company number 17618398\. Registered office: 82a James Carter Road, Mildenhall, Suffolk, IP28 7DE, United Kingdom\./);
    expect(html.toLowerCase()).not.toContain("pending");
    expect(html).toContain("This site sets no cookies for visitors");
  });

  it("uses the dark lockup", () => {
    expect(html).toContain('class="lockup on-dark"');
    expect(html).toContain("/brand/ignova-logo-light.png");
  });
});

describe("the lockup", () => {
  it("pairs the logo with the motto, light and dark", () => {
    const light = renderToStaticMarkup(<Lockup />);
    const dark = renderToStaticMarkup(<Lockup tone="dark" />);
    expect(light).toContain("/brand/ignova-logo-web.png");
    expect(light).not.toContain("on-dark");
    expect(dark).toContain("/brand/ignova-logo-light.png");
    for (const h of [light, dark]) expect(h.replace(/<[^>]+>/g, "")).toBe("ITSM. Reignited.");
  });
});
