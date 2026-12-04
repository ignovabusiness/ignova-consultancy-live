import { defineConfig } from "vitest/config";

// The Consultancy Website's own tests (DEC-390): plain Node, files next to the code as *.test.ts.
export default defineConfig({
  resolve: { alias: { "~": import.meta.dirname } },
  test: { include: ["**/*.test.{ts,tsx,mjs}"], exclude: ["**/node_modules/**", "out/**", ".next/**"], environment: "node" },
});
