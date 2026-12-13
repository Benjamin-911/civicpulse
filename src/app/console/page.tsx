import type { Metadata } from "next";
import { ConsoleBoard } from "@/components/console-board";
import { ConsoleLogin } from "@/components/console-login";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { AGENCIES } from "@/lib/agencies";
import { consoleCode, isConsoleAuthed } from "@/lib/console-auth";
import { listReports, storageMode } from "@/lib/db";
import { ensureSeeded } from "@/lib/demo-seed";
import { llmLabel } from "@/lib/llm";
import { toPublicReport } from "@/lib/public";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Agency console",
  description:
    "The civic desk board: dispatch orders, response targets and case status for CivicPulse.",
  robots: { index: false },
};

const STORAGE_LABEL = {
  turso: "Turso",
  file: "local SQLite",
  memory: "ephemeral demo store",
} as const;

interface ConsolePageProps {
  searchParams: Promise<{ case?: string }>;
}

export default async function ConsolePage({ searchParams }: ConsolePageProps) {
  await ensureSeeded();

  const authed = await isConsoleAuthed();
  const { case: caseParam } = await searchParams;

  return (
    <>
      <SiteHeader current="/console" />

      <main id="main" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Agency desk</p>
            <h1 className="mt-1 text-2xl text-ink sm:text-3xl">
              Every open case, one board
            </h1>
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
              This is the human side of the pipeline: read the dispatch order,
              move a case forward, and leave a note the resident can see.
            </p>
          </div>
          <p className="rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-semibold text-muted">
            {STORAGE_LABEL[storageMode()]} · {llmLabel()}
          </p>
        </div>

        {authed ? (
          <ConsoleBoard
            reports={(await listReports({ limit: 200 })).map(toPublicReport)}
            agencies={AGENCIES.map((agency) => ({
              id: agency.id,
              name: agency.name,
            }))}
            initialCase={caseParam}
            storage={STORAGE_LABEL[storageMode()]}
            model={llmLabel()}
          />
        ) : (
          <ConsoleLogin
            demoCode={process.env.CONSOLE_CODE ? null : consoleCode()}
          />
        )}

        <p className="mt-6 text-center text-[11px] leading-relaxed text-muted">
          Prototype console. Agency names are real; contact routes and response
          targets are illustrative. Do not use for an emergency.
        </p>
      </main>

      <SiteFooter />
    </>
  );
}
