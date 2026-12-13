import type { Report } from "./types";

export interface TestCase {
  name: string;
  fn: () => void | Promise<void>;
}

export const tests: TestCase[] = [];

export function test(name: string, fn: TestCase["fn"]): void {
  tests.push({ name, fn });
}

export function makeReport(overrides: Partial<Report> = {}): Report {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    publicId: "CP-TEST01",
    text: "A burst pipe is flooding the road near the market.",
    category: "water",
    neighborhood: "Lumley",
    locationText: null,
    urgency: "high",
    status: "routed",
    summary: "A burst pipe is flooding the road near the market.",
    confidence: 0.8,
    agencyId: "guma",
    duplicateOf: null,
    contact: null,
    dueAt: null,
    citizenMessage: null,
    createdAt: now,
    updatedAt: now,
    routedAt: null,
    resolvedAt: null,
    ...overrides,
  };
}
