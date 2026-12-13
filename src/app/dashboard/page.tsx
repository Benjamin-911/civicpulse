import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { AGENCIES } from "@/lib/agencies";
import { listRecentEvents, listReports, storageMode } from "@/lib/db";
import { ensureSeeded } from "@/lib/demo-seed";
import { formatRelative } from "@/lib/format";
import { isDemoMode, llmLabel } from "@/lib/llm";
import { calculateAnalytics, calculateDailyCounts } from "@/lib/logic";
import type { Category, ReportStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "CivicPulse desk analytics: intake, routing, duplicates and resolution.",
};

const CATEGORY_COLOR: Record<Category, string> = {
  water: "bg-info",
  waste: "bg-accent",
  electricity: "bg-warn",
  roads: "bg-primary",
  health: "bg-bad",
  other: "bg-line-strong",
};

const STATUS_COLOR: Record<ReportStatus, string> = {
  received: "bg-info",
  processing: "bg-info",
  awaiting_info: "bg-warn",
  routed: "bg-primary",
  in_progress: "bg-accent",
  resolved: "bg-ok",
  rejected: "bg-bad",
  failed: "bg-bad",
};

const STORAGE_LABEL = {
  turso: "Turso (persistent)",
  file: "SQLite file (local)",
  memory: "Ephemeral demo store",
} as const;

function Kpi({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="card px-4 py-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
        {label}
      </p>
      <p className="mt-1 font-serif text-3xl leading-none text-ink">{value}</p>
      <p className="mt-1 text-[11px] text-muted">{hint}</p>
    </div>
  );
}

