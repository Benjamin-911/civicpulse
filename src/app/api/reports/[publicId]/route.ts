import { getReportWithTrace } from "@/lib/db";
import { toPublicTrace } from "@/lib/public";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ publicId: string }> },
) {
  const { publicId } = await params;
  const trace = await getReportWithTrace(publicId);

  if (!trace) {
    return Response.json({ error: "Report not found." }, { status: 404 });
  }

  return Response.json(toPublicTrace(trace), {
    headers: { "cache-control": "no-store" },
  });
}
