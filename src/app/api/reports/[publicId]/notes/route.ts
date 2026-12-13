import { z } from "zod";
import { addEvent, getReportByPublicId, getReportWithTrace } from "@/lib/db";
import { isConsoleAuthed } from "@/lib/console-auth";
import { toPublicTrace } from "@/lib/public";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noteSchema = z.object({
  note: z
    .string()
    .trim()
    .min(2, "Write at least two characters.")
    .max(500, "Keep the note under 500 characters."),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ publicId: string }> },
) {
  if (!(await isConsoleAuthed())) {
    return Response.json({ error: "Console sign-in required." }, { status: 401 });
  }

  const { publicId } = await params;
  const body = await request.json().catch(() => null);
  const parsed = noteSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid note." },
      { status: 400 },
    );
  }

  const report = await getReportByPublicId(publicId);
  if (!report) {
    return Response.json({ error: "Report not found." }, { status: 404 });
  }

  await addEvent(report.id, "note", parsed.data.note);

  const trace = await getReportWithTrace(report.publicId);
  if (!trace) {
    return Response.json({ error: "Report not found." }, { status: 404 });
  }

  return Response.json(toPublicTrace(trace), {
    headers: { "cache-control": "no-store" },
  });
}
