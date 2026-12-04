import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { launchProblems } from "./check-launch.mjs";

describe("a launch build (DEC-392)", () => {
  it("needs the Bookings link when search engines are let in", () => {
    expect(launchProblems({ NEXT_PUBLIC_INDEXABLE: "true" })).toHaveLength(1);
    expect(launchProblems({ NEXT_PUBLIC_INDEXABLE: "true", NEXT_PUBLIC_BOOKING_URL: "  " })).toHaveLength(1);
    expect(launchProblems({ NEXT_PUBLIC_INDEXABLE: "true", NEXT_PUBLIC_BOOKING_URL: "http://outlook.office.com/book/x" })[0]).toMatch(/https/);
    expect(launchProblems({ NEXT_PUBLIC_INDEXABLE: "true", NEXT_PUBLIC_BOOKING_URL: "https://outlook.office.com/book/Ignova@ignova.co.uk/" })).toEqual([]);
  });

  it("does not need it before launch", () => {
    expect(launchProblems({})).toEqual([]);
    expect(launchProblems({ NEXT_PUBLIC_INDEXABLE: "false" })).toEqual([]);
  });

  it("stops the build with a message naming the setting", () => {
    const script = new URL("./check-launch.mjs", import.meta.url).pathname;
    let message = "";
    try {
      execFileSync(process.execPath, [script], { env: { ...process.env, NEXT_PUBLIC_INDEXABLE: "true", NEXT_PUBLIC_BOOKING_URL: "" }, stdio: "pipe" });
    } catch (e) {
      message = String(e.stderr);
    }
    expect(message).toContain("NEXT_PUBLIC_BOOKING_URL is empty");
  });
});
