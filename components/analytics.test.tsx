import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Analytics } from "./analytics";

describe("Analytics", () => {
  it("is off with no token, or a token of the wrong shape", () => {
    expect(renderToStaticMarkup(<Analytics token="" />)).toBe("");
    expect(renderToStaticMarkup(<Analytics token={'abc"><script>'} />)).toBe("");
  });

  it("is one Cloudflare beacon script with the token", () => {
    const html = renderToStaticMarkup(<Analytics token="0123456789abcdef0123456789abcdef" />);
    expect(html).toBe('<script defer="" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon="{&quot;token&quot;:&quot;0123456789abcdef0123456789abcdef&quot;}"></script>');
  });
});
