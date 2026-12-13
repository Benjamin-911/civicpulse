import { z } from "zod";
import { addEvent, getReportByPublicId, getReportWithTrace, updateReport } from "@/lib/db";
import { isConsoleAuthed } from "@/lib/console-auth";
import { toPublicTrace } from "@/lib/public";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const statusSchema = z.object({
  status: z.enum(["routed", "in_progress", "resolved"]),
  note: z.string().trim().max(500).optional().default(""),
});

const MESSAGES: Record<"routed" | "in_progress" | "resolved", string> = {
  routed: "The case is back in the routed queue.",
  in_progress: "The agency desk has started work on this case.",
  resolved: "The agency desk marked this case resolved.",
};

export async function POST(
  request: Request,
  { params }: { params: Promise<{ publicId: string }> },
) {
  if (!(await isConsoleAuthed())) {
    return Response.json({ error: "Console sign-in required." }, { status: 401 });
  }

  const { publicId } = await params;
  const body = await request.json().catch(() => null);
  const parsed = statusSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update." },
      { status: 400 },
    );
  }

  const report = await getReportByPublicId(publicId);
  if (!report) {
    return Response.json({ error: "Report not found." }, { status: 404 });
  }

  if (report.status === "rejected" || report.status === "failed") {
    return Response.json(
      { error: "A rejected or failed case cannot be updated from the console." },
      { status: 409 },
    );
  }

  const now = new Date().toISOString();
  const nextStatus = parsed.data.status;

  await updateReport(report.id, {
    status: nextStatus,
    updatedAt: now,
    resolvedAt:
      nextStatus === "resolved"
        ? now
        : nextStatus === "in_progress" || nextStatus === "routed"
          ? null
          : report.resolvedAt,
  });

  await addEvent(report.id, "status", MESSAGES[nextStatus], now);
  if (parsed.data.note) {
    await addEvent(report.id, "note", parsed.data.note, now);
  }

  const trace = await getReportWithTrace(report.publicId);
  if (!trace) {
    return Response.json({ error: "Report not found." }, { status: 404 });
  }

  return Response.json(toPublicTrace(trace), {
    headers: { "cache-control": "no-store" },
  });
}
