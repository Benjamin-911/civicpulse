import { getAgency } from "./agencies";
import {
  addEvent,
  addStep,
  createReport,
  getReportByPublicId,
  getReportWithTrace,
  listReports,
  updateReport,
} from "./db";
import { CATEGORY_LABELS } from "./logic";
import { runDedupe } from "./agents/dedupe";
import { runFollowup } from "./agents/followup";
import { runIntake } from "./agents/intake";
import { runRoute } from "./agents/route";
import { runVerify } from "./agents/verify";
import type {
  Agency,
  AgentName,
  AgentOptions,
  AgentResult,
  AgentStep,
  Report,
  ReportInput,
  ReportWithTrace,
} from "./types";

export type PipelineEvent =
  | { type: "created"; report: Report }
  | { type: "step"; step: AgentStep }
  | { type: "updated"; report: Report }
  | { type: "done"; report: ReportWithTrace };

export interface PipelineOptions {
  /** Suppress Gemini even when a key is configured. Used by the seed script. */
  demo?: boolean;
  /** Absolute epoch ms for the model time budget. */
  deadline?: number;
  /** Synthetic clock for seeded demos; defaults to the real clock. */
  clock?: () => Date;
  onEvent?: (event: PipelineEvent) => void;
}

const TITLES: Record<AgentName, string> = {
  intake: "Intake & classification",
  dedupe: "Duplicate scan",
  verify: "Verification gate",
  route: "Agency routing",
  followup: "Resident follow-up",
};

function emit(options: PipelineOptions, event: PipelineEvent): void {
  try {
    options.onEvent?.(event);
  } catch {
    // A broken listener must never stop the pipeline.
  }
}

function attemptOf(result: AgentResult<unknown>): number {
  return result.status === "retry" ? 2 : 1;
}

async function recordStep(
  report: Report,
  agent: AgentName,
  result: AgentResult<unknown>,
  startedAt: number | null,
  input: unknown,
  options: PipelineOptions,
  statusOverride?: AgentStep["status"],
): Promise<AgentStep> {
  const step = await addStep({
    reportId: report.id,
    agent,
    status: statusOverride ?? result.status ?? "ok",
    title: TITLES[agent],
    reasoning: result.reasoning,
    input,
    output: result.output,
    confidence: result.confidence,
    durationMs: startedAt === null ? 0 : Math.max(0, Date.now() - startedAt),
    model: result.model,
    attempt: attemptOf(result),
    createdAt: (options.clock ?? (() => new Date()))().toISOString(),
  });

  emit(options, { type: "step", step });
  return step;
}

async function blockedStep(
  report: Report,
  agent: AgentName,
  reasoning: string,
  input: unknown,
  options: PipelineOptions,
): Promise<AgentStep> {
  return recordStep(
    report,
    agent,
    {
      output: null,
      reasoning,
      confidence: 1,
      model: "skipped",
      status: "blocked",
    },
    null,
    input,
    options,
    "blocked",
  );
}

/**
 * The five-agent desk.
 *
 * The pipeline is deliberately linear and observable: each agent reads the
 * report, writes one step, and hands a typed value to the next. If the model
 * fails, the agent's deterministic path runs and the step says so. The case
 * still reaches an agency.
 */
