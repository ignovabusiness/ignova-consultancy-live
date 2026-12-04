import type { Metadata } from "next";
import type { ReactNode } from "react";
import { seoMetadata } from "~/lib/seo";
import { KeyValueList } from "~/components/key-value-list";
import { PageMotion } from "~/components/motion";
import { Plate } from "~/components/plates";
import { ReadingBand } from "~/components/reading-band";
import { ReadingGrid } from "~/components/reading-grid";
import { COMPANY, officeLine } from "~/lib/company";
import { HELLO_EMAIL, PRIVACY_EMAIL } from "~/lib/site";

// The search engine title and description: lib/seo.ts (DEC-392 item 7).
export const metadata: Metadata = seoMetadata("/company/");

/**
 * The details a UK company must show on its website, from lib/company.ts (DEC-396). The two addresses are mailto
 * links, with the middle dot between them (design 3292f31c).
 */
const DETAILS: [string, ReactNode][] = [
  ["Company name", COMPANY.name],
  ["Trading name", COMPANY.tradingName],
  ["Company number", COMPANY.number],
  ["Company type", COMPANY.type],
  ["Incorporated", COMPANY.incorporated],
  ["Registered in", COMPANY.registeredIn],
  ["Registered office", officeLine()],
  [
    "Contact",
    <>
      <a className="link" href={`mailto:${HELLO_EMAIL}`}>
        {HELLO_EMAIL}
      </a>
      {" · "}
      <a className="link" href={`mailto:${PRIVACY_EMAIL}`}>
        {PRIVACY_EMAIL}
      </a>
    </>,
  ],
];

/** Company details (DEC-402 batch 2): the reading band, then the facts (eight since DEC-403, F7) as a card across the reading grid. */
export default function Company() {
  return (
    <main id="main">
      <PageMotion />
      <ReadingBand label="Company" title="Company details" lede="The legal details of the company behind Ignova." />
      <Plate theme="white" className="read" id="details">
        <div className="wrap">
          <ReadingGrid>
            <KeyValueList items={DETAILS} variant="facts" />
          </ReadingGrid>
        </div>
      </Plate>
    </main>
  );
}
