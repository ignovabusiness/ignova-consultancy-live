/**
 * The services, in one list (DEC-390): it drives the Services menu (desktop and phone), the Services hub, the footer,
 * each area page's "On this page" links and section ids, and the sitemap. Each offering is a section of its area page,
 * so its address is the area page plus the section id; ids are fixed here, so links survive rewording.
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
      { id: "process-design", name: "Process design and improvement", summary: "Incident, problem, change, request, knowledge, catalogue, transition" },
      { id: "health-checks", name: "Assessment and health checks", summary: "How your IT services run today, and what to change first" },
      { id: "service-desk", name: "Service desk implementation", summary: "Operating model, processes, roles, workflows and reporting" },
    ],
  },
  {
    slug: "employee-lifecycle-management",
    name: "Employee Lifecycle Management",
    headline: "Joiners, movers, leavers and equipment returns",
    offerings: [
      { id: "joiners", name: "Joiners", summary: "Account creation, access, equipment and IT readiness from day one" },
      { id: "movers", name: "Movers", summary: "Changes in role, team or responsibilities, with clear records" },
      { id: "leavers", name: "Leavers", summary: "Access removal, equipment recovery and a controlled exit" },
      { id: "equipment-returns", name: "Equipment returns", summary: "Tracked, recovered and recorded, with escalation where needed" },
      { id: "full-lifecycle", name: "Full lifecycle", summary: "Joiner, mover and leaver activities connected with equipment" },
    ],
  },
  {
    slug: "automation-and-productivity",
    name: "Automation and Productivity",
    headline: "Automation that starts from the process, not the tool",
    offerings: [
      { id: "automation-recommendations", name: "Automation recommendations", summary: "What could benefit from automation, and what it is worth" },
      { id: "workflow-simplification", name: "Workflow simplification", summary: "Fewer steps, less duplicate data entry, clear ownership" },
      { id: "automation-design", name: "Automation design and rollout", summary: "Routing, reminders and approvals, designed and tested" },
      { id: "productivity-tools", name: "Productivity tool optimisation", summary: "Forms, shared tasks and reporting in the tools you have" },
      { id: "handover", name: "Handover and ongoing improvement", summary: "Documented, owned and measured, so teams see what works" },
    ],
  },
  {
    slug: "leadership-and-management",
    name: "Leadership and Management",
    headline: "Better leadership, stronger teams",
    offerings: [
      { id: "management-coaching", name: "Management coaching", summary: "Management capability, decision-making, communication and teams" },
      { id: "culture-assessment", name: "Culture assessment", summary: "What helps or hinders performance in how people work" },
      { id: "business-cases", name: "Business case generation", summary: "The problem, options, costs, benefits and risks, set out for approval" },
    ],
  },
];

/** The address of an area page. */
export const areaHref = (area: Area) => `/services/${area.slug}/`;
/** The address of an offering: its section on the area page. */
export const offeringHref = (area: Area, offering: Offering) => `${areaHref(area)}#${offering.id}`;
/** An area by its slug. */
export const areaBySlug = (slug: string) => AREAS.find((a) => a.slug === slug);
