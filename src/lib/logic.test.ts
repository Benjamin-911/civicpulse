import assert from "node:assert/strict";
import {
  calculateAnalytics,
  calculateDailyCounts,
  buildCitizenMessage,
  computeSla,
  inferCategory,
  inferNeighborhood,
  inferUrgency,
  normalizeText,
  rankCandidates,
  redactContact,
  similarity,
  tokenize,
} from "./logic";
import { makeReport, test } from "./testing";
import { parseReportInput } from "./validation";

test("text normalisation strips punctuation and stopwords", () => {
  assert.equal(normalizeText("  The   BURST pipe! "), "the burst pipe");
  assert.deepEqual(tokenize("The burst pipe is leaking"), ["burst", "pipe", "leak"]);
});

test("category inference recognises each specialist desk", () => {
  assert.equal(inferCategory("The tap is dry and the pipe is leaking"), "water");
  assert.equal(inferCategory("Garbage is overflowing near the bins"), "waste");
  assert.equal(inferCategory("The transformer is sparking"), "electricity");
  assert.equal(inferCategory("A deep pothole on the road"), "roads");
  assert.equal(inferCategory("Suspected cholera near the clinic"), "health");
  assert.equal(inferCategory("A message with no civic words at all"), "other");
});

test("a blocked drain is waste, not a water supply fault", () => {
  assert.equal(
    inferCategory(
      "The drain in front of the mosque has been blocked for three days and dirty water is standing next to the school gate.",
    ),
    "waste",
  );
});

test("urgency detects danger, service failure and minor issues", () => {
  assert.equal(inferUrgency("Children are playing near a live wire"), "critical");
  assert.equal(inferUrgency("A burst pipe is flooding the junction"), "critical");
  assert.equal(inferUrgency("A burst pipe is leaking into the road"), "high");
  assert.equal(inferUrgency("There is no water for five days"), "high");
  assert.equal(inferUrgency("A small cosmetic crack in the wall"), "low");
  assert.equal(inferUrgency("The bin is full"), "normal");
});

test("neighbourhood inference finds the longest known name", () => {
  assert.equal(inferNeighborhood("The pipe at Kroo Bay is leaking"), "Kroo Bay");
  assert.equal(inferNeighborhood("Somewhere new"), "Other");
});

test("contact details are removed from the text", () => {
  const redacted = redactContact(
    "Call me on +232 76 123 456 or email bernard@example.com about the pipe.",
  );
  assert.equal(redacted.includes("+232"), false);
  assert.equal(redacted.includes("bernard@example.com"), false);
  assert.equal(redacted.includes("[contact removed]"), true);
  assert.equal(redacted.includes("pipe"), true);
});

test("similarity is a stable Jaccard score", () => {
  assert.equal(similarity("burst pipe leaking", "burst pipe leaking"), 1);
  assert.equal(similarity("burst pipe", "garbage collection"), 0);
  const close = similarity(
    "burst pipe flooding the Lumley junction",
    "burst pipe flooding the Lumley junction again today",
  );
  assert.ok(close > 0.6 && close < 1, `expected a high score, got ${close}`);
});

test("duplicate ranking prefers the same issue in the same place", () => {
  const now = new Date("2026-12-13T10:00:00.000Z");
  const report = makeReport({
    text: "A burst pipe is flooding the Lumley junction near the market.",
    category: "water",
    neighborhood: "Lumley",
    createdAt: now.toISOString(),
  });

  const candidates = [
    makeReport({
      publicId: "CP-DUPE01",
      text: "A burst pipe is flooding the Lumley junction near the market.",
      category: "water",
      neighborhood: "Lumley",
      createdAt: new Date(now.getTime() - 3_600_000).toISOString(),
    }),
    makeReport({
      publicId: "CP-OTHER1",
      text: "Garbage is piling up behind the mosque.",
      category: "waste",
      neighborhood: "Kissy",
      createdAt: now.toISOString(),
    }),
  ];

  const ranked = rankCandidates(report, candidates, now);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].publicId, "CP-DUPE01");
  assert.ok(ranked[0].score >= 0.82, `expected a linkable score, got ${ranked[0].score}`);
});