export async function runPipeline(
  input: ReportInput,
  options: PipelineOptions = {},
): Promise<ReportWithTrace> {
  const clock = options.clock ?? (() => new Date());
  const agentOptions: AgentOptions = {
    demo: options.demo,
    deadline: options.deadline,
  };

  let report = await createReport({
    text: input.text,
    category: input.category ?? "other",
    neighborhood: input.neighborhood,
    contact: input.contact ?? null,
    now: clock(),
  });

  await addEvent(
    report.id,
    "created",
    `Report received for ${report.neighborhood}.`,
    clock().toISOString(),
  );
  emit(options, { type: "created", report });

  report =
    (await updateReport(report.id, {
      status: "processing",
      updatedAt: clock().toISOString(),
    })) ?? report;
  emit(options, { type: "updated", report });

  /* ------------------------------------------------------------- 1. intake */
  const intakeStart = Date.now();
  const intake = await runIntake(report, agentOptions);
  const intakeOutput = intake.output;

  report =
    (await updateReport(report.id, {
      summary: intakeOutput.summary,
      category: intakeOutput.category,
      neighborhood: intakeOutput.neighborhood,
      locationText: intakeOutput.locationText,
      urgency: intakeOutput.urgency,
      confidence: intakeOutput.confidence,
      // Replace the raw text with the redacted copy once contact details have
      // been extracted. No phone number or email is stored twice.
      text: intakeOutput.redactedText,
      updatedAt: clock().toISOString(),
    })) ?? report;

  await recordStep(
    report,
    "intake",
    intake,
    intakeStart,
    {
      area_choice: input.neighborhood,
      category_choice: input.category ?? "none",
      characters: input.text.length,
    },
    options,
  );
  await addEvent(
    report.id,
    "note",
    `Classified as ${CATEGORY_LABELS[report.category]} in ${report.neighborhood} · ${report.urgency} urgency.`,
    clock().toISOString(),
  );
  emit(options, { type: "updated", report });

  /* ------------------------------------------------------------- 2. dedupe */
  const dedupeStart = Date.now();
  const candidates = (
    await listReports({ openOnly: true, limit: 60 })
  ).filter((candidate) => candidate.id !== report.id);
  const dedupe = await runDedupe(report, candidates, clock(), agentOptions);

  if (dedupe.output.duplicateOf) {
    report =
      (await updateReport(report.id, {
        duplicateOf: dedupe.output.duplicateOf,
        updatedAt: clock().toISOString(),
      })) ?? report;
    await addEvent(
      report.id,
      "note",
      `Linked to ${dedupe.output.duplicateOf} as the same issue.`,
      clock().toISOString(),
    );
  }

  await recordStep(
    report,
    "dedupe",
    dedupe,
    dedupeStart,
    { candidates_considered: dedupe.output.candidates.length },
    options,
  );
  emit(options, { type: "updated", report });

  /* ------------------------------------------------------------- 3. verify */
  const verifyStart = Date.now();
  const verify = await runVerify(report, agentOptions);
  const verdict = verify.output.verdict;
  const rejected = verdict === "reject";
  const needsReview = verdict === "review";
  const needsDetail = Boolean(intakeOutput.clarification);

  if (rejected) {
    report =
      (await updateReport(report.id, {
        status: "rejected",
        updatedAt: clock().toISOString(),
      })) ?? report;
    await addEvent(
      report.id,
      "status",
      `Not accepted: ${verify.output.reasons[0] ?? "it did not pass the verification gate."}`,
      clock().toISOString(),
    );
  } else if (needsReview) {
    await addEvent(
      report.id,
      "note",
      `Held for a quick human check before dispatch: ${verify.output.reasons[0] ?? "the report is plausible but vague."}`,
      clock().toISOString(),
    );
  }

  await recordStep(
    report,
    "verify",
    verify,
    verifyStart,
    {
      summary: report.summary,
      area: report.neighborhood,
      urgency: report.urgency,
    },
    options,
  );
  emit(options, { type: "updated", report });

  /* -------------------------------------------------------------- 4. route */
  const routeStart = Date.now();
  let agency: Agency | null = null;

  if (rejected) {
    await blockedStep(
      report,
      "route",
      "Skipped: the verification gate rejected the report, so no agency was dispatched.",
      null,
      options,
    );
  } else if (report.duplicateOf) {
    const original = await getReportByPublicId(report.duplicateOf);
    const originalAgency = getAgency(original?.agencyId ?? null);
    agency = originalAgency ?? getAgency("fcc-general");

    report =
      (await updateReport(report.id, {
        agencyId: agency?.id ?? null,
        status: "routed",
        routedAt: clock().toISOString(),
        updatedAt: clock().toISOString(),
      })) ?? report;

    await blockedStep(
      report,
      "route",
      `No new dispatch: ${report.duplicateOf} is already with ${agency?.name ?? "the general desk"}.`,
      { duplicate_of: report.duplicateOf, agency_id: agency?.id ?? null },
      options,
    );
    await addEvent(
      report.id,
      "note",
      `No new dispatch: the original case ${report.duplicateOf} is already with ${agency?.name ?? "the general desk"}.`,
      clock().toISOString(),
    );
    emit(options, { type: "updated", report });
  } else {
    const route = await runRoute(report, needsReview, agentOptions);
    agency = getAgency(route.output.agencyId) ?? getAgency("fcc-general");

    report =
      (await updateReport(report.id, {
        agencyId: agency?.id ?? null,
        status: needsDetail ? "awaiting_info" : "routed",
        routedAt: clock().toISOString(),
        updatedAt: clock().toISOString(),
      })) ?? report;

    await recordStep(
      report,
      "route",
      route,
      routeStart,
      { category: report.category, urgency: report.urgency, review: needsReview },
      options,
    );
    await addEvent(
      report.id,
      "status",
      `Routed to ${agency?.name ?? route.output.agencyName}.`,
      clock().toISOString(),
    );
    if (needsDetail) {
      await addEvent(
        report.id,
        "note",
        "Waiting for one more detail before the desk can act.",
        clock().toISOString(),
      );
    }
    emit(options, { type: "updated", report });
  }

  /* ----------------------------------------------------------- 5. follow-up */
  const followupStart = Date.now();

  if (rejected || !agency) {
    await blockedStep(
      report,
      "followup",
      "Skipped: there is no routed agency to follow up with.",
      null,
      options,
    );
  } else {
    const followup = await runFollowup(report, agency, agentOptions);
    report =
      (await updateReport(report.id, {
        dueAt: followup.output.dueAt,
        citizenMessage: followup.output.citizenMessage,
        status: report.status,
        updatedAt: clock().toISOString(),
      })) ?? report;

    await recordStep(
      report,
      "followup",
      followup,
      followupStart,
      { agency: agency.id, due_at: followup.output.dueAt },
      options,
    );
    await addEvent(
      report.id,
      "citizen_update",
      followup.output.citizenMessage,
      clock().toISOString(),
    );
    emit(options, { type: "updated", report });
  }

  const final = await getReportWithTrace(report.publicId);
  if (!final) throw new Error("The report disappeared during processing");

  emit(options, { type: "done", report: final });
  return final;
}
