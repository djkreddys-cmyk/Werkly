export const clientLeadQueues = [
  { id: "unassigned", label: "Unassigned Leads" },
  { id: "assigned", label: "Assigned Leads" },
  { id: "overdue-follow-ups", label: "Overdue Follow-Ups" },
  { id: "conversion-ready", label: "Conversion Ready" },
] as const;

export const clientLeadStageViews = [
  { id: "new-lead", label: "New Lead" },
  { id: "contacted", label: "Contacted" },
  { id: "proposal-shared", label: "Proposal Shared" },
  { id: "negotiation", label: "Negotiation" },
  { id: "non-functional", label: "Non Functional" },
  { id: "hold", label: "Hold" },
] as const;

export const clientLeadViews = [...clientLeadQueues, ...clientLeadStageViews] as const;
export type ClientLeadView = (typeof clientLeadViews)[number]["id"];
