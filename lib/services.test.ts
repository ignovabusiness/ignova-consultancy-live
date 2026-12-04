import { describe, expect, it } from "vitest";
import { AREAS, areaBySlug, areaHref, offeringHref } from "./services";

describe("the services list", () => {
  it("has the four areas in 08's order, by their formal names, with 16 offerings (DEC-403)", () => {
    expect(AREAS.map((a) => a.name)).toEqual(["ITSM Consultancy", "Employee Lifecycle Management", "Automation and Productivity", "Leadership and Management"]);
    expect(AREAS.map((a) => a.slug)).toEqual(["itsm-consultancy", "employee-lifecycle-management", "automation-and-productivity", "leadership-and-management"]);
    expect(AREAS.flatMap((a) => a.offerings)).toHaveLength(16);
  });

  it("gives every offering a unique section id that is safe in an address", () => {
    const ids = AREAS.flatMap((a) => a.offerings.map((o) => o.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z-]*$/);
  });

  it("links an offering to its section on the area page", () => {
    const area = areaBySlug("employee-lifecycle-management")!;
    expect(areaHref(area)).toBe("/services/employee-lifecycle-management/");
    expect(offeringHref(area, area.offerings[3])).toBe("/services/employee-lifecycle-management/#equipment-returns");
  });
});
