/**
 * The services, in one list (DEC-390): it drives the Services menu (desktop and phone), the Services hub, the footer,
 * each area page's "On this page" links and section ids, and the sitemap. Each offering is a section of its area page,
 * so its address is the area page plus the section id; ids are fixed here, so links survive rewording. The menu's
 * one-line summaries are the Founder's wording of 4 December 2026 (SERVICES-MENU-FOUNDER-2026-12-04.md), word for word;
 * "Business case development" by the PM's ruling (03 Messaging); "Design and integrate automations for repetitive tasks."
 * by the Founder's change of 4 December. The menu has no arrows (the Founder).
 */
export type Offering = { id: string; name: string; summary: string };
/** headline: the area's one line on the Services hub. */
export type Area = { slug: string; name: string; headline: string; offerings: Offering[] };

export const AREAS: Area[] = [
  {
    slug: "itsm-consultancy",
    name: "ITSM Consultancy",
    headline: "Practical advice on processes, platform and service desk",
    offerings: [
      { id: "process-design", name: "Process design and improvement", summary: "Clarify how your team handles incidents, requests and changes." },
      { id: "health-checks", name: "Assessment and health checks", summary: "Find out what's working, where delays occur and what to improve first." },
      { id: "service-desk", name: "Service desk implementation", summary: "Set up a service desk with clear roles, workflows and reporting." },
    ],
  },
  {
    slug: "employee-lifecycle-management",
    name: "Employee Lifecycle Management",
    headline: "Joiners, movers, leavers and equipment returns",
    offerings: [
      { id: "joiners", name: "Joiners", summary: "Coordinate accounts, access and equipment for a new starter's first day." },
      { id: "movers", name: "Movers", summary: "Review which access and equipment someone needs when they change role." },
      { id: "leavers", name: "Leavers", summary: "Agree who removes access, closes accounts and follows up on outstanding tasks." },
      { id: "equipment-returns", name: "Equipment returns", summary: "Arrange returns, track outstanding equipment and confirm what's arrived." },
      { id: "full-lifecycle", name: "Full lifecycle", summary: "Connect HR, IT and line managers from new hire to final equipment return." },
    ],
  },
  {
    slug: "automation-and-productivity",
    name: "Automation and Productivity",
    headline: "Automation that starts from the process, not the tool",
    offerings: [
      { id: "automation-recommendations", name: "Automation recommendations", summary: "Identify repetitive tasks worth automating and decide where to start." },
      { id: "workflow-simplification", name: "Workflow simplification", summary: "Remove unnecessary steps and stop teams entering the same information twice." },
      { id: "automation-design", name: "Automation design and rollout", summary: "Design and integrate automations for repetitive tasks." },
      { id: "productivity-tools", name: "Productivity tool optimisation", summary: "Make better use of your existing tools for forms, shared tasks and reporting." },
      { id: "handover", name: "Handover and ongoing improvement", summary: "Give your team the guidance to maintain workflows and measure time saved." },
    ],
  },
  {
    slug: "leadership-and-management",
    name: "Leadership and Management",
    headline: "Better leadership, stronger teams",
    offerings: [
      { id: "management-coaching", name: "Management coaching", summary: "Work through team priorities, difficult conversations and decisions with a coach." },
      { id: "culture-assessment", name: "Culture assessment", summary: "Understand how people work together and what gets in their way." },
      { id: "business-cases", name: "Business case development", summary: "Set out the options, costs, benefits and risks before asking for approval." },
    ],
  },
];

/** The address of an area page. */
export const areaHref = (area: Area) => `/services/${area.slug}/`;
/** The address of an offering: its section on the area page. */
export const offeringHref = (area: Area, offering: Offering) => `${areaHref(area)}#${offering.id}`;
/** An area by its slug. */
export const areaBySlug = (slug: string) => AREAS.find((a) => a.slug === slug);
