import { z } from "zod";
import { rankCandidates } from "../logic";
import { geminiJson, isDemoMode } from "../llm";
import type {
  AgentOptions,
  AgentResult,
  DedupeOutput,
  Report,
} from "../types";

const dedupeSchema = z.object({
  duplicateOf: z.string().max(20).default(""),
  reason: z.string().max(260).default(""),
  confidence: z.number().min(0).max(1),
});

const SYSTEM = [
  "You are the duplicate-detection agent for CivicPulse, a civic reporting desk.",
  "Decide whether the new report describes the same underlying issue as one candidate.",
  "Only link when the place and the problem match. A different problem in the same area is not a duplicate.",
  "A burst pipe reported by two neighbours is a duplicate. A dry tap and a blocked drain in the same street are not.",
  "If no candidate is a clear match, return an empty duplicateOf.",
].join(" ");

function deterministic(
  report: Report,
  candidates: Report[],
  now: Date,
): AgentResult<DedupeOutput> {
  const ranked = rankCandidates(report, candidates, now);
  const top = ranked[0];

  if (top && top.score >= 0.82) {
    return {
      output: {
        action: "link",
        duplicateOf: top.publicId,
        candidates: ranked,
        confidence: Math.min(0.95, 0.55 + top.score / 2),
      },
      reasoning: `The closest open case is ${top.publicId} at ${Math.round(top.score * 100)}% similarity; the place and problem match.`,
      confidence: Math.min(0.95, 0.55 + top.score / 2),
      model: "rules-v1",
      status: "ok",
    };
  }

  return {
    output: {
      action: "none",
      duplicateOf: null,
      candidates: ranked,
      confidence: top ? 0.6 : 0.9,
    },
    reasoning: top
      ? `The closest open case is ${top.publicId} at ${Math.round(top.score * 100)}% similarity, which is not close enough to link automatically.`
      : "No open case is close enough to link.",
    confidence: top ? 0.6 : 0.9,
    model: "rules-v1",
    status: "ok",
  };
}

export async function runDedupe(
  report: Report,
  candidates: Report[],
  now: Date,
  options: AgentOptions = {},
): Promise<AgentResult<DedupeOutput>> {
  const fallback = deterministic(report, candidates, now);
  if (
    fallback.output.candidates.length === 0 ||
    options.demo ||
    isDemoMode()
  ) {
    return fallback;
  }

  const llm = await geminiJson<unknown>({
    system: SYSTEM,
    deadline: options.deadline,
    prompt: [
      `New report ${report.publicId}: ${report.summary ?? report.text}`,
      `Area: ${report.neighborhood}. Category: ${report.category}.`,
      "Candidates:",
      ...fallback.output.candidates.map(
        (candidate) =>
          `- ${candidate.publicId} | ${candidate.neighborhood} | score ${candidate.score} | ${candidate.summary}`,
      ),
      "Return duplicateOf as a candidate publicId, or an empty string. Add a short reason and confidence.",
    ].join("\n"),
    schema: {
      type: "OBJECT",
      properties: {
        duplicateOf: { type: "STRING" },
        reason: { type: "STRING" },
        confidence: { type: "NUMBER" },
      },
      required: ["duplicateOf", "reason", "confidence"],
    },
  });

  if (!llm.ok) {
    return {
      ...fallback,
      reasoning: `${fallback.reasoning} The model was unavailable (${llm.code}), so the rules path handled it.`,
    };
  }

  const parsed = dedupeSchema.safeParse(llm.data);
  if (!parsed.success) {
    return {
      ...fallback,
      reasoning: `${fallback.reasoning} The model's JSON did not validate, so the rules path handled it.`,
    };
  }

  const requested = parsed.data.duplicateOf.trim();
  const matched = fallback.output.candidates.find(
    (candidate) => candidate.publicId === requested,
  );

  return {
    output: {
      action: matched ? "link" : "none",
      duplicateOf: matched ? matched.publicId : null,
      candidates: fallback.output.candidates,
      confidence: parsed.data.confidence,
    },
    reasoning:
      parsed.data.reason.trim() ||
      (matched
        ? `Linked to ${matched.publicId}; the place and problem match.`
        : "No candidate is the same underlying issue."),
    confidence: parsed.data.confidence,
    model: llm.model,
    status: llm.attempts > 1 ? "retry" : "ok",
  };
}
