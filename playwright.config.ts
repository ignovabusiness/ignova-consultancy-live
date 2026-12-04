import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { PORT, REAL, SAMPLE } from "./e2e/urls";

/**
 * The Consultancy Website's own browser tests (DEC-390): run inside this folder with `npm run test:e2e`, never by the
 * platform's suite. Two static sites (e2e/sites.mjs): the real build, and a throwaway copy with test articles. The
 * ports default to 3300 and 3301; set E2E_PORT to move both. Results go to the system's temporary folder.
 */
export default defineConfig({
  testDir: "e2e",
  outputDir: path.join(tmpdir(), "ignova-consultancy-e2e-results"),
  fullyParallel: true,
  workers: 2,
  retries: 0,
  reporter: "list",
  globalTeardown: "./e2e/teardown.ts",
  timeout: 30_000,
  use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, trace: "off" },
  webServer: [
    { command: `node e2e/sites.mjs real ${PORT}`, url: `${REAL}/`, timeout: 300_000, reuseExistingServer: false },
    { command: `node e2e/sites.mjs sample ${PORT + 1}`, url: `${SAMPLE}/`, timeout: 300_000, reuseExistingServer: false },
  ],
});
