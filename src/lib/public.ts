import type {
  AgentStep,
  Report,
  ReportEvent,
  ReportWithTrace,
} from "./types";

/** Shapes that are safe to send to a browser: no internal ID, no contact PII. */
export type PublicReport = Omit<Report, "id" | "contact">;
export type PublicStep = Omit<AgentStep, "reportId">;
export type PublicEvent = Omit<ReportEvent, "reportId">;

export type PublicTrace = Omit<ReportWithTrace, "id" | "contact" | "steps" | "events"> & {
  steps: PublicStep[];
  events: PublicEvent[];
};

function omit<T extends object, K extends keyof T>(
  value: T,
  keys: readonly K[],
): Omit<T, K> {
  const copy: Partial<T> = { ...value };
  for (const key of keys) delete copy[key];
  return copy as Omit<T, K>;
}

export function toPublicReport(report: Report): PublicReport {
  return omit(report, ["id", "contact"]);
}

export function toPublicStep(step: AgentStep): PublicStep {
  return omit(step, ["reportId"]);
}

export function toPublicEvent(event: ReportEvent): PublicEvent {
  return omit(event, ["reportId"]);
}

export function toPublicTrace(trace: ReportWithTrace): PublicTrace {
  return {
    ...omit(trace, ["id", "contact", "steps", "events"]),
    steps: trace.steps.map(toPublicStep),
    events: trace.events.map(toPublicEvent),
  };
}