function BarRow({
  label,
  count,
  total,
  color,
}: {
  label: string;
  count: number;
  total: number;
  color: string;
}) {
  const width = total === 0 ? 0 : Math.max(4, Math.round((count / total) * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[12px] font-medium text-ink-soft">{label}</p>
        <p className="text-[11px] tabular-nums text-muted">{count}</p>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  await ensureSeeded();

  const [reports, events] = await Promise.all([
    listReports({ limit: 500 }),
    listRecentEvents(10),
  ]);
  const analytics = calculateAnalytics(reports);
  const daily = calculateDailyCounts(reports, 7);
  const dailyMax = Math.max(1, ...daily.map((day) => day.count));

  const deskCounts = AGENCIES.map((agency) => ({
    name: agency.name,
    count: reports.filter((report) => report.agencyId === agency.id).length,
  })).filter((desk) => desk.count > 0);

  return (
    <>
      <SiteHeader current="/dashboard" />

      <main id="main" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Desk analytics</p>
            <h1 className="mt-1 text-2xl text-ink sm:text-3xl">
              What the desk is carrying
            </h1>
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
              Counts come from the same tables the public pages read. No separate
              analytics pipeline, no hidden events. Times are Africa/Freetown.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/analytics"
              className="btn btn-secondary min-h-9 px-3 py-1.5 text-[12px]"
            >
              Analytics JSON
            </a>
            <a
              href="/api/health"
              className="btn btn-ghost min-h-9 px-3 py-1.5 text-[12px]"
            >
              Health
            </a>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Kpi label="Total" value={String(analytics.total)} hint="all reports" />
          <Kpi label="Open" value={String(analytics.open)} hint="on a desk now" />
          <Kpi label="Resolved" value={String(analytics.resolved)} hint="closed cases" />
          <Kpi
            label="Median route"
            value={
              analytics.medianRouteMinutes === null
                ? "—"
                : analytics.medianRouteMinutes < 1
                  ? "<1 min"
                  : `${analytics.medianRouteMinutes} min`
            }
            hint="report to dispatch"
          />
          <Kpi
            label="Duplicates"
            value={String(analytics.duplicates)}
            hint="linked, not resent"
          />
          <Kpi
            label="Needs detail"
            value={String(analytics.awaitingInfo)}
            hint="waiting on resident"
          />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
          <section className="card p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="eyebrow">Intake</p>
                <h2 className="mt-1 text-lg text-ink">Last seven days</h2>
              </div>
              <p className="text-[11px] text-muted">
                {analytics.routedToday} routed today
              </p>
            </div>

            <div className="mt-5 flex h-32 items-end gap-2" aria-hidden="true">
              {daily.map((day) => (
                <div key={day.date} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[10px] font-semibold tabular-nums text-muted">
                    {day.count}
                  </span>
                  <div className="flex h-24 w-full items-end rounded-md bg-surface-2">
                    <div
                      className="w-full rounded-md bg-primary/80"
                      style={{
                        height: `${Math.max(day.count === 0 ? 3 : 8, (day.count / dailyMax) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="text-[10px] text-muted">{day.label}</span>
                </div>
              ))}
            </div>

            <table className="sr-only">
              <caption>Reports received per day</caption>
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  <th scope="col">Reports</th>
                </tr>
              </thead>
              <tbody>
                {daily.map((day) => (
                  <tr key={day.date}>
                    <th scope="row">{day.label}</th>
                    <td>{day.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="card p-5">
            <p className="eyebrow">Status</p>
            <h2 className="mt-1 text-lg text-ink">Where cases stand</h2>
            <div className="mt-4 space-y-3">
              {analytics.byStatus.length === 0 ? (
                <p className="text-[12px] text-muted">No cases yet.</p>
              ) : (
                analytics.byStatus.map((bucket) => (
                  <BarRow
                    key={bucket.status}
                    label={bucket.label}
                    count={bucket.count}
                    total={analytics.total}
                    color={STATUS_COLOR[bucket.status]}
                  />
                ))
              )}
            </div>
          </section>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="card p-5">
            <p className="eyebrow">Mix</p>
            <h2 className="mt-1 text-lg text-ink">Reports by category</h2>
            <div className="mt-4 space-y-3">
              {analytics.byCategory.length === 0 ? (
                <p className="text-[12px] text-muted">No cases yet.</p>
              ) : (
                analytics.byCategory.map((bucket) => (
                  <BarRow
                    key={bucket.category}
                    label={bucket.label}
                    count={bucket.count}
                    total={analytics.total}
                    color={CATEGORY_COLOR[bucket.category]}
                  />
                ))
              )}
            </div>
          </section>

          <section className="card p-5">
            <p className="eyebrow">Load</p>
            <h2 className="mt-1 text-lg text-ink">Cases by desk</h2>
            <div className="mt-4 space-y-3">
              {deskCounts.length === 0 ? (
                <p className="text-[12px] text-muted">No routed cases yet.</p>
              ) : (
                deskCounts.map((desk) => (
                  <BarRow
                    key={desk.name}
                    label={desk.name}
                    count={desk.count}
                    total={analytics.total}
                    color="bg-primary/70"
                  />
                ))
              )}
            </div>
          </section>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_0.9fr]">
          <section className="card overflow-hidden">
            <div className="border-b border-line bg-surface-2 px-5 py-3">
              <p className="eyebrow">Activity</p>
              <h2 className="mt-1 text-lg text-ink">Latest timeline entries</h2>
            </div>
            {events.length === 0 ? (
              <p className="px-5 py-6 text-[12px] text-muted">No activity yet.</p>
            ) : (
              <ul>
                {events.map((event) => (
                  <li key={event.id} className="border-b border-line last:border-b-0">
                    <Link
                      href={`/reports/${event.publicId}`}
                      className="block px-5 py-2.5 hover:bg-surface-2"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] font-semibold text-muted">
                          {event.publicId}
                        </span>
                        <span className="text-[10px] uppercase tracking-[0.08em] text-muted">
                          {formatRelative(event.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-ink-soft">
                        {event.message}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <p className="eyebrow">Transparency</p>
            <h2 className="mt-1 text-lg text-ink">How to read this</h2>
            <ul className="mt-3 space-y-2 text-[12px] leading-relaxed text-ink-soft">
              <li>
                <span className="font-semibold text-ink">Route time</span> is the
                gap between a report arriving and a dispatch order being written.
              </li>
              <li>
                <span className="font-semibold text-ink">Duplicates</span> keep
                their own case page but do not create a second dispatch.
              </li>
              <li>
                <span className="font-semibold text-ink">Needs detail</span> means
                the desk asked the resident for one missing piece of information.
              </li>
              <li>
                <span className="font-semibold text-ink">Demo data</span> comes
                from running the real pipeline in deterministic mode. The desk
                clock is compressed for a readable demo.
              </li>
            </ul>

            <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-[11px] text-muted">
              <div className="flex justify-between gap-2">
                <dt>Storage</dt>
                <dd className="font-semibold text-ink-soft">
                  {STORAGE_LABEL[storageMode()]}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Model</dt>
                <dd className="font-semibold text-ink-soft">{llmLabel()}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Mode</dt>
                <dd className="font-semibold text-ink-soft">
                  {isDemoMode() ? "Deterministic demo" : "Live model calls"}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