test("ranked candidates exclude closed cases", () => {
  const now = new Date("2026-12-13T10:00:00.000Z");
  const report = makeReport({ createdAt: now.toISOString() });
  const ranked = rankCandidates(
    report,
    [
      makeReport({ publicId: "CP-CLOSED", status: "resolved", createdAt: now.toISOString() }),
    ],
    now,
  );
  assert.equal(ranked.length, 0);
});

test("SLA maths shortens for urgency and clamps the range", () => {
  assert.equal(computeSla(24, "critical"), 12);
  assert.equal(computeSla(24, "high"), 18);
  assert.equal(computeSla(24, "normal"), 24);
  assert.equal(computeSla(24, "low"), 36);
  assert.equal(computeSla(4, "critical"), 2);
  assert.equal(computeSla(100, "low"), 96);
});

test("analytics derives counts and a median route time", () => {
  const now = Date.now();
  const reports = [
    makeReport({
      publicId: "CP-A",
      status: "routed",
      createdAt: new Date(now - 10 * 60_000).toISOString(),
      routedAt: new Date(now - 4 * 60_000).toISOString(),
    }),
    makeReport({
      publicId: "CP-B",
      status: "resolved",
      createdAt: new Date(now - 20 * 60_000).toISOString(),
      routedAt: new Date(now - 10 * 60_000).toISOString(),
      resolvedAt: new Date(now).toISOString(),
    }),
    makeReport({
      publicId: "CP-C",
      status: "awaiting_info",
      duplicateOf: "CP-A",
      confidence: 0.4,
    }),
    makeReport({ publicId: "CP-D", status: "rejected", confidence: 0.9 }),
  ];

  const analytics = calculateAnalytics(reports);
  assert.equal(analytics.total, 4);
  assert.equal(analytics.open, 2);
  assert.equal(analytics.resolved, 1);
  assert.equal(analytics.awaitingInfo, 1);
  assert.equal(analytics.duplicates, 1);
  assert.equal(analytics.lowConfidence, 1);
  assert.equal(analytics.medianRouteMinutes, 10);
  assert.equal(
    analytics.byStatus.reduce((sum, bucket) => sum + bucket.count, 0),
    4,
  );
});

test("daily counts returns the requested window", () => {
  const now = new Date("2026-12-13T12:00:00.000Z");
  const reports = [
    makeReport({ createdAt: now.toISOString() }),
    makeReport({ createdAt: new Date(now.getTime() - 86_400_000).toISOString() }),
  ];
  const days = calculateDailyCounts(reports, 7, now);
  assert.equal(days.length, 7);
  assert.equal(days[6].count, 1);
  assert.equal(days[5].count, 1);
  assert.equal(days.reduce((sum, day) => sum + day.count, 0), 2);
});

test("the resident message names the case and the agency", () => {
  const message = buildCitizenMessage({
    publicId: "CP-ABC123",
    agencyName: "Guma Valley Water Company",
    dueAt: "2026-12-13T16:00:00.000Z",
    duplicateOf: null,
  });
  assert.ok(message.includes("CP-ABC123"));
  assert.ok(message.includes("Guma Valley Water Company"));
  assert.ok(message.includes("response target"));

  const linked = buildCitizenMessage({
    publicId: "CP-ABC123",
    agencyName: "Guma Valley Water Company",
    dueAt: "2026-12-13T16:00:00.000Z",
    duplicateOf: "CP-OLD001",
  });
  assert.ok(linked.includes("CP-OLD001"));

  const question = buildCitizenMessage({
    publicId: "CP-ABC123",
    agencyName: "Guma Valley Water Company",
    dueAt: "2026-12-13T16:00:00.000Z",
    duplicateOf: null,
    clarification: "Which street is closest?",
  });
  assert.ok(question.includes("Which street is closest?"));
});

test("report input validation rejects short text and bad contact", () => {
  const short = parseReportInput({ text: "too short", neighborhood: "Lumley" });
  assert.equal(short.ok, false);

  const badContact = parseReportInput({
    text: "A burst pipe is flooding the road near the market.",
    neighborhood: "Lumley",
    contact: "not-a-contact",
  });
  assert.equal(badContact.ok, false);

  const good = parseReportInput({
    text: "A burst pipe is flooding the road near the market.",
    neighborhood: "Lumley",
    contact: "+232 76 123 456",
  });
  assert.equal(good.ok, true);
});
