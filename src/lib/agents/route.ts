import { z } from "zod";
import { AGENCIES, agenciesForCategory, getAgency } from "../agencies";
import { CATEGORY_LABELS, computeSla } from "../logic";
import { geminiJson, isDemoMode } from "../llm";
import type {
  AgentOptions,
  AgentResult,
  Report,
  RouteOutput,
} from "../types";

const routeSchema = z.object({
  agencyId: z.string().min(1).max(40),
  reason: z.string().min(1).max(280),
  dispatchMessage: z.string().min(1).max(700),
  confidence: z.number().min(0).max(1),
});

const SYSTEM = [
  "You are the routing agent for CivicPulse, a civic reporting desk in Freetown.",
  "Choose exactly one agency from the list. Prefer the specialist desk for the category.",
  "Use fcc-general only when nothing fits, the report needs human review, or confidence is low.",
  "A dispatch message is a short work order: public ID, place, problem, urgency and response target.",
  "Do not invent a phone number, a fix date, or a guarantee.",
].join(" ");

function deterministic(
  report: Report,
  forceGeneral: boolean,
): AgentResult<RouteOutput> {
  const agency = forceGeneral
    ? getAgency("fcc-general")!
    : agenciesForCategory(report.category).sort(
        (a, b) => a.slaHours - b.slaHours,
      )[0];

  const slaHours = computeSla(agency.slaHours, report.urgency);
  const dispatchMessage = [
    `[${report.publicId}] ${CATEGORY_LABELS[report.category]} report`,
    `Place: ${report.neighborhood}${report.locationText ? ` — ${report.locationText}` : ""}`,
    `Problem: ${report.summary ?? report.text}`,
    `Urgency: ${report.urgency}. Response target: ${slaHours}h.`,
  ].join("\n");

  return {
    output: {
      agencyId: agency.id,
      agencyName: agency.name,
      reason: forceGeneral
        ? "The verification gate asked for human review, so the general desk holds it first."
        : `${agency.name} is the specialist desk for ${CATEGORY_LABELS[report.category].toLowerCase()}.`,
      dispatchMessage,
      confidence: forceGeneral ? 0.55 : 0.72,
    },
    reasoning: forceGeneral
      ? "Routed to the general desk for human review."
      : `Matched the ${report.category} category to ${agency.name}.`,
    confidence: forceGeneral ? 0.55 : 0.72,
    model: "rules-v1",
    status: "ok",
  };
}

export async function runRoute(
  report: Report,
  forceGeneral: boolean,
  options: AgentOptions = {},
): Promise<AgentResult<RouteOutput>> {
  const fallback = deterministic(report, forceGeneral);
  if (options.demo || isDemoMode()) return fallback;

  const agencyList = AGENCIES.map(
    (agency) =>
      `- ${agency.id}: ${agency.name} | ${agency.categories.join(", ")} | ${agency.description} | base SLA ${agency.slaHours}h`,
  ).join("\n");

  const llm = await geminiJson<unknown>({
    system: SYSTEM,
    deadline: options.deadline,
    prompt: [
      `Report ${report.publicId}: ${report.summary ?? report.text}`,
      `Area: ${report.neighborhood}. Category: ${report.category}. Urgency: ${report.urgency}.`,
      forceGeneral
        ? "The verification gate requested human review. Prefer fcc-general."
        : "The verification gate accepted the report.",
      "Agencies:",
      agencyList,
      "Return the JSON object described by the schema.",
    ].join("\n"),
    schema: {
      type: "OBJECT",
      properties: {
        agencyId: { type: "STRING", enum: AGENCIES.map((agency) => agency.id) },
        reason: { type: "STRING" },
        dispatchMessage: { type: "STRING" },
        confidence: { type: "NUMBER" },
      },
      required: ["agencyId", "reason", "dispatchMessage", "confidence"],
    },
  });

  if (!llm.ok) {
    return {
      ...fallback,
      reasoning: `${fallback.reasoning} The model was unavailable (${llm.code}), so the rules path handled it.`,
    };
  }

  const parsed = routeSchema.safeParse(llm.data);
  if (!parsed.success) {
    return {
      ...fallback,
      reasoning: `${fallback.reasoning} The model's JSON did not validate, so the rules path handled it.`,
    };
  }

  const agency = getAgency(parsed.data.agencyId);
  const categoryFits =
    agency?.categories.includes(report.category) || agency?.id === "fcc-general";

  if (!agency || !categoryFits) {
    return {
      ...fallback,
      reasoning: `${fallback.reasoning} The model chose an agency that does not handle this category, so the rules path corrected it.`,
    };
  }

  return {
    output: {
      agencyId: agency.id,
      agencyName: agency.name,
      reason: parsed.data.reason.trim(),
      dispatchMessage: parsed.data.dispatchMessage.trim(),
      confidence: parsed.data.confidence,
    },
    reasoning: parsed.data.reason.trim(),
    confidence: parsed.data.confidence,
    model: llm.model,
    status: llm.attempts > 1 ? "retry" : "ok",
  };
}
