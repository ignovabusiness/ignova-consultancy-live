import { describe, expect, it } from "vitest";
import { splitFrontmatter } from "./frontmatter";

describe("splitFrontmatter", () => {
  it("reads the fields and the body", () => {
    const { data, body } = splitFrontmatter("---\ntitle: A title\ntags:\n  - one\ndraft: false\n---\nThe body.\n");
    expect(data).toEqual({ title: "A title", tags: ["one"], draft: false });
    expect(body).toBe("The body.\n");
  });

  it("treats a file with no front matter as all body", () => {
    expect(splitFrontmatter("Just text")).toEqual({ data: {}, body: "Just text" });
  });

  it("refuses front matter that is not a set of fields", () => {
    expect(() => splitFrontmatter("---\n- a\n---\n")).toThrow();
  });
});
