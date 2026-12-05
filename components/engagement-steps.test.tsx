import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EngagementSteps, HowWeWork, WORK_STEPS } from "./engagement-steps";

describe("EngagementSteps", () => {
  const html = renderToStaticMarkup(<EngagementSteps steps={[{ label: "First", text: "One.", cost: "Free" }, { label: "Second", text: "Two.", cost: "Included" }]} stagger={100} />);

  it("is an ordered list of numbered cards, the numbers hidden from screen readers", () => {
    expect(html).toMatch(/^<ol class="steps-even">/);
    expect(html.match(/<li class="step-card"/g)).toHaveLength(2);
    expect(html.match(/<span class="step-num" aria-hidden="true">\d<\/span>/g)).toEqual(['<span class="step-num" aria-hidden="true">1</span>', '<span class="step-num" aria-hidden="true">2</span>']);
    expect(html).toMatch(/<h3 class="label-caps sq-label small-label">First<\/h3><p class="muted">One.<\/p><p class="step-cost">Cost: Free<\/p>/);
  });

  it("shows no cost line for a set without costs (the area pages' steps)", () => {
    expect(renderToStaticMarkup(<EngagementSteps steps={[{ label: "First", text: "One." }]} />)).not.toContain("step-cost");
  });

  it("brings the cards in one after another", () => {
    expect([...html.matchAll(/--d:(\d+)ms/g)].map((m) => m[1])).toEqual(["100"]);
    expect(html.match(/data-reveal=""/g)).toHaveLength(2);
  });
});

describe("HowWeWork", () => {
  const html = renderToStaticMarkup(<HowWeWork id="how" label="How it works" />);
  it("is a chalk plate with the label, the heading, Home's four steps and the hourly note", () => {
    expect(html).toMatch(/^<section class="plate chalk" id="how">/);
    expect(html).toMatch(/<p class="label-caps sq-label sq">How it works<\/p><h2 data-wipe=""><span class="w">How we work with you<\/span><\/h2>/);
    expect([...html.matchAll(/small-label">([^<]+)</g)].map((m) => m[1])).toEqual(WORK_STEPS.map((s) => s.label));
    expect(html).toContain("If you need advice on a specific question or help with a small piece of work, consultancy is available by the hour."); // the Founder's wording, 4 December 2026
    expect(html.match(/class="step-cost"/g)).toHaveLength(4);
    expect(html).toContain("five working days");
    expect(html).not.toMatch(/discovery call|5 working days/);
  });
  it("has no label when none is given", () => {
    expect(renderToStaticMarkup(<HowWeWork />)).toMatch(/<div class="opener"><div class="t"><h2/);
  });
});
