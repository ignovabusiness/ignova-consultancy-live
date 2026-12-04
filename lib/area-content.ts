/**
 * The words of the four area pages, as the Founder approved them (round 5 mock-ups, DEC-390), aligned with the company
 * documents by DEC-403 (four areas, in 08's order). Section ids are the
 * offering ids in lib/services.ts; the test checks every offering has its section, in the same order.
 */
export type CardBlock = { title: string; points: string[] };
/**
 * more: a second paragraph under the lede. draft: the two blocks are a draft waiting for the Founder's confirmation
 * (DEC-403, the PM's ruling on F5), shown with a draft marker until confirmed. oldId: the section's id before DEC-403,
 * still answered, so a link to the old address and section (redirected, with its #section) lands on it.
 */
export type Section = { id: string; lede: string; more?: string; cards: [CardBlock, CardBlock]; chips?: { label: string; items: string[] }; draft?: boolean; oldId?: string };
/** oldId: as a section's (a removed section's id, still answered here). */
export type Band = { id: string; eyebrow: string; title: string; ledes: string[]; steps?: { title: string; text: string }[]; oldId?: string };
export type AreaContent = {
  slug: string;
  title: string;
  description: string;
  h1: string;
  lede: string;
  sections: Section[];
  bands?: Band[];
  close: { title: string; text: string };
};

const DEFAULT_CLOSE = { title: "Not sure where to start?", text: "A free, 30-minute consultation over Teams. We will tell you plainly whether we can help." };

