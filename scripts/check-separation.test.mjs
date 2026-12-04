import { describe, expect, it } from "vitest";
import { crossings, leaves, specifiersIn } from "./check-separation.mjs";

describe("the folder stands alone (DEC-390)", () => {
  it("finds the specifiers of imports, requires, CSS and extends, with their kind", () => {
    const code = `import a from "../a";\nexport { b } from "./b";\nconst c = await import("../../src/c");\nrequire("x");\n@import "../../site/x.css";\nbackground: url("/brand/x.png");\n"extends": "../tsconfig.json"`;
    expect(specifiersIn(code)).toEqual([
      { spec: "../a", kind: "code" },
      { spec: "./b", kind: "code" },
      { spec: "../../src/c", kind: "code" },
      { spec: "x", kind: "code" },
      { spec: "../../site/x.css", kind: "code" },
      { spec: "/brand/x.png", kind: "css" },
      { spec: "../tsconfig.json", kind: "code" },
    ]);
  });

  it("refuses paths that leave the folder, the platform's aliases and absolute file paths", () => {
    expect(leaves("app/page.tsx", "../../src/lib/x")).toBe("a path outside the folder");
    expect(leaves("app/page.tsx", "../lib/x")).toBeNull();
    expect(leaves("next.config.ts", "../site/next.config")).toBe("a path outside the folder");
    expect(leaves("app/page.tsx", "@/lib/x")).toBe("the platform's path alias");
    expect(leaves("app/page.tsx", "@site/lib/x")).toBe("the platform's path alias");
    expect(leaves("app/page.tsx", "@admin/lib/x")).toBe("the platform's path alias");
    expect(leaves("app/page.tsx", "/home/ignova/ignova-platform/src/x")).toBe("an absolute file path");
    // Any "/" path in code is a file path, wherever it points (the Lead's review of part (a)).
    expect(leaves("app/page.tsx", "/srv/app/src/x")).toBe("an absolute file path");
    expect(leaves("tsconfig.json", "/workspace/tsconfig.base.json", "code")).toBe("an absolute file path");
    expect(leaves("app/page.tsx", "C:\\repo\\src\\x")).toBe("an absolute file path");
  });

  it("allows packages, its own alias, and page addresses in CSS", () => {
    expect(leaves("app/page.tsx", "next/link")).toBeNull();
    expect(leaves("app/page.tsx", "~/lib/x")).toBeNull();
    expect(leaves("app/site.css", "/brand/ignova-logo-web.png", "css")).toBeNull();
    expect(leaves("app/page.tsx", "@types/node")).toBeNull();
    expect(leaves("app/site.css", "//cdn.example/x.css", "css")).toBeNull();
  });

  it("finds no crossing in the folder today", () => {
    expect(crossings()).toEqual([]);
  });
});
