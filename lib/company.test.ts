import { describe, expect, it } from "vitest";
import { COMPANY, legalLine, officeLine } from "./company";

describe("company details (DEC-396)", () => {
  it("are the Founder's, with the number Companies House issued", () => {
    expect(COMPANY.name).toBe("Ignova Limited");
    expect(COMPANY.number).toBe("17618398");
    expect(COMPANY.registeredIn).toBe("England and Wales");
    // DEC-403 (the PM's ruling on F7): 08's public facts.
    expect(COMPANY.tradingName).toBe("Ignova");
    expect(COMPANY.type).toBe("Private company limited by shares");
    expect(COMPANY.incorporated).toBe("3 December 2026");
    expect(officeLine()).toBe("82a James Carter Road, Mildenhall, Suffolk, IP28 7DE, United Kingdom");
  });

  it("make the footer's legal line in the Founder's words", () => {
    expect(legalLine(2026)).toBe(
      "© 2026 Ignova Limited. Registered in England and Wales, company number 17618398. Registered office: 82a James Carter Road, Mildenhall, Suffolk, IP28 7DE, United Kingdom.",
    );
  });
});