export const AREA_CONTENT: AreaContent[] = [
  {
    slug: "itsm-consultancy",
    title: "ITSM Consultancy",
    description: "Practical ITSM consultancy: process design to ITIL best practice, assessments and health checks, and service desk implementation.",
    h1: "Practical IT service management advice, from how it runs today to how it should",
    lede: "Practical IT Service Management (ITSM) consultancy focused on improving processes, service delivery and operational efficiency: what to assess, what to change first, and how to make the change stick. We advise and guide; your team keeps ownership.",
    sections: [
      {
        id: "process-design",
        lede: "Review, design and improve ITSM processes to make them clearer, more consistent and easier to manage. This includes defining responsibilities, hand-offs, controls and workflows in line with the organisation's needs and scale.",
        chips: { label: "The processes", items: ["Incident", "Major incident", "Problem", "Change", "Request fulfilment", "Knowledge", "Service catalogue", "Service transition"] },
        cards: [
          { title: "What we look at", points: ["Who owns each process, who does each step, and where it hands over", "What is recorded, and whether anyone uses it", "Which parts of ITIL best practice apply to you, and what is overkill"] },
          { title: "How we help", points: ["Processes redesigned with the people who run them, not handed down", "Roles, hand-offs and records agreed before any tool is touched", "Guidance for your team as the new way of working beds in"] },
        ],
      },
      {
        id: "health-checks",
        lede: "Structured reviews of existing IT services, processes and ways of working. Identify strengths, gaps and inefficiencies, then provide clear findings and prioritised recommendations for improvement.",
        cards: [
          { title: "What we look at", points: ["How requests, incidents and changes actually flow, not how the document says they flow", "Where work waits for a reply nobody is chasing", "What an auditor or a new manager would be shown"] },
          { title: "How we help", points: ["A short, structured review: conversations, a look at the data, a walk through the tools", "A written picture in plain words, with the quick wins and the structural fixes separated", "A prioritised list your team can act on without us"] },
        ],
      },
      {
        id: "service-desk",
        lede: "Support the design and implementation of a service desk, including its operating model, processes, roles, workflows and reporting. Establish a structured approach to handling and managing IT support.",
        cards: [
          { title: "What we look at", points: ["The support model and its tiers; what first line resolves and what it passes on", "How new and changed services move into operations", "The three numbers that tell the board whether IT is working"] },
          { title: "How we help", points: ["A support model and service levels designed for your organisation", "Service transition guidance so new services land properly", "Performance reporting designed for the people who read it"] },
        ],
      },
    ],
    bands: [
      {
        id: "platforms",
        // The removed Platform optimisation section (DEC-403): its old links land on the platforms band.
        oldId: "platform-optimisation",
        eyebrow: "Platforms",
        title: "Platforms we have hands-on experience with",
        ledes: ["Jira Service Management, Zendesk and Freshservice. We work with whichever service management platform you already have, and advise independently when you are choosing one."],
      },
    ],
    close: DEFAULT_CLOSE,
  },
  {
    slug: "employee-lifecycle-management",
    title: "Employee Lifecycle Management",
    description: "Our specialism: joiners, movers, leavers and equipment returns, connected into one coordinated, accountable process, with nothing left behind.",
    h1: "One process from the first day of employment to the return of the last piece of equipment",
    lede: "Our specialism: we connect joiners, movers, leavers and equipment returns into one coordinated, accountable process. Employee lifecycle management creates a surprising amount of work for IT teams, and too often it runs on emails, spreadsheets and people chasing other people. We help you understand it, redesign it and recommend practical automation: clear responsibilities, consistent hand-offs and better control at every stage.",
    sections: [
      {
        id: "joiners",
        lede: "Design and improve processes for joiners to coordinate account creation, access, equipment and IT readiness. Establish clear responsibilities, hand-offs and timings so new starters have what they need from day one.",
        cards: [
          { title: "What good looks like", points: ["One request that starts everything, from the directory record", "Account, equipment and access with owners and timings", "A new starter who finds everything ready, and a record of what was given"] },
          { title: "How we help", points: ["The joiner process mapped from the people who run it today", "Roles, hand-offs and timings redesigned and agreed", "Guidance on automating the routine in your own platform"] },
        ],
      },
      {
        id: "movers",
        lede: "Improve processes for managing changes in role, team or responsibilities. Access, permissions and equipment are reviewed, updated or removed as appropriate, with clear ownership and records.",
        cards: [
          { title: "What good looks like", points: ["The move as one process: what moves, what is removed, who confirms", "Access that is taken away, not left behind", "Equipment reassigned on the record"] },
          { title: "How we help", points: ["The mover process designed with the people who approve and deliver it", "The exceptions named: who decides when a step cannot run", "Advice on the controls an auditor will ask about"] },
        ],
      },
      {
        id: "leavers",
        lede: "Design and improve processes for leavers covering access removal, account closure, equipment recovery and outstanding actions. Establish clear deadlines, responsibilities and escalation routes to support a controlled exit.",
        cards: [
          { title: "What good looks like", points: ["Access gone on the day, from the leave date in the directory", "Escalation that reaches the manager, then the manager's manager", "A record an auditor can read"] },
          { title: "How we help", points: ["The leaver process from the leave date to the last item back", "Owners, timings and escalation agreed before any tool is touched", "Guidance on automating reminders, escalation and the record"] },
        ],
      },
      {
        id: "equipment-returns",
        oldId: "returns",
        lede: "Establish effective processes for tracking, recovering and recording company equipment. Define ownership, return methods, reminders and escalation for items that remain outstanding.",
        cards: [
          { title: "What good looks like", points: ["Someone knows who holds what, today", "One way of asking, reminding and escalating, on a schedule", "What came back, what did not, and its value, on the record"] },
          { title: "How we help", points: ["The returns process designed around collections, handovers and in-person returns", "Advice on tracking, evidence and write-offs", "Guidance on automating the chasing in your own platform"] },
        ],
      },
      {
        id: "full-lifecycle",
        lede: "Review and improve the complete employee IT lifecycle, connecting joiner, mover and leaver activities with equipment management. Identify gaps between teams and establish consistent processes, controls and accountability.",
        cards: [
          { title: "What we look at", points: ["How joiners, movers, leavers and returns are handled today, from the people who handle them", "Where the time goes, and where the records stop", "The gaps between teams, where one stage hands over to the next"] },
          { title: "How we help", points: ["One accountable process for each stage, with owners, timings, escalation and records", "Consistent processes, controls and accountability across the whole lifecycle", "Guidance on running the routine in your own platform, and a handover your team keeps running without us"] },
        ],
      },
    ],
    bands: [
      {
        id: "why-us",
        eyebrow: "Why this is our specialism",
        title: "Fewer manual hand-offs. Fewer missed tasks. Better visibility. More control.",
        ledes: [
          "These are the processes we know best, and where the gains are easiest to show: a starter ready on day one, a leaver closed out on the day, and the equipment back. Every engagement starts with how it runs in your organisation today.",
        ],
        steps: [
          { title: "Understand", text: "How joiners, movers, leavers and returns are handled today, from the people who handle them: where the time goes, and where the records stop." },
          { title: "Redesign", text: "One accountable process for each, with owners, timings, escalation and records, designed to ITIL best practice and your size." },
          { title: "Automate and hand over", text: "Guidance on running the routine in your own platform, and a handover your team keeps running without us." },
        ],
      },
    ],
    close: {
      title: "Start with the process everyone complains about.",
      text: "Leavers and returns are often the best place to start, because that is where the gaps and the evidence are. A free, 30-minute consultation over Teams is the place to work it out.",
    },
  },
  {
    slug: "automation-and-productivity",
    title: "Automation and Productivity",
    description: "Less manual work: automation recommendations, simpler workflows and better use of the tools you already have, from the process, not the tool.",
    h1: "Automation that starts from the process, not the tool",
    lede: "Reduce manual work and make everyday processes easier to manage. We help you simplify how work gets done and make better use of the tools you already have: what to automate, in what order, and what should stay with people.",
    sections: [
      {
        id: "automation-recommendations",
        lede: "Identify processes and activities that could benefit from automation. Assess potential value, effort and suitability, then recommend practical improvements using existing tools and platforms.",
        cards: [
          {
            title: "What we look at",
            points: [
              "Which repetitive activities are worth automating, and which are not",
              "Where a process has to be agreed before it can be automated",
              "What your platform can already do that nobody has switched on",
              "What is configured, what is unused, and what works against you",
              "Forms, categories and workflows that have grown by accident",
              "Reporting nobody reads",
            ],
          },
          {
            title: "How we help",
            points: ["A prioritised automation plan, by value and by effort", "A platform health check with findings in order of value", "Guidance for your team as they configure it, with us alongside", "A check that the exceptions still reach a named person"],
          },
        ],
      },
      {
        id: "workflow-simplification",
        lede: "Review repetitive tasks and hand-offs to remove unnecessary steps, reduce duplicate data entry and make ownership clear.",
        cards: [
          { title: "What we look at", points: ["Where your team spends its week on admin that adds nothing", "Records kept twice, in two places, by hand", "Chasing: who chases whom, and what happens when nobody does"] },
          { title: "How we help", points: ["Admin mapped and measured, honestly, before anything changes", "The routine moved into your tools, with records kept as a by-product", "A plain account of what your team no longer has to do"] },
        ],
      },
      {
        id: "automation-design",
        lede: "Design and test practical automations for tasks such as routing requests, sending reminders and tracking approvals. Agree what should happen when an exception needs someone to step in.",
        cards: [
          { title: "What we look at", points: ["Approvals that are really just notifications", "Hand-offs between teams that rely on email", "Who is accountable when an approval stalls"] },
          { title: "How we help", points: ["Approval chains designed to be short, timed and recorded", "Workflow design your team can keep changing without us", "Advice on the limits: what should never be automatic"] },
        ],
      },
      {
        id: "productivity-tools",
        lede: "Review how teams use their existing tools for forms, shared tasks and routine reporting. Configure the tools or recommend alternatives where there is a clear gap.",
        draft: true,
        cards: [
          { title: "What we look at", points: ["How teams use the tools they already have for forms, shared tasks and routine reporting", "Where a tool is unused, or used against the grain of the process", "Where a clear gap remains"] },
          { title: "How we help", points: ["Configuration your team can make, with us alongside", "Recommended alternatives only where there is a clear gap", "Independent of any vendor: no product is sold here"] },
        ],
      },
      {
        id: "handover",
        lede: "Document how workflows and automations work, who owns them and how to update them. Agree simple measures, such as manual steps removed or time saved, so teams can see what is working.",
        draft: true,
        cards: [
          { title: "What we look at", points: ["Who owns each workflow and automation, and how it is updated", "What the team can see of what is working"] },
          { title: "How we help", points: ["Documentation of how each workflow and automation works, who owns it and how to update it", "Simple measures agreed, such as manual steps removed or time saved", "A handover your team keeps running without us"] },
        ],
      },
    ],
    close: DEFAULT_CLOSE,
  },
  {
    slug: "leadership-and-management",
    title: "Leadership and Management",
    description: "Management coaching, culture assessment and business case generation, to help leaders develop effective teams and make informed decisions.",
    h1: "Better leadership, stronger teams",
    lede: "Support for managers and leaders in developing effective teams, improving management practices and making informed business decisions: practical coaching, an honest look at the working culture, and business cases that stand up.",
    sections: [
      {
        id: "management-coaching",
        lede: "Provide practical coaching to managers and leaders to strengthen management capability, decision-making, communication and team effectiveness.",
        more: "Effective management helps people understand expectations, work together and deliver. We provide practical guidance and coaching to help managers develop their capability, address specific challenges and lead their teams more effectively.",
        draft: true,
        cards: [
          { title: "What we look at", points: ["How managers set expectations, communicate and make decisions today", "The specific challenges a manager or a team is facing", "Where confidence, direction or ways of working with people could be stronger"] },
          { title: "How we help", points: ["Practical coaching to strengthen management capability, decision-making, communication and team effectiveness", "Guidance on specific challenges, so managers can address them and lead their teams more effectively", "Practical approaches to team and organisational improvement that managers keep using"] },
        ],
      },
      {
        id: "culture-assessment",
        lede: "Assess organisational culture, behaviours and working practices to understand what helps or hinders performance. Identify opportunities to improve collaboration, accountability and engagement.",
        more: "The way people work together affects how well a business operates. We help businesses assess their working culture, identify areas for improvement and consider practical ways forward.",
        draft: true,
        cards: [
          { title: "What we look at", points: ["Organisational culture, behaviours and working practices: what helps performance and what hinders it", "How people work together, within and between teams", "Where collaboration, accountability and engagement could improve"] },
          { title: "How we help", points: ["An assessment of the working culture, with findings in plain words", "Areas for improvement identified, with practical ways forward for the business to consider", "Opportunities to improve collaboration, accountability and engagement, set out for the managers involved"] },
        ],
      },
      {
        id: "business-cases",
        lede: "Develop clear business cases for proposed initiatives, setting out the problem, options, costs, expected benefits and risks to support informed decisions and secure approval.",
        more: "Good decisions need a clear understanding of the problem, the options and the business implications. We help develop business cases that support informed decisions and investment.",
        cards: [
          { title: "What we look at", points: ["What the improvement is worth, in the organisation's own terms", "The options considered, and the one recommended", "What has to be true for the benefits to arrive"] },
          { title: "How we help", points: ["A business case the executive can approve, not a slide deck to decode", "Guidance through the approval, and honesty about the risks"] },
        ],
      },
    ],
    close: DEFAULT_CLOSE,
  },
];

export const areaContent = (slug: string) => AREA_CONTENT.find((a) => a.slug === slug);
