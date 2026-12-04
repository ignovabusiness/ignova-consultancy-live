/** Where the two test sites are served (e2e/sites.mjs): 127.0.0.1, where scripts/serve.mjs listens, on E2E_PORT and the port after it (3300 and 3301 by default). */
export const PORT = Number(process.env.E2E_PORT ?? 3300);
export const REAL = `http://127.0.0.1:${PORT}`;
export const SAMPLE = `http://127.0.0.1:${PORT + 1}`;
