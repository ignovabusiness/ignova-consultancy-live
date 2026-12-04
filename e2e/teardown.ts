import { rmSync } from "node:fs";
// @ts-expect-error -- a plain JavaScript module, shared with e2e/sites.mjs
import { sampleCopy } from "./sample-articles.mjs";
import { PORT } from "./urls";

/** After the suite: the throwaway copy with the test articles is deleted, so no test article outlives the run. */
export default function teardown() {
  rmSync(sampleCopy(PORT + 1), { recursive: true, force: true });
}
