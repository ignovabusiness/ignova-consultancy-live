import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Author } from "./authors";
import type { Category } from "./categories";

/**
 * Test articles, written to a throwaway folder for each test and deleted after it. They never go in content/: the
 * site shows only what the Founder writes (no invented articles anywhere a visitor can see them).
 */
export const CATEGORIES: Category[] = [
  { slug: "itsm-consultancy", name: "ITSM Consultancy", description: "" },
  { slug: "employee-lifecycle-management", name: "Employee Lifecycle Management", description: "" },
];
export const AUTHORS: Author[] = [
  { slug: "founder", name: "[Founder's name]", role: "Founder, Ignova", experience: "", bio: "[A short bio]", photo: "", photoAlt: "", qualifications: [] },
  { slug: "writer", name: "Test Writer", role: "Consultant", experience: "", bio: "", photo: "/authors/w.png", photoAlt: "Test Writer", qualifications: [] },
];
export const KNOWN = { categories: CATEGORIES, authors: AUTHORS };

export function article(fields: Record<string, unknown>, body = "Some words for the test.\n") {
  const yaml = Object.entries({ title: "Test article", summary: "A test summary.", date: "2026-11-01", category: "itsm-consultancy", author: "founder", ...fields })
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join("\n");
  return `---\n${yaml}\n---\n${body}`;
}

export function folder(files: Record<string, string>) {
  const dir = mkdtempSync(path.join(tmpdir(), "insights-"));
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(dir, name), text);
  return { dir, done: () => rmSync(dir, { recursive: true, force: true }) };
}
