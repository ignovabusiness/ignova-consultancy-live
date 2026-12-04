import { parse } from "yaml";

/** A Markdown file's front matter (the YAML between the opening "---" lines) and its body, as Decap writes them. */
export function splitFrontmatter(text: string): { data: Record<string, unknown>; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!match) return { data: {}, body: text };
  const data = parse(match[1]) ?? {};
  if (typeof data !== "object" || Array.isArray(data)) throw new Error("The front matter is not a set of fields.");
  return { data: data as Record<string, unknown>, body: match[2] };
}
