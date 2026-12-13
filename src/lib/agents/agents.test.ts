import assert from "node:assert/strict";
import { getAgency } from "../agencies";
import { geminiJson } from "../llm";
import { rateLimit } from "../rate-limit";
import { makeReport, test } from "../testing";
import { runDedupe } from "./dedupe";
import { runFollowup } from "./followup";
import { runIntake } from "./intake";
import { runRoute } from "./route";
import { runVerify } from "./verify";
import type { DedupeOutput, IntakeOutput, RouteOutput, VerifyOutput } from "../types";

test("intake agent classifies and redacts in deterministic mode", async () => {
  const report = makeReport({
    text: "A burst pipe is flooding the junction near the Lumley market. Call +232 76 123 456.",
    neighborhood: "Lumley",
    category: "other",
    urgency: "normal",
  });

  const result = await runIntake(report, { demo: true });
  const output = result.output as IntakeOutput;

  assert.equal(result.status, "fallback");
  assert.equal(output.category, "water");
  assert.equal(output.neighborhood, "Lumley");
  assert.equal(output.urgency, "critical");
  assert.equal(output.redactedText.includes("+232"), false);
  assert.ok(output.summary.length > 10);
  assert.ok(result.reasoning.length > 10);
});

test("intake agent respects a resident's explicit category", async () => {
  const report = makeReport({
    text: "The drain in front of the mosque has been blocked for three days and dirty water is standing next to the school gate.",
    category: "waste",
    neighborhood: "Central",
  });

  const result = await runIntake(report, { demo: true });
  assert.equal((result.output as IntakeOutput).category, "waste");
});

test("dedupe agent links near-identical cases", async () => {
  const now = new Date("2026-12-13T10:00:00.000Z");
  const candidate = makeReport({
    publicId: "CP-OLD001",
    text: "A burst pipe is flooding the Lumley junction near the market.",
    category: "water",
    neighborhood: "Lumley",
    createdAt: new Date(now.getTime() - 3_600_000).toISOString(),
  });
  const report = makeReport({
    publicId: "CP-NEW001",
    text: "A burst pipe is flooding the Lumley junction near the market.",
    category: "water",
    neighborhood: "Lumley",
    createdAt: now.toISOString(),
  });

  const result = await runDedupe(report, [candidate], now, { demo: true });
  const output = result.output as DedupeOutput;

  assert.equal(output.action, "link");
  assert.equal(output.duplicateOf, "CP-OLD001");
  assert.ok(result.confidence > 0.8);
});

test("verify agent rejects an obvious spam message", async () => {
  const report = makeReport({
    text: "BUY NOW!!! FREE MONEY!!! Click here to claim your lottery winner prize!!!",
  });

  const result = await runVerify(report, { demo: true });
  const output = result.output as VerifyOutput;

  assert.equal(output.verdict, "reject");
  assert.ok(output.spamScore >= 0.7);
  assert.ok(output.reasons.length > 0);
});

test("verify agent accepts a specific report and asks for review when vague", async () => {
  const specific = makeReport({
    text: "Garbage has not been collected in Kissy for more than a week. The bins near the mosque are overflowing and the smell is very bad.",
  });
  const accepted = (await runVerify(specific, { demo: true })).output as VerifyOutput;
  assert.equal(accepted.verdict, "accept");

  const vague = makeReport({ text: "Water problem." });
  const reviewed = (await runVerify(vague, { demo: true })).output as VerifyOutput;
  assert.equal(reviewed.verdict, "review");
});

test("route agent picks the specialist desk and can force review", async () => {
  const report = makeReport({ category: "water", urgency: "high" });
  const routed = (await runRoute(report, false, { demo: true })).output as RouteOutput;
  assert.equal(routed.agencyId, "guma");
  assert.ok(routed.dispatchMessage.includes(report.publicId));
  assert.ok(routed.dispatchMessage.includes("Lumley"));

  const reviewed = (await runRoute(report, true, { demo: true })).output as RouteOutput;
  assert.equal(reviewed.agencyId, "fcc-general");
});

test("route agent falls back to the general desk for unknown categories", async () => {
  const report = makeReport({ category: "other" });
  const routed = (await runRoute(report, false, { demo: true })).output as RouteOutput;
  assert.equal(routed.agencyId, "fcc-general");
});

test("follow-up agent writes a message with the public ID and due time", async () => {
  const report = makeReport({ urgency: "high", agencyId: "guma" });
  const agency = getAgency("guma");
  assert.ok(agency);

  const result = await runFollowup(report, agency!, { demo: true });
  assert.equal(result.output.slaHours, 18);
  assert.ok(result.output.citizenMessage.includes(report.publicId));
  assert.ok(result.output.citizenMessage.includes("response target"));
  assert.ok(Number.isFinite(new Date(result.output.dueAt).getTime()));
});

test("the model call honours the pipeline deadline without a network call", async () => {
  const previous = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-key-for-budget-check";

  try {
    const result = await geminiJson({
      system: "test",
      prompt: "test",
      schema: { type: "OBJECT" },
      deadline: Date.now() - 5_000,
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, "budget");
  } finally {
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
});

test("the fixed-window limiter blocks the request after the limit", () => {
  const key = `test-${crypto.randomUUID()}`;
  const now = Date.now();

  assert.equal(rateLimit(key, 2, 60_000, now).ok, true);
  assert.equal(rateLimit(key, 2, 60_000, now + 10).ok, true);
  const blocked = rateLimit(key, 2, 60_000, now + 20);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfterSeconds > 0);
  assert.equal(rateLimit(key, 2, 60_000, now + 61_000).ok, true);
});
