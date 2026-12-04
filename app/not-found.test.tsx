import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import NotFound from "./not-found";

describe("The 404 page", () => {
  const html = renderToStaticMarkup(<NotFound />);
  it("is the dark hero with the two ways on, no second column and no note", () => {
    expect(html).toMatch(/<section class="page-hero dark dark-hero">/);
    expect(html).toMatch(/<h1[^>]*><span class="w">This page does not exist<\/span><\/h1>/);
    const links = [...html.matchAll(/<a [^>]*>([^<]+)<\/a>/g)].map((m) => m[0]);
    expect(links).toHaveLength(2);
    expect(links[0]).toMatch(/class="btn primary big"/);
    expect(links[0]).toMatch(/>Go to the home page</);
    expect(links[1]).toMatch(/class="btn secondary big on-dark"/);
    expect(links[1]).toMatch(/href="\/services\/?"/);
    expect(html).not.toMatch(/<aside|class="note"/);
  });
});
