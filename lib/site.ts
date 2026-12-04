/**
 * The site's public settings (DEC-390). Everything here is public: no secret ever belongs in this folder's code.
 * The address and the booking link are read at build time, so each host sets them without a code change.
 */
import { COMPANY } from "./company";
export const SITE_NAME = "Ignova";
/** The site's own address, for canonical links, the sitemap and previews. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://ignova.co.uk").replace(/\/$/, "");
/**
 * The Founder's Microsoft Bookings page (DEC-388: a link, never an embed). Required for a launch build
 * (scripts/check-launch.mjs, DEC-392); a pre-launch build without it says to email instead. Only an https address is
 * used.
 */
export const BOOKING_URL = /^https:\/\/\S+$/.test(process.env.NEXT_PUBLIC_BOOKING_URL ?? "") ? process.env.NEXT_PUBLIC_BOOKING_URL! : "";
/** The public addresses (DEC-390 item 5). */
export const HELLO_EMAIL = "hello@ignova.co.uk";
export const PRIVACY_EMAIL = "privacy@ignova.co.uk";
/** Whether search engines may index the site: off until launch. */
export const INDEXABLE = process.env.NEXT_PUBLIC_INDEXABLE === "true";

/**
 * The site's own pages (not Insights), for the sitemap. Insights pages are listed by the Insights code itself.
 * Every address ends with "/", as the static export serves them.
 */
export const STATIC_PAGES: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/services/", priority: 0.9 },
  { path: "/services/itsm-consultancy/", priority: 0.8 },
  { path: "/services/employee-lifecycle-management/", priority: 0.9 },
  { path: "/services/automation-and-productivity/", priority: 0.8 },
  { path: "/services/leadership-and-management/", priority: 0.8 },
  { path: "/about/", priority: 0.7 },
  { path: "/book/", priority: 0.7 },
  { path: "/contact/", priority: 0.6 },
  { path: "/company/", priority: 0.3 },
  { path: "/privacy/", priority: 0.3 },
  { path: "/cookies/", priority: 0.3 },
  { path: "/terms/", priority: 0.3 },
  { path: "/accessibility/", priority: 0.3 },
  { path: "/security/", priority: 0.3 },
];

/** The Organization structured data on every page (schema.org): who Ignova is, with no invented facts. */
export const organizationJsonLd = () => ({
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  "@id": `${SITE_URL}/#organization`,
  name: "Ignova",
  legalName: COMPANY.name,
  // The Companies House number, as schema.org's general identifier (it has no property of its own for it).
  identifier: { "@type": "PropertyValue", propertyID: "Companies House company number", value: COMPANY.number },
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/brand/ignova-logo-web.png`,
  email: HELLO_EMAIL,
  description: "An IT Service Management consultancy: advice and guidance on processes, platforms, automation and leadership, with a specialism in joiners, movers, leavers and equipment returns.",
  areaServed: { "@type": "Country", name: "United Kingdom" },
  address: {
    "@type": "PostalAddress",
    streetAddress: COMPANY.office.street,
    addressLocality: COMPANY.office.locality,
    addressRegion: COMPANY.office.region,
    postalCode: COMPANY.office.postcode,
    addressCountry: "GB",
  },
});
