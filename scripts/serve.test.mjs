import { describe, expect, it } from "vitest";
import { fileFor, readVars } from "./serve.mjs";

describe("the local server", () => {
  it("never serves a path outside out/", () => {
    expect(fileFor("/../package.json")).toBeNull();
    expect(fileFor("/%2e%2e/package.json")).toBeNull();
  });

  it("reads .dev.vars lines, ignoring comments", () => {
    expect(readVars("# note\nSITE_ORIGIN=http://localhost:8788\nGITHUB_CLIENT_ID= Iv23x \n")).toEqual({ SITE_ORIGIN: "http://localhost:8788", GITHUB_CLIENT_ID: "Iv23x" });
  });
});

describe("the local server's address", () => {
  it("answers on 127.0.0.1 and on no other address of the machine", async () => {
    const { spawn } = await import("node:child_process");
    const { networkInterfaces } = await import("node:os");
    const net = await import("node:net");
    const port = 39000 + Math.floor(Math.random() * 1000);
    const child = spawn(process.execPath, [new URL("./serve.mjs", import.meta.url).pathname], { env: { ...process.env, PORT: String(port) }, stdio: "pipe" });
    await new Promise((ready) => child.stdout.once("data", ready));
    const reach = (host) =>
      new Promise((done) => {
        const s = net.connect({ host, port, timeout: 500 }, () => (s.destroy(), done(true)));
        s.on("error", () => done(false));
        s.on("timeout", () => (s.destroy(), done(false)));
      });
    try {
      expect(await reach("127.0.0.1")).toBe(true);
      // Every other IPv4 address of this machine (its public one and any bridges) refuses.
      const others = Object.values(networkInterfaces()).flat().filter((a) => a && !a.internal && a.family === "IPv4").map((a) => a.address);
      expect(others.length).toBeGreaterThan(0);
      const reached = await Promise.all(others.map(async (a) => [a, await reach(a)]));
      expect(reached.filter(([, ok]) => ok)).toEqual([]);
    } finally {
      child.kill();
    }
  }, 15000);
});
