import { describe, expect, it } from "vitest";
import { KEEP_TOGETHER, keepTogetherHtml, splitKeep } from "./keep-together";

const matches = (s: string) => s.match(KEEP_TOGETHER) ?? [];

describe("compound numbers kept on one line (BUG-300)", () => {
  it("finds a number joined to a unit of time, in figures or in words", () => {
    expect(matches("A free, 30-minute call, then a 60-minute session")).toEqual(["30-minute", "60-minute"]);
    expect(matches("a five-day week, a half-hour slot, 12-months, Two-Week")).toEqual(["five-day", "half-hour", "12-months", "Two-Week"]);
  });

  it("leaves dates, ordinary hyphenated words and parts of longer words alone", () => {
    expect(matches("2026-12-04, pre-launch, follow-up, ad-hoc, e-mail, minute-by-minute, 30-minuteman, x30-minute")).toEqual([]);
  });

  it("cuts text into runs without changing a character", () => {
    const text = "Book a free 30-minute consultation, or a 60-minute one.";
    const parts = splitKeep(text);
    expect(parts).toEqual(["Book a free ", "30-minute", " consultation, or a ", "60-minute", " one."]);
    expect(parts.join("")).toBe(text);
    expect(splitKeep("No numbers here")).toEqual(["No numbers here"]);
  });

  it("wraps HTML text only, never a tag or an attribute, and the text reads the same", () => {
    const html = '<p title="a 30-minute call">A <a href="/30-minute/">30-minute</a> call, then 60-minute.</p>';
    const out = keepTogetherHtml(html);
    expect(out).toBe('<p title="a 30-minute call">A <a href="/30-minute/"><span class="nowrap">30-minute</span></a> call, then <span class="nowrap">60-minute</span>.</p>');
    expect(out.replace(/<[^>]+>/g, "")).toBe(html.replace(/<[^>]+>/g, ""));
  });
});
