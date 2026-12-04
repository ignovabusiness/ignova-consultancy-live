import { describe, expect, it } from "vitest";
import { AREA_CONTENT } from "./area-content";
import { AREAS } from "./services";

describe("the area pages' words", () => {
  it("have a page for every area, with a section for every offering in the menu's order", () => {
    expect(AREA_CONTENT.map((a) => a.slug)).toEqual(AREAS.map((a) => a.slug));
    for (const area of AREAS) {
      const content = AREA_CONTENT.find((a) => a.slug === area.slug)!;
      expect(content.sections.map((s) => s.id)).toEqual(area.offerings.map((o) => o.id));
    }
  });

  it("keep search descriptions within about 160 characters", () => {
    for (const a of AREA_CONTENT) expect(a.description.length, a.slug).toBeLessThanOrEqual(160);
  });

  it("follow the company documents (DEC-403): ITIL best practice, the 07 offerings, drafts only where the PM ruled", () => {
    const all = JSON.stringify(AREA_CONTENT);
    expect(all).not.toMatch(/good practice|Platform optimisation|[Ff]ractional/);
    const ids = (slug: string) => AREA_CONTENT.find((a) => a.slug === slug)!.sections.map((s) => s.id);
    expect(ids("itsm-consultancy")).toEqual(["process-design", "health-checks", "service-desk"]);
    expect(ids("employee-lifecycle-management").at(-1)).toBe("full-lifecycle");
    const lead = AREA_CONTENT.find((a) => a.slug === "leadership-and-management")!;
    expect(lead.title).toBe("Leadership and Management");
    expect(ids("automation-and-productivity")).toEqual(["automation-recommendations", "workflow-simplification", "automation-design", "productivity-tools", "handover"]);
    expect(AREA_CONTENT.find((a) => a.slug === "automation-and-productivity")!.sections.filter((s) => s.draft).map((s) => s.id)).toEqual(["productivity-tools", "handover"]);
    expect(lead.sections.filter((s) => s.draft).map((s) => s.id)).toEqual(["management-coaching", "culture-assessment"]);
    // No empty list anywhere (the UX Consultant's check 5).
    for (const a of AREA_CONTENT) for (const s of a.sections) for (const c of s.cards) expect(c.points.length, `${a.slug} ${s.id}`).toBeGreaterThan(0);
  });
});
