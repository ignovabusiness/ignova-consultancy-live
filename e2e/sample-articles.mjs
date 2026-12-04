import { tmpdir } from "node:os";
import path from "node:path";

/** Where the throwaway copy with the test articles is built, for a port. */
export const sampleCopy = (port) => path.join(tmpdir(), `ignova-consultancy-e2e-sample-${port}`);

/**
 * Test articles for the browser tests: written only into a throwaway copy of the site (e2e/sites.mjs), never into
 * content/. Every title says "[Test]", so a picture of a test page can never pass for a real one.
 */
const article = (fields, body) =>
  `---\n${Object.entries(fields)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join("\n")}\n---\n${body}\n`;

const BODY = "An opening paragraph for the test.\n\n## A heading\n\n> A pull quote for the test.\n\n- one\n- two\n\nSome <b>raw HTML</b>, shown as text.";

export const SAMPLE_ARTICLES = {
  "test-leavers.md": article(
    { title: "[Test] Why leaver processes fail quietly", summary: "A test summary about leavers and unreturned laptops.", date: "2026-11-04", category: "employee-lifecycle-management", author: "founder", featured: true, tags: ["offboarding"] },
    BODY,
  ),
  "test-returns.md": article({ title: "[Test] Equipment returns, nothing left behind", summary: "A test summary about equipment returns.", date: "2026-11-03", category: "employee-lifecycle-management", author: "founder" }, BODY),
  "test-catalogue.md": article({ title: "[Test] What a service catalogue is for", summary: "A test summary about the service catalogue.", date: "2026-11-02", category: "itsm-consultancy", author: "founder", tags: ["catalogue"] }, BODY),
  "test-approvals.md": article({ title: "[Test] Approvals that are really notifications", summary: "A test summary about workflow approvals.", date: "2026-11-01", category: "automation-and-productivity", author: "founder" }, BODY),
  "test-draft.md": article({ title: "[Test] A draft nobody sees", summary: "A test summary for a draft.", date: "2026-11-05", category: "itsm-consultancy", author: "founder", draft: true }, BODY),
};
