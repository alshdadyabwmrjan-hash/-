import { MeetingAgenda } from "../types";

export const sampleAgenda: MeetingAgenda = {
  meetingTitle: "Project Apollo - Q3 Product Kickoff & Alignment",
  meetingDescription: "Strategic planning alignment, architecture sign-off, and launch preparedness review for the upcoming Project Apollo rollout. The goal is to address high-level engineering blockers and secure cross-functional approval on the timeline.",
  suggestedFormat: "Strategic Deep Dive & Workshop",
  totalDurationMinutes: 60,
  stakeholders: [
    {
      name: "Marcus Aurelius",
      role: "VP of Product Management",
      involvement: "Aims to align product deliverables with the marketing launch schedule and reviews commercial risk indicators."
    },
    {
      name: "Sonia Patel",
      role: "Lead Systems Architect",
      involvement: "Presents the microservices architecture, infrastructure deployment strategy, and addresses API rate-limiting issues."
    },
    {
      name: "Devon Miller",
      role: "Director of Brand Marketing",
      involvement: "Reviews the go-to-market strategies, PR messaging, and customer communication channel alignments."
    },
    {
      name: "Elena Rostova",
      role: "QA Automation Lead",
      involvement: "Validates the performance testing metrics, load limits, and outlines end-to-end user regression validation timelines."
    }
  ],
  topics: [
    {
      id: "intro-alignment",
      title: "Opening: Kickoff, Objectives & Scope Check",
      description: "Welcome stakeholders, establish clear objectives, and align on Project Apollo's Q3 core deliverables.",
      durationMinutes: 10,
      presenter: "Marcus Aurelius",
      breakdown: [
        "Welcome participants and recap current commercial goals",
        "Set strict meeting rules & expected decision approvals",
        "Outline core milestones for Q3 launches"
      ],
      requiredMaterials: [
        "Project Apollo charter documentation v1.4",
        "Milestone matrix dashboard link"
      ]
    },
    {
      id: "architecture-review",
      title: "Technical Architecture Breakdown & Blockers",
      description: "Deep dive into the database scaling model, rate-limiting handlers, and multi-region failover protocols.",
      durationMinutes: 15,
      presenter: "Sonia Patel",
      breakdown: [
        "Present high-level API orchestrator design (v2)",
        "Review key risk factors in multi-region data replication",
        "Approve the schema upgrade schedule for primary tables"
      ],
      requiredMaterials: [
        "System Architecture Diagram (Figma Board)",
        "PostgreSQL performance benchmark logs"
      ]
    },
    {
      id: "qa-testing",
      title: "QA Readiness & Chaos Engineering Summary",
      description: "Pre-launch load testing telemetry, automated visual testing runs, and fallback plan approvals.",
      durationMinutes: 10,
      presenter: "Elena Rostova",
      breakdown: [
        "Summary of the 10k concurrent simulated user load test",
        "Verify edge-case handling for payment processor timeouts",
        "Approve alpha tester list configuration"
      ],
      requiredMaterials: [
        "Load test dashboard telemetry report",
        "Lighthouse performance scores"
      ]
    },
    {
      id: "go-to-market",
      title: "Marketing Strategy & Launch Plan Coordination",
      description: "Timeline review of public announcements, user release notes, and press briefings coordination.",
      durationMinutes: 15,
      presenter: "Devon Miller",
      breakdown: [
        "Review the embargoed PR layout documents",
        "Confirm newsletter send cadence and target cohorts",
        "Agree on customer success support guide escalation pathways"
      ],
      requiredMaterials: [
        "PR Messaging spreadsheet",
        "GTM timeline whiteboard link"
      ]
    },
    {
      id: "q-and-a-next",
      title: "Closing Workshop: Vote, Open Action Items & Wrap-up",
      description: "Secure visual thumbs-up on timeline, document exact owners for next actions, and schedule follow-ups.",
      durationMinutes: 10,
      presenter: "Marcus Aurelius",
      breakdown: [
        "Conduct anonymous consensus poll across stakeholders",
        "List critical action steps with explicit timelines & owners",
        "Final remarks and adjourned"
      ],
      requiredMaterials: [
        "Collaborative action items roster sheet"
      ]
    }
  ]
};
