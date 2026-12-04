import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { authors, founder, initials, isPlaceholder } from "./authors";

describe("author profiles", () => {
  it("ship the Founder's profile with placeholders only (DEC-390 item 3)", () => {
    const f = founder();
    expect(isPlaceholder(f.name)).toBe(true);
    expect(isPlaceholder(f.bio)).toBe(true);
    expect(f.photo).toBe("");
    expect(f.qualifications).toEqual(["MBA (Distinction)", "ITIL 4 Managing Professional", "CMI Level 5 Diploma in Management and Leadership"]);
  });

  it("refuse a photo with no description", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "authors-"));
    writeFileSync(path.join(dir, "a.md"), "---\nname: A Person\nphoto: /authors/a.jpg\n---\n");
    expect(() => authors(dir)).toThrow(/no description/);
  });

  it("give initials, or a question mark for a placeholder name", () => {
    expect(initials("Alex Morgan")).toBe("AM");
    expect(initials("[Founder's name]")).toBe("?");
  });
});
