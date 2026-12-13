import { ensureSeeded } from "@/lib/demo-seed";
import { listRecentEvents, listReports, storageMode } from "@/lib/db";
import { calculateAnalytics } from "@/lib/logic";
import { isDemoMode, llmLabel } from "@/lib/llm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeeded();
  const [reports, events] = await Promise.all([
    listReports({ limit: 500 }),
    listRecentEvents(10),
  ]);

  return Response.json(
    {
      analytics: calculateAnalytics(reports),
      events,
      storage: storageMode(),
      demo: isDemoMode(),
      model: llmLabel(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
