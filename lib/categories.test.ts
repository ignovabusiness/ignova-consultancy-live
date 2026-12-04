import { describe, expect, it } from "vitest";
import { categories, categoryHref } from "./categories";

describe("the Insights categories", () => {
  it("are the four service areas, by their formal names, in the services' order (DEC-403)", () => {
    expect(categories().map((c) => c.name)).toEqual(["ITSM Consultancy", "Employee Lifecycle Management", "Automation and Productivity", "Leadership and Management"]);
  });

  it("each have a page address", () => {
    expect(categoryHref({ slug: "employee-lifecycle-management" })).toBe("/insights/category/employee-lifecycle-management/");
  });
});
