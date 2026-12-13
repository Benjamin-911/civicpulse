import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AgentTrace } from "@/components/agent-trace";
import {
  CategoryBadge,
  StatusBadge,
  UrgencyBadge,
} from "@/components/badges";
import { CopyLinkButton } from "@/components/copy-link-button";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getReportWithTrace } from "@/lib/db";
import { formatClock, formatDay, formatDue, formatRelative, isPastDue } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/labels";
import type { ReportEvent } from "@/lib/types";

export const dynamic = "force-dynamic";

const loadTrace = cache(getReportWithTrace);

const EVENT_LABEL: Record<ReportEvent["type"], string> = {
  created: "Report received",
  status: "Status change",
  note: "Desk note",
  citizen_update: "Update sent to the resident",
};

const EVENT_DOT: Record<ReportEvent["type"], string> = {
  created: "bg-info",
  status: "bg-primary",
  note: "bg-accent",
  citizen_update: "bg-ok",
};

interface PageProps {
  params: Promise<{ publicId: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { publicId } = await params;
  const trace = await loadTrace(publicId);
  if (!trace) return { title: "Case not found" };

  return {
    title: `${trace.publicId} · ${STATUS_LABELS[trace.status]}`,
    description:
      trace.summary ??
      `A CivicPulse civic case in ${trace.neighborhood}, Freetown.`,
    robots: { index: false },
  };
}

export default async function ReportPage({ params }: PageProps) {
  const { publicId } = await params;
  const trace = await loadTrace(publicId);

  if (!trace) notFound();

  const isOpen = !["resolved", "rejected", "failed"].includes(trace.status);
  const overdue = Boolean(trace.dueAt) && isOpen && isPastDue(trace.dueAt);

  const intakeOutput = trace.steps.find((step) => step.agent === "intake")
    ?.output as { clarification?: string | null } | null;
  const clarification =
    trace.status === "awaiting_info"
      ? intakeOutput?.clarification?.trim() || null
      : null;

  const verifyOutput = trace.steps.find((step) => step.agent === "verify")
    ?.output as { reasons?: string[] } | null;
  const rejectionReasons =
    trace.status === "rejected" ? (verifyOutput?.reasons ?? []) : [];

  const models = Array.from(new Set(trace.steps.map((step) => step.model)));

  return (
    <>
      <SiteHeader />

      <main id="main" className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="link-quiet text-[13px] font-semibold">
            ← Back to the desk
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <CopyLinkButton />
            <Link
              href={`/console?case=${trace.publicId}`}
              className="btn btn-primary min-h-9 px-3 py-1.5 text-[12px]"
            >
              Open in console
            </Link>
          </div>
        </div>

        <section className="card mt-4 overflow-hidden">
          <div className="border-b border-line bg-surface-2 px-5 py-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[12px] font-semibold text-muted">
                {trace.publicId}
              </span>
              <StatusBadge status={trace.status} />
              <CategoryBadge category={trace.category} />
              <UrgencyBadge urgency={trace.urgency} />
              {overdue ? (
                <span className="inline-flex items-center rounded-full border border-bad/30 bg-bad-soft px-2.5 py-1 text-[11px] font-semibold text-bad">
                  Past response target
                </span>
              ) : null}
            </div>

            <h1 className="mt-3 max-w-3xl text-2xl leading-tight text-ink sm:text-3xl">
              {trace.summary ?? trace.text}
            </h1>

            <p className="mt-2 text-[13px] text-ink-soft">
              {trace.neighborhood}
              {trace.locationText ? ` · ${trace.locationText}` : ""} · reported{" "}
              {formatRelative(trace.createdAt)}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
            <div className="bg-surface px-4 py-3">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                Agency
              </dt>
              <dd className="mt-1 text-[13px] font-semibold text-ink">
                {trace.agency?.name ?? "Not routed"}
              </dd>
            </div>
            <div className="bg-surface px-4 py-3">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                Response target
              </dt>
              <dd className="mt-1 text-[13px] font-semibold text-ink">
                {trace.dueAt ? formatDue(trace.dueAt) : "—"}
              </dd>
            </div>
            <div className="bg-surface px-4 py-3">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                Routed
              </dt>
              <dd className="mt-1 text-[13px] font-semibold text-ink">
                {trace.routedAt ? formatRelative(trace.routedAt) : "—"}
              </dd>
            </div>
            <div className="bg-surface px-4 py-3">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                Last update
              </dt>
              <dd className="mt-1 text-[13px] font-semibold text-ink">
                {formatRelative(trace.updatedAt)}
              </dd>
            </div>
          </dl>

          <div className="space-y-3 p-5">
            {trace.duplicate ? (
              <div className="rounded-lg border border-warn/25 bg-warn-soft px-3 py-2 text-[12px] leading-relaxed text-warn">
                <p className="font-semibold">Linked to an earlier case</p>
                <p className="mt-0.5">
                  This report is the same issue as{" "}
                  <Link
                    href={`/reports/${trace.duplicate.publicId}`}
                    className="font-semibold underline underline-offset-2"
                  >
                    {trace.duplicate.publicId}
                  </Link>
                  . The original case keeps the dispatch, so the agency is not
                  asked twice.
                </p>
              </div>
            ) : null}

            {clarification ? (
              <div className="rounded-lg border border-warn/25 bg-warn-soft px-3 py-2 text-[12px] leading-relaxed text-warn">
                <p className="font-semibold">One detail needed</p>
                <p className="mt-0.5">{clarification}</p>
              </div>
            ) : null}

            {rejectionReasons.length > 0 ? (
              <div className="rounded-lg border border-bad/25 bg-bad-soft px-3 py-2 text-[12px] leading-relaxed text-bad">
                <p className="font-semibold">Why this was not accepted</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {rejectionReasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {trace.citizenMessage ? (
              <div className="rounded-xl border border-line bg-surface-2 px-4 py-3">
                <p className="eyebrow">Message to the resident</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                  {trace.citizenMessage}
                </p>
              </div>
            ) : null}

            {trace.agency ? (
              <div className="rounded-xl border border-line px-4 py-3">
                <p className="eyebrow">Owning desk</p>
                <p className="mt-1 text-[14px] font-semibold text-ink">
                  {trace.agency.name}
                </p>
                <p className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
                  {trace.agency.description}
                </p>
                <p className="mt-1 text-[11px] text-muted">
                  Contact routes and response targets are illustrative in this
                  prototype.
                </p>
              </div>
            ) : null}
          </div>
        </section>

        <div className="mt-4 grid gap-4 lg:grid-cols-[0.92fr_1.08fr]">
          <section className="card p-5">
            <p className="eyebrow">Timeline</p>
            <h2 className="mt-1 text-lg text-ink">What the resident sees</h2>

            <ol className="mt-4 space-y-4">
              {trace.events.map((event) => (
                <li key={event.id} className="grid grid-cols-[10px_1fr] gap-3">
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-2.5 w-2.5 rounded-full ${EVENT_DOT[event.type]}`}
                  />
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                      {EVENT_LABEL[event.type]} · {formatDay(event.createdAt)},{" "}
                      {formatClock(event.createdAt)}
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                      {event.message}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <p className="mt-5 rounded-lg border border-line bg-surface-2 px-3 py-2 text-[11px] leading-relaxed text-muted">
              The public page never shows a phone number or email. Those are
              stored with the case for a human follow-up only.
            </p>
          </section>

          <section className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="eyebrow">Agent trace</p>
                <h2 className="mt-1 text-lg text-ink">How this case moved</h2>
              </div>
              <p className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[10px] font-semibold text-muted">
                {models.length > 0 ? models.join(" · ") : "no model calls"}
              </p>
            </div>

            <div className="mt-4">
              <AgentTrace steps={trace.steps} />
            </div>
          </section>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
