import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChipSet } from "./chip-set";
import { HeroPanel } from "./hero-panel";
import { KeyValueList } from "./key-value-list";
import { NumberedOpener } from "./numbered-opener";
import { PageContents, sectionNumber } from "./page-contents";
import { HERO_NOTE, PageOpen } from "./page-open";
import { ReadingBand } from "./reading-band";
import { ReadingGrid } from "./reading-grid";
import { StatementList } from "./statement-list";
import { WidePlaceholder } from "./wide-placeholder";

describe("the hero panel", () => {
  it("is an aside named by its h2", () => {
    const html = renderToStaticMarkup(
      <HeroPanel title="In short">
        <p>x</p>
      </HeroPanel>,
    );
    expect(html).toMatch(/^<aside class="hero-panel" aria-labelledby="hero-panel-title"/);
    expect(html).toContain('<h2 class="label-caps sq-label" id="hero-panel-title">In short</h2>');
    expect(html).toContain("<p>x</p>");
  });
});

describe("the key-value list", () => {
  it("is a definition list, a term and its value in each pair", () => {
    const html = renderToStaticMarkup(
      <KeyValueList
        items={[
          ["Areas", "ITSM"],
          ["How", "Advice"],
        ]}
      />,
    );
    expect(html).toBe('<dl class="kv"><div><dt>Areas</dt><dd>ITSM</dd></div><div><dt>How</dt><dd>Advice</dd></div></dl>');
  });
});

