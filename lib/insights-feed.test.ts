import { describe, expect, it } from "vitest";
import { parseArticle } from "./insights";
import { feedXml, xml } from "./insights-feed";
import { article, KNOWN } from "./insights.test-helpers";

describe("the Insights feed (RSS)", () => {
  it("lists the newest articles with their links, summaries, categories and dates, escaped", () => {
    const list = [
      parseArticle("b.md", article({ title: 'Tools & "process"', summary: "<b>Bold</b> claims", date: "2026-11-02" }), KNOWN),
      parseArticle("a.md", article({ title: "Second", date: "2026-11-01" }), KNOWN),
    ];
    const out = feedXml(list, "https://example.test");
    expect(out).toContain("<title>Tools &amp; &quot;process&quot;</title>");
    expect(out).toContain("<description>&lt;b&gt;Bold&lt;/b&gt; claims</description>");
    expect(out).toContain("<link>https://example.test/insights/b/</link>");
    expect(out).toContain('<guid isPermaLink="true">https://example.test/insights/a/</guid>');
    expect(out).toContain("<pubDate>Mon, 02 Nov 2026 09:00:00 GMT</pubDate>");
    expect(out).toContain("<lastBuildDate>Mon, 02 Nov 2026 09:00:00 GMT</lastBuildDate>");
    expect(out.indexOf("/insights/b/")).toBeLessThan(out.indexOf("/insights/a/"));
    expect(feedXml(list, "https://example.test", 1)).not.toContain("/insights/a/");
  });

  it("is a valid empty channel while there are no articles", () => {
    const out = feedXml([], "https://example.test");
    expect(out).toContain('<atom:link href="https://example.test/insights/rss.xml" rel="self" type="application/rss+xml"/>');
    expect(out).not.toContain("<item>");
    expect(out).not.toContain("lastBuildDate");
  });

  it("removes characters XML does not allow", () => {
    expect(xml("a\u0001b'c")).toBe("ab&apos;c");
  });
});
