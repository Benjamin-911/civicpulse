import { ensureSeeded } from "@/lib/demo-seed";
import { isDemoMode, llmLabel } from "@/lib/llm";
import { rateLimit, clientKey } from "@/lib/rate-limit";
import { storageMode } from "@/lib/db";
import { listReports } from "@/lib/db";
import { runPipeline } from "@/lib/pipeline";
import { toPublicReport, toPublicStep, toPublicTrace } from "@/lib/public";
import { parseReportInput, toReportInput } from "@/lib/validation";
import type { Category, ReportStatus } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const allowedStatuses = new Set<ReportStatus>([
  "received",
  "processing",
  "awaiting_info",
  "routed",
  "in_progress",
  "resolved",
  "rejected",
  "failed",
]);

/**
 * POST /api/reports
 *
 * Runs the five-agent pipeline and streams newline-delimited JSON so the
 * browser can draw the trace while it happens. Each line is a PipelineEvent.
 */
export async function POST(request: Request) {
  const limit = rateLimit(clientKey(request, "submit"), 8, 10 * 60_000);
  if (!limit.ok) {
    return Response.json(
      {
        error: `The demo desk is taking a short break. Try again in ${Math.ceil(
          limit.retryAfterSeconds / 60,
        )} minute(s).`,
      },
      {
        status: 429,
        headers: { "retry-after": String(limit.retryAfterSeconds) },
      },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = parseReportInput(body);
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const send = (payload: unknown) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
        } catch {
          open = false;
        }
      };

      try {
        // Make sure the demo desk exists before dedupe runs. On Turso this is a
        // no-op unless CIVICPULSE_AUTOSEED=1; on the file and in-memory stores it
        // seeds once per instance so a first POST is compared against open cases.
        await ensureSeeded();
        await runPipeline(toReportInput(parsed.data), {
          deadline: Date.now() + 45_000,
          onEvent: (event) => {
            if (event.type === "created" || event.type === "updated") {
              send({ type: event.type, report: toPublicReport(event.report) });
              return;
            }
            if (event.type === "done") {
              send({ type: "done", report: toPublicTrace(event.report) });
              return;
            }
            if (event.type === "step") {
              send({ type: "step", step: toPublicStep(event.step) });
              return;
            }
            send(event);
          },
        });
      } catch (error) {
        console.error("[civicpulse] pipeline failed", error);
        send({
          type: "error",
          message:
            "The desk hit a problem while processing this report. No case was created — please try again.",
        });
      } finally {
        if (open) {
          try {
            controller.close();
          } catch {
            // The client went away; the work above is already saved.
          }
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store, no-transform",
      "x-accel-buffering": "no",
    },
  });
}

/** GET /api/reports — a small public feed, without internal IDs or contacts. */
export async function GET(request: Request) {
  await ensureSeeded();

  const url = new URL(request.url);
  const rawStatus = url.searchParams.get("status");
  const rawCategory = url.searchParams.get("category");
  const rawLimit = Number(url.searchParams.get("limit") ?? 20);

  const reports = await listReports({
    limit: Number.isFinite(rawLimit) ? rawLimit : 20,
    status:
      rawStatus && allowedStatuses.has(rawStatus as ReportStatus)
        ? (rawStatus as ReportStatus)
        : undefined,
    category: (rawCategory as Category | null) ?? undefined,
    agencyId: url.searchParams.get("agency") ?? undefined,
    openOnly: url.searchParams.get("open") === "1",
  });

  return Response.json(
    {
      reports: reports.map(toPublicReport),
      storage: storageMode(),
      demo: isDemoMode(),
      model: llmLabel(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