describe("the inner page opener (DEC-411)", () => {
  it("has the label, one h1, the lede, both buttons and Home's note", () => {
    const html = renderToStaticMarkup(<PageOpen label="Services" title="A title" lede="A lede." />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<p class="label-caps sq-label">Services</p>');
    expect(html).toContain('<p class="lede">A lede.</p>');
    expect(html).toMatch(/href="\/book\/?"/);
    expect(html).toContain(">Contact us</a>");
    // The text as people read it ("30-minute" sits in a nowrap span, BUG-300).
    expect(html.replace(/<span class="nowrap">([^<]*)<\/span>/g, "$1")).toContain(HERO_NOTE);
    expect(html).toContain('<span class="nowrap">30-minute</span>');
    expect(HERO_NOTE).toBe("A free, 30-minute conversation over Teams. No obligation or commitment needed. Supporting UK businesses.");
  });

  it("leaves the buttons out when the panel carries the page's action", () => {
    const html = renderToStaticMarkup(<PageOpen label="Book" title="t" lede="l" buttons={false} aside={<aside>panel</aside>} />);
    expect(html).not.toContain('class="actions"');
    expect(html).toContain("<aside>panel</aside>");
  });

  it("takes the page's own buttons in place of the pair, and a line after them before the note", () => {
    const html = renderToStaticMarkup(<PageOpen label="Contact" title="t" lede="l" actions={<span>Home</span>} extra={<p className="x">Line</p>} />);
    expect(html).toContain('<div class="actions"><span>Home</span></div><p class="x">Line</p><p class="note">');
    expect(html).not.toContain(">Contact us</a>");
    const bare = renderToStaticMarkup(<PageOpen label="404" title="t" lede="l" buttons={false} actions={<span>Home</span>} note={false} />);
    expect(bare).not.toContain('class="actions"');
    expect(bare).not.toContain('class="note"');
  });

  it("renders a label that is not a string as it is, and no lede paragraph without a lede", () => {
    const crumbs = <nav aria-label="Breadcrumb" className="crumbs">Crumbs</nav>;
    const html = renderToStaticMarkup(<PageOpen label={crumbs} title="Category" buttons={false} note={false} />);
    expect(html).toContain('<div class="copy"><nav aria-label="Breadcrumb" class="crumbs">Crumbs</nav><h1');
    expect(html).not.toContain('class="lede"');
    expect(renderToStaticMarkup(<PageOpen label="L" title="t" lede="" />)).not.toContain('class="lede"');
  });
});

describe("the statement list", () => {
  it("is a labelled h3 over a list, and keeps a bold lead-in", () => {
    const html = renderToStaticMarkup(<StatementList label="How we help" points={["One", <><b>Length:</b> 30 minutes</>]} />);
    expect(html).toContain('<h3 class="label-caps sq-label sq">How we help</h3>');
    expect(html).toContain("<ul><li>One</li><li><b>Length:</b> 30 minutes</li></ul>");
  });
});

describe("the chip set", () => {
  it("is a label and a plain list, with no buttons or links", () => {
    const html = renderToStaticMarkup(<ChipSet label="The processes" items={["Incident", "Problem"]} />);
    expect(html).toBe('<div class="chipset"><p>The processes</p><ul class="chips"><li class="chip">Incident</li><li class="chip">Problem</li></ul></div>');
  });
});

describe("the page contents", () => {
  it("is a navigation named On this page, numbered links to the sections, the numbers hidden from screen readers", () => {
    const html = renderToStaticMarkup(
      <PageContents
        sections={[
          { id: "a", name: "First" },
          { id: "b", name: "Second" },
        ]}
      />,
    );
    expect(html).toMatch(/^<nav aria-label="On this page"><ol class="toc">/);
    expect(html).toContain('<a href="#a"><span class="num" aria-hidden="true">01</span>First</a>');
    expect(html).toContain('<a href="#b"><span class="num" aria-hidden="true">02</span>Second</a>');
    expect(sectionNumber(9)).toBe("10");
  });
});

describe("the numbered opener", () => {
  it("shows the number to sight only, then the heading and the ledes", () => {
    const html = renderToStaticMarkup(<NumberedOpener number="03" heading="Leavers" ledes={<p className="lede">x</p>} />);
    expect(html).toContain('<p class="numeral" aria-hidden="true">03</p>');
    expect(html).toContain('<h2 data-wipe=""><span class="w">Leavers</span></h2>');
    expect(html).toContain('class="opener has-ledes"');
  });
});

describe("the wide placeholder", () => {
  it("is decoration, hidden from screen readers", () => {
    expect(renderToStaticMarkup(<WidePlaceholder />)).toMatch(/^<div class="ph-wide" aria-hidden="true">/);
  });
});

describe("the reading pages' parts", () => {
  it("the reading band: label, one h1, lede and meta", () => {
    const html = renderToStaticMarkup(<ReadingBand label="Legal" title="Privacy notice" lede="A lede." meta={<p>Last updated</p>} />);
    expect(html).toContain('<section class="read-head"><div class="wrap hero-grid"><div class="copy"><p class="label-caps sq-label">Legal</p>');
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<p class="lede">A lede.</p><div class="meta"><p>Last updated</p></div>');
  });

  it("the reading grid: the text alone, or with a side column after it, or first in the markup with sideFirst", () => {
    expect(renderToStaticMarkup(<ReadingGrid>text</ReadingGrid>)).toBe('<div class="read-grid"><div class="read-main">text</div></div>');
    expect(renderToStaticMarkup(<ReadingGrid side="card">text</ReadingGrid>)).toBe('<div class="read-grid has-side"><div class="read-main">text</div><div class="read-side">card</div></div>');
    expect(renderToStaticMarkup(<ReadingGrid side="contents" sideFirst>text</ReadingGrid>)).toBe(
      '<div class="read-grid has-side side-first"><div class="read-side">contents</div><div class="read-main">text</div></div>',
    );
  });

  it("the light panel, the facts list and contents without numbers", () => {
    const panel = renderToStaticMarkup(
      <HeroPanel title="On this page" light>
        <PageContents sections={[{ id: "a", name: "A" }]} numbered={false} />
      </HeroPanel>,
    );
    expect(panel).toContain('class="hero-panel light"');
    expect(panel).not.toContain('class="num"');
    expect(panel).toContain('href="#a"');
    expect(renderToStaticMarkup(<KeyValueList items={[["Company number", "17618398"]]} variant="facts" />)).toBe('<dl class="facts"><div><dt>Company number</dt><dd>17618398</dd></div></dl>');
  });
});
