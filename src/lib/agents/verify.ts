import { z } from "zod";
import { geminiJson, isDemoMode } from "../llm";
import type {
  AgentOptions,
  AgentResult,
  Report,
  VerifyOutput,
} from "../types";

const verifySchema = z.object({
  verdict: z.enum(["accept", "review", "reject"]),
  reasons: z.array(z.string().max(180)).min(1).max(4),
  spamScore: z.number().min(0).max(1),
  confidence: z.number().min(0).max(1),
});

const SPAM_PHRASES = [
  "test test",
  "asdf",
  "buy now",
  "click here",
  "free money",
  "winner",
  "lottery",
  "crypto",
  "loan offer",
  "viagra",
  "work from home",
];

const SYSTEM = [
  "You are the verification agent for CivicPulse, a civic reporting desk.",
  "Decide whether a report is specific, plausible and safe to route.",
  "Accept a clear problem with a usable place. Use review when the report is plausible but vague.",
  "Reject only obvious spam, test messages, abuse, or a report with no civic problem at all.",
  "Never reject because a resident is angry or because the writing is imperfect.",
  "Return 1-3 short reasons and a spam score between 0 and 1.",
].join(" ");

function deterministic(report: Report): AgentResult<VerifyOutput> {
  const text = report.text.trim();
  const normalized = text.toLowerCase();
  const spamHits = SPAM_PHRASES.filter((phrase) =>
    normalized.includes(phrase),
  ).length;
  const letters = text.replace(/[^A-Za-z]/g, "");
  const capsRatio =
    letters.length > 20
      ? letters.replace(/[^A-Z]/g, "").length / letters.length
      : 0;
  const repeated = /(.)\1{6,}/.test(text);
  const short = text.length < 70;

  const reasons: string[] = [];
  if (spamHits > 0) reasons.push("Contains phrases common in test or spam messages.");
  if (capsRatio > 0.65) reasons.push("Mostly upper-case text, which is unusual for a report.");
  if (repeated) reasons.push("Contains a long repeated character run.");
  if (short) reasons.push("Short report; a landmark would make routing safer.");

  const spamScore = Math.min(
    1,
    spamHits * 0.35 + (capsRatio > 0.65 ? 0.3 : 0) + (repeated ? 0.2 : 0),
  );

  const verdict: VerifyOutput["verdict"] =
    spamScore >= 0.7 ? "reject" : spamScore >= 0.35 || short ? "review" : "accept";

  const confidence = verdict === "accept" ? 0.82 : 0.58;

  return {
    output: {
      verdict,
      reasons:
        reasons.length > 0
          ? reasons
          : ["A specific problem and a usable place are present."],
      confidence,
      spamScore: Number(spamScore.toFixed(2)),
    },
    reasoning:
      verdict === "reject"
        ? "Rejected by the rules gate because the spam score is high."
        : verdict === "review"
          ? "Plausible, but the rules gate wants a human to look before dispatch."
          : "The rules gate found a specific problem and a usable place.",
    confidence,
    model: "rules-v1",
    status: "ok",
  };
}

export async function runVerify(
  report: Report,
  options: AgentOptions = {},
): Promise<AgentResult<VerifyOutput>> {
  const fallback = deterministic(report);
  if (options.demo || isDemoMode()) return fallback;

  const llm = await geminiJson<unknown>({
    system: SYSTEM,
    deadline: options.deadline,
    prompt: [
      `Report ${report.publicId}: ${report.text}`,
      `Area: ${report.neighborhood}. Category: ${report.category}. Urgency: ${report.urgency}.`,
      `Rules pre-check: verdict ${fallback.output.verdict}, spam score ${fallback.output.spamScore}, reasons: ${fallback.output.reasons.join(" ")}`,
      "Return your own verdict, reasons, spam score and confidence.",
    ].join("\n"),
    schema: {
      type: "OBJECT",
      properties: {
        verdict: { type: "STRING", enum: ["accept", "review", "reject"] },
        reasons: { type: "ARRAY", items: { type: "STRING" } },
        spamScore: { type: "NUMBER" },
        confidence: { type: "NUMBER" },
      },
      required: ["verdict", "reasons", "spamScore", "confidence"],
    },
  });

  if (!llm.ok) {
    return {
      ...fallback,
      reasoning: `${fallback.reasoning} The model was unavailable (${llm.code}), so the rules path handled it.`,
    };
  }

  const parsed = verifySchema.safeParse(llm.data);
  if (!parsed.success) {
    return {
      ...fallback,
      reasoning: `${fallback.reasoning} The model's JSON did not validate, so the rules path handled it.`,
    };
  }

  return {
    output: {
      verdict: parsed.data.verdict,
      reasons: parsed.data.reasons.map((reason) => reason.trim()).filter(Boolean),
      spamScore: parsed.data.spamScore,
      confidence: parsed.data.confidence,
    },
    reasoning: `Verdict ${parsed.data.verdict}: ${parsed.data.reasons[0] ?? "checked against the intake fields"}.`,
    confidence: parsed.data.confidence,
    model: llm.model,
    status: llm.attempts > 1 ? "retry" : "ok",
  };
}
