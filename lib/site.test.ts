import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { legalDocs } from "./legal";
import { AREAS, areaHref } from "./services";
import { organizationJsonLd, STATIC_PAGES } from "./site";

describe("the static pages list", () => {
  it("names every page the app has outside Insights, and nothing else", () => {
    const app = path.join(process.cwd(), "app");
    const routes: string[] = ["/"];
    for (const name of readdirSync(app)) {
      if (statSync(path.join(app, name)).isDirectory() && !name.startsWith("[") && !["fonts", "insights"].includes(name)) routes.push(`/${name}/`);
    }
    const expected = [...routes, ...AREAS.map(areaHref), ...legalDocs().map((d) => `/${d.slug}/`)].sort();
    expect(STATIC_PAGES.map((p) => p.path).sort()).toEqual(expected);
  });

  it("describes the organisation without invented facts", () => {
    const org = organizationJsonLd();
    expect(org["@type"]).toBe("ProfessionalService");
    expect(org.email).toBe("hello@ignova.co.uk");
    expect(Object.keys(org)).not.toContain("telephone");
    // The registered office is the Founder's (DEC-396); no company number or VAT number until they exist.
    expect(org.legalName).toBe("Ignova Limited");
    expect(org.address).toMatchObject({ streetAddress: "82a James Carter Road", postalCode: "IP28 7DE", addressCountry: "GB" });
    expect(org.identifier).toEqual({ "@type": "PropertyValue", propertyID: "Companies House company number", value: "17618398" });
    expect(Object.keys(org)).not.toContain("vatID");
    expect(Object.keys(org)).not.toContain("taxID");
  });
});
