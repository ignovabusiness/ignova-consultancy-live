import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { editorSettings, fillConfig, siteOrigin } from "./copy-admin.mjs";

const template = readFileSync(path.join(import.meta.dirname, "..", "admin", "config.template.yml"), "utf8");
const config = parse(fillConfig(template, editorSettings({})));
const fields = (name) => config.collections.find((c) => c.name === name).fields;

describe("the editor's settings", () => {
  it("accept an https origin, or localhost for local checks, and nothing with a path", () => {
    expect(siteOrigin("https://ignova.co.uk")).toBe("https://ignova.co.uk");
    expect(siteOrigin("http://localhost:8788")).toBe("http://localhost:8788");
    for (const bad of ["https://ignova.co.uk/", "https://ignova.co.uk/admin", "http://ignova.co.uk", "ignova.co.uk", 'https://x.y"; evil: "'])
      expect(() => siteOrigin(bad), bad).toThrow();
  });

  it("refuse a repository, branch or folder that could break the file", () => {
    expect(() => editorSettings({ DECAP_REPO: "a/b\nname: x" })).toThrow();
    expect(() => editorSettings({ DECAP_BRANCH: "main\"" })).toThrow();
    expect(() => editorSettings({ DECAP_CONTENT_ROOT: "../" })).toThrow();
    expect(editorSettings({ DECAP_CONTENT_ROOT: "" }).ROOT).toBe("");
  });
});

// Decap cannot check its own config under the editor's policy (no eval), so this does.
describe("the editor's config", () => {
  it("is the GitHub backend in simple mode, signing in through the site's own helper", () => {
    expect(config.backend).toMatchObject({ name: "github", repo: "ignovabusiness/ignova", branch: "main", base_url: "https://ignova.co.uk", auth_endpoint: "api/decap/auth" });
    expect(config.publish_mode).toBeUndefined();
    for (const m of Object.values(config.backend.commit_messages)) expect(m).toMatch(/^Website editor: /);
  });

  it("edits only the folders the CI path guard allows", () => {
    const allowed = ["consultancy/content/insights", "consultancy/content/categories", "consultancy/content/authors"];
    expect(config.collections.map((c) => c.folder).sort()).toEqual([...allowed].sort());
    const media = [config.media_folder, ...config.collections.map((c) => c.media_folder).filter(Boolean)].map((m) => m.replace(/^\//, ""));
    for (const m of media) expect(["consultancy/public/insights", "consultancy/public/authors"]).toContain(m);
  });

  it("has the article fields Insights reads (Dev 2's lib/insights.ts), with drafts on by default", () => {
    expect(fields("insights").map((f) => f.name)).toEqual(["title", "summary", "date", "updated", "category", "author", "image", "image_alt", "featured", "draft", "tags", "body"]);
    const f = Object.fromEntries(fields("insights").map((x) => [x.name, x]));
    expect(f.category).toMatchObject({ widget: "relation", collection: "categories", value_field: "{{slug}}" });
    expect(f.author).toMatchObject({ widget: "relation", collection: "authors", value_field: "{{slug}}", default: "founder" });
    expect(f.date).toMatchObject({ format: "YYYY-MM-DD", time_format: false });
    expect(f.draft.default).toBe(true);
    expect(f.body.buttons).not.toContain("code-block");
  });

  it("has the author fields About reads (lib/authors.ts)", () => {
    expect(fields("authors").map((f) => f.name)).toEqual(["name", "role", "experience", "bio", "photo", "photo_alt", "qualifications"]);
  });
});
