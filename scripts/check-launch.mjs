#!/usr/bin/env node
/**
 * Refuses a launch build that is not ready (DEC-392). The launch setting is NEXT_PUBLIC_INDEXABLE=true (search
 * engines let in); with it on, booking must be live, so NEXT_PUBLIC_BOOKING_URL must be the Microsoft Bookings page's
 * https address. Pre-launch builds (the setting off) pass, and their Book page says to email instead.
 * Run first by `npm run build`; exits 1, naming the setting, when a launch build is missing something.
 */
import { fileURLToPath } from "node:url";

/** The problems with a build's settings: empty when it may be built. */
export function launchProblems(env = process.env) {
  if (env.NEXT_PUBLIC_INDEXABLE !== "true") return [];
  const problems = [];
  const booking = (env.NEXT_PUBLIC_BOOKING_URL ?? "").trim();
  if (!booking) problems.push("NEXT_PUBLIC_BOOKING_URL is empty: a launch build needs the Microsoft Bookings page's address.");
  else if (!/^https:\/\/\S+$/.test(booking)) problems.push("NEXT_PUBLIC_BOOKING_URL must be an https address.");
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = launchProblems();
  if (problems.length) {
    console.error("This is a launch build (NEXT_PUBLIC_INDEXABLE=true), and it is not ready:\n  " + problems.join("\n  "));
    process.exit(1);
  }
}
