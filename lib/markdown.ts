import { Marked, type Tokens } from "marked";
import { keepTogetherHtml } from "./keep-together";

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Markdown to HTML for the legal pages and Insights articles, at build time. Raw HTML in the text is shown as text,
 * never run: only Markdown makes markup. Links carry the site's link style; links to other sites open normally, with
 * no referrer. A level-1 heading becomes level 2, because the page's own title is the only h1.
 */
const marked = new Marked({
  gfm: true,
  renderer: {
    html({ text }: Tokens.HTML | Tokens.Tag) {
      return escape(text);
    },
    heading({ tokens, depth }: Tokens.Heading) {
      const level = Math.min(Math.max(depth, 2), 4);
      const text = this.parser.parseInline(tokens);
      const id = text.replace(/<[^>]+>/g, "").toLowerCase().replace(/&[a-z]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      return `<h${level} id="${id}">${text}</h${level}>\n`;
    },
    link({ href, title, tokens }: Tokens.Link) {
      const text = this.parser.parseInline(tokens);
      const safe = /^(https?:|mailto:|\/|#)/i.test(href) ? href : "#";
      const external = /^https?:/i.test(safe);
      return `<a class="link" href="${escape(safe)}"${title ? ` title="${escape(title)}"` : ""}${external ? ' rel="noreferrer"' : ""}>${text}</a>`;
    },
    // Each cell carries its column's heading, so a narrow screen can show the table as one card per row (BUG-291).
    // The roles keep it a table for screen readers when the stylesheet changes how it is laid out.
    table({ header, rows }: Tokens.Table) {
      // The heading as marked renders it is already escaped; only its tags come off.
      const labels = header.map((h) => this.parser.parseInline(h.tokens).replace(/<[^>]+>/g, ""));
      const head = header.map((h) => `<th role="columnheader" scope="col">${this.parser.parseInline(h.tokens)}</th>`).join("");
      const body = rows
        .map((row) => `<tr role="row">${row.map((c, i) => `<td role="cell" data-label="${labels[i] ?? ""}">${this.parser.parseInline(c.tokens)}</td>`).join("")}</tr>`)
        .join("\n");
      return `<table role="table"><thead role="rowgroup"><tr role="row">${head}</tr></thead><tbody role="rowgroup">\n${body}\n</tbody></table>\n`;
    },
    image({ href, title, text }: Tokens.Image) {
      const safe = /^(https?:|\/)/i.test(href) ? href : "";
      if (!safe) return "";
      return `<img src="${escape(safe)}" alt="${escape(text)}"${title ? ` title="${escape(title)}"` : ""} loading="lazy">`;
    },
  },
});

export function markdownToHtml(md: string): string {
  // BUG-300: compound numbers ("30-minute") never break at their hyphen, in articles and the legal pages too.
  return keepTogetherHtml(marked.parse(md, { async: false }) as string);
}

/** The plain words of a Markdown text, for reading time and the search index. */
export function plainWords(md: string): string[] {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`|~-]/g, " ")
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w));
}
