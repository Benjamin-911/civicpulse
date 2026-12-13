export const CATEGORIES = [
  "water",
  "waste",
  "electricity",
  "roads",
  "health",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const URGENCIES = ["low", "normal", "high", "critical"] as const;
export type Urgency = (typeof URGENCIES)[number];

export const REPORT_STATUSES = [
  "received",
  "processing",
  "awaiting_info",
  "routed",
  "in_progress",
  "resolved",
  "rejected",
  "failed",
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const AGENT_NAMES = [
  "intake",
  "dedupe",
  "verify",
  "route",
  "followup",
] as const;
export type AgentName = (typeof AGENT_NAMES)[number];

export type StepStatus = "ok" | "retry" | "fallback" | "blocked" | "error";

export interface Agency {
  id: string;
  name: string;
  categories: Category[];
  channel: "email" | "phone" | "portal";
  contact: string;
  slaHours: number;
  description: string;
}

export interface Report {
  id: string;
  publicId: string;
  text: string;
  category: Category;
  neighborhood: string;
  locationText: string | null;
  urgency: Urgency;
  status: ReportStatus;
  summary: string | null;
  confidence: number | null;
  agencyId: string | null;
  duplicateOf: string | null;
  contact: string | null;
  dueAt: string | null;
  citizenMessage: string | null;
  createdAt: string;
  updatedAt: string;
  routedAt: string | null;
  resolvedAt: string | null;
}

export interface AgentStep {
  id: string;
  reportId: string;
  agent: AgentName;
  status: StepStatus;
  title: string;
  reasoning: string;
  input: unknown;
  output: unknown;
  confidence: number | null;
  durationMs: number;
  model: string;
  attempt: number;
  createdAt: string;
}

export interface ReportEvent {
  id: string;
  reportId: string;
  type: "created" | "status" | "note" | "citizen_update";
  message: string;
  createdAt: string;
}

export interface ReportWithTrace extends Report {
  steps: AgentStep[];
  events: ReportEvent[];
  agency: Agency | null;
  duplicate: Pick<
    Report,
    "publicId" | "summary" | "neighborhood" | "createdAt"
  > | null;
}

export interface IntakeOutput {
  summary: string;
  category: Category;
  neighborhood: string;
  locationText: string | null;
  urgency: Urgency;
  clarification: string | null;
  redactedText: string;
  confidence: number;
}

export interface DedupeCandidate {
  publicId: string;
  score: number;
  summary: string;
  neighborhood: string;
  createdAt: string;
}

export interface DedupeOutput {
  action: "none" | "link";
  duplicateOf: string | null;
  candidates: DedupeCandidate[];
  confidence: number;
}

export interface VerifyOutput {
  verdict: "accept" | "review" | "reject";
  reasons: string[];
  confidence: number;
  spamScore: number;
}

export interface RouteOutput {
  agencyId: string;
  agencyName: string;
  reason: string;
  dispatchMessage: string;
  confidence: number;
}

export interface FollowupOutput {
  slaHours: number;
  dueAt: string;
  citizenMessage: string;
  confidence: number;
}

export interface AgentResult<T> {
  output: T;
  reasoning: string;
  confidence: number;
  model: string;
  status?: StepStatus;
}

export interface AgentOptions {
  /** Absolute epoch ms after which the agent must stop calling the model. */
  deadline?: number;
  /** Force the deterministic path even when a Gemini key is configured. */
  demo?: boolean;
}

export interface ReportInput {
  text: string;
  neighborhood: string;
  category?: Category;
  contact?: string;
}
