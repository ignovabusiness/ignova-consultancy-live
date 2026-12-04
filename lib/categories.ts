import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { splitFrontmatter } from "./frontmatter";

/** An Insights category, from content/categories/<slug>.md (edited in the blog editor). */
export type Category = { slug: string; name: string; description: string };

const DIR = path.join(process.cwd(), "content", "categories");
/** The order the categories are shown in: the services' order (08's, DEC-403), then any added later, by name. */
const ORDER = ["itsm-consultancy", "employee-lifecycle-management", "automation-and-productivity", "leadership-and-management"];

/** Every category, read at build time. */
export function categories(dir = DIR): Category[] {
  const list = readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const { data } = splitFrontmatter(readFileSync(path.join(dir, f), "utf8"));
      const slug = f.replace(/\.md$/, "");
      if (typeof data.name !== "string" || !data.name.trim()) throw new Error(`The category ${f} has no name.`);
      return { slug, name: data.name.trim(), description: typeof data.description === "string" ? data.description.trim() : "" };
    });
  const rank = (c: Category) => (ORDER.includes(c.slug) ? ORDER.indexOf(c.slug) : ORDER.length);
  return list.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/** The address of a category page. */
export const categoryHref = (c: Pick<Category, "slug">) => `/insights/category/${c.slug}/`;
