import { describe, expect, it } from "vitest";
import { markdownToHtml, plainWords } from "./markdown";

describe("markdownToHtml", () => {
  it("renders headings (never h1), lists, quotes and tables", () => {
    const html = markdownToHtml("# Title\n\n## Who we are\n\n- one\n- two\n\n> A pull quote\n\n| a | b |\n|---|---|\n| 1 | 2 |\n");
    expect(html).toContain('<h2 id="title">Title</h2>');
    expect(html).toContain('<h2 id="who-we-are">Who we are</h2>');
    expect(html).toContain("<li>one</li>");
    expect(html).toContain("<blockquote>");
    expect(html).toContain('<table role="table">');
    expect(html).not.toContain("<h1");
  });

  it("labels each table cell with its column's heading, for the phone layout (BUG-291)", () => {
    const html = markdownToHtml('| **What** | Why "it" |\n|---|---|\n| *Visits* | [Security](/security/) |\n');
    expect(html).toContain('<th role="columnheader" scope="col"><strong>What</strong></th>');
    expect(html).toContain('<td role="cell" data-label="What"><em>Visits</em></td>');
    expect(html).toContain('<td role="cell" data-label="Why &quot;it&quot;"><a class="link" href="/security/">Security</a></td>');
  });

  it("shows raw HTML as text, never as markup", () => {
    const html = markdownToHtml('Hello <script>alert(1)</script> <img src=x onerror="alert(1)">');
    expect(html).not.toMatch(/<script|<img/);
    expect(html).toContain("&lt;script&gt;");
  });

  it("styles links, and drops unsafe addresses", () => {
    expect(markdownToHtml("[us](mailto:hello@ignova.co.uk)")).toContain('<a class="link" href="mailto:hello@ignova.co.uk">us</a>');
    expect(markdownToHtml("[ext](https://example.org)")).toContain('rel="noreferrer"');
    expect(markdownToHtml("[bad](javascript:alert(1))")).toContain('href="#"');
  });

  it("keeps only site or web images, lazily loaded", () => {
    expect(markdownToHtml("![A chart](/insights/a.png)")).toContain('<img src="/insights/a.png" alt="A chart" loading="lazy">');
    expect(markdownToHtml("![x](javascript:alert(1))")).not.toContain("<img");
  });
});

describe("plainWords", () => {
  it("counts the words people read, not the markup", () => {
    expect(plainWords("## A heading\n\nSome [linked text](https://x.y) and ![alt](/a.png) **bold**.")).toEqual(["A", "heading", "Some", "linked", "text", "and", "bold"]);
  });
});

describe("compound numbers in Markdown (BUG-300)", () => {
  it("keeps them on one line in articles and the legal pages, with the text unchanged", () => {
    const html = markdownToHtml("A free 30-minute call, then a [60-minute session](/book/).\n");
    expect(html).toContain('A free <span class="nowrap">30-minute</span> call');
    expect(html).toContain('href="/book/"><span class="nowrap">60-minute</span> session</a>');
    expect(html.replace(/<[^>]+>/g, "").trim()).toBe("A free 30-minute call, then a 60-minute session.");
  });
});
