import { countReports, storageIsPersistent, storageMode } from "@/lib/db";
import { isDemoMode, llmConfigured, llmLabel } from "@/lib/llm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(
    {
      ok: true,
      time: new Date().toISOString(),
      reports: await countReports(),
      storage: storageMode(),
      persistent: storageIsPersistent(),
      demo: isDemoMode(),
      model: llmLabel(),
      keyConfigured: llmConfigured(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
