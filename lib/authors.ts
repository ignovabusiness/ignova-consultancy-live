import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { splitFrontmatter } from "./frontmatter";

/**
 * An author profile, from content/authors/<slug>.md, edited in the blog editor (DEC-390 item 3: the Founder adds the
 * real name, photograph and bio; the team ships placeholders). A value in square brackets is a placeholder.
 */
export type Author = { slug: string; name: string; role: string; experience: string; bio: string; photo: string; photoAlt: string; qualifications: string[] };

const DIR = path.join(process.cwd(), "content", "authors");
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function authors(dir = DIR): Author[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const { data } = splitFrontmatter(readFileSync(path.join(dir, f), "utf8"));
      const slug = f.replace(/\.md$/, "");
      const name = text(data.name);
      if (!name) throw new Error(`The author ${f} has no name.`);
      const photo = text(data.photo);
      if (photo && !text(data.photo_alt)) throw new Error(`The author ${f} has a photo with no description (photo_alt).`);
      return {
        slug,
        name,
        role: text(data.role),
        experience: text(data.experience),
        bio: text(data.bio),
        photo,
        photoAlt: text(data.photo_alt),
        qualifications: Array.isArray(data.qualifications) ? data.qualifications.map(text).filter(Boolean) : [],
      };
    });
}

export const authorBySlug = (slug: string, dir = DIR) => authors(dir).find((a) => a.slug === slug);
/** The Founder's profile, shown on About. */
export const founder = () => authorBySlug("founder")!;
/** Whether a value is still the team's placeholder. */
export const isPlaceholder = (v: string) => /^\[.*\]$/.test(v.trim());
/** The initials shown when there is no photo ("?" while the name is a placeholder). */
export const initials = (name: string) =>
  isPlaceholder(name)
    ? "?"
    : name
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w[0]!.toUpperCase())
        .slice(0, 2)
        .join("");
