import type { AgentName, Category, ReportStatus, Urgency } from "./types";

export const CATEGORY_LABELS: Record<Category, string> = {
  water: "Water",
  waste: "Waste & sanitation",
  electricity: "Electricity",
  roads: "Roads & lighting",
  health: "Public health",
  other: "Other",
};

export const URGENCY_LABELS: Record<Urgency, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  critical: "Critical",
};

export const STATUS_LABELS: Record<ReportStatus, string> = {
  received: "Received",
  processing: "Processing",
  awaiting_info: "Needs one detail",
  routed: "Routed",
  in_progress: "In progress",
  resolved: "Resolved",
  rejected: "Not accepted",
  failed: "Needs a retry",
};

export const AGENT_LABELS: Record<AgentName, string> = {
  intake: "Intake",
  dedupe: "Dedupe",
  verify: "Verify",
  route: "Route",
  followup: "Follow-up",
};

export const AGENT_BLURBS: Record<AgentName, string> = {
  intake: "Reads the report, classifies it, sets urgency and removes contact details.",
  dedupe: "Checks open cases for the same issue in the same place.",
  verify: "Separates a real civic problem from spam, tests and vague messages.",
  route: "Picks the desk that owns the problem and writes the work order.",
  followup: "Sets a response target and writes the resident a plain-language update.",
};
