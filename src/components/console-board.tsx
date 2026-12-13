"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicReport, PublicTrace } from "@/lib/public";
import type { ReportStatus } from "@/lib/types";
import { formatDue, formatRelative, isPastDue } from "@/lib/format";
import { AGENT_LABELS, CATEGORY_LABELS } from "@/lib/labels";
import { AgentTrace } from "./agent-trace";
import {
  CategoryBadge,
  StatusBadge,
  UrgencyBadge,
} from "./badges";
import { CopyButton } from "./copy-button";

interface ConsoleBoardProps {
  reports: PublicReport[];
  agencies: Array<{ id: string; name: string }>;
  initialCase?: string;
  storage: string;
  model: string;
}

const OPEN_STATUSES = new Set<ReportStatus>([
  "received",
  "processing",
  "awaiting_info",
  "routed",
  "in_progress",
]);

type Filter = "open" | "all" | ReportStatus;

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: "open", label: "Open" },
  { value: "routed", label: "Routed" },
  { value: "awaiting_info", label: "Needs detail" },
  { value: "in_progress", label: "In progress" },
  { value: "resolved", label: "Resolved" },
  { value: "all", label: "All" },
];

interface RouteStepOutput {
  dispatchMessage?: string;
  agencyId?: string;
}

export function ConsoleBoard({
  reports,
  agencies,
  initialCase,
  storage,
  model,
}: ConsoleBoardProps) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    if (initialCase && reports.some((report) => report.publicId === initialCase)) {
      return initialCase;
    }
    return (
      reports.find((report) => OPEN_STATUSES.has(report.status))?.publicId ??
      reports[0]?.publicId ??
      null
    );
  });
  const [detail, setDetail] = useState<PublicTrace | null>(null);
  const [detailError, setDetailError] = useState("");
  const [loadingDetail, setLoadingDetail] = useState(Boolean(selectedId));
  const [statusFilter, setStatusFilter] = useState<Filter>("open");
  const [agencyFilter, setAgencyFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const detailRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!selectedId) return;

    const controller = new AbortController();

    fetch(`/api/reports/${selectedId}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(
            response.status === 404
              ? "That case is no longer in this demo instance."
              : "Could not load the case.",
          );
        }
        return (await response.json()) as PublicTrace;
      })
      .then((trace) => setDetail(trace))
      .catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        setDetailError(
          caught instanceof Error ? caught.message : "Could not load the case.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingDetail(false);
      });

    return () => controller.abort();
  }, [selectedId]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return reports.filter((report) => {
      if (statusFilter === "open" && !OPEN_STATUSES.has(report.status)) return false;
      if (
        statusFilter !== "open" &&
        statusFilter !== "all" &&
        report.status !== statusFilter
      ) {
        return false;
      }
      if (agencyFilter !== "all" && report.agencyId !== agencyFilter) return false;
      if (needle) {
        const haystack =
          `${report.publicId} ${report.summary ?? ""} ${report.text} ${report.neighborhood}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [reports, statusFilter, agencyFilter, query]);

  const openCount = reports.filter((report) =>
    OPEN_STATUSES.has(report.status),
  ).length;
  const overdueCount = reports.filter(
    (report) => OPEN_STATUSES.has(report.status) && isPastDue(report.dueAt),
  ).length;

  const routeStep = detail?.steps.find((step) => step.agent === "route");
  const routeOutput = (routeStep?.output ?? null) as RouteStepOutput | null;
  const dispatch = routeOutput?.dispatchMessage ?? null;

  function select(publicId: string) {
    setSelectedId(publicId);
    setDetail(null);
    setDetailError("");
    setLoadingDetail(true);
    setActionMessage("");
    if (window.innerWidth < 1024) {
      window.setTimeout(() => {
        detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
  }

  async function updateStatus(status: "in_progress" | "resolved" | "routed") {
    if (!detail) return;
    setPending(true);
    setActionMessage("");

    try {
      const response = await fetch(`/api/reports/${detail.publicId}/status`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status, note }),
      });
      const data = (await response.json().catch(() => null)) as
        | PublicTrace
        | { error?: string }
        | null;

      if (!response.ok) {
        if (response.status === 401) {
          router.refresh();
          throw new Error("Session expired. Sign in again.");
        }
        throw new Error(
          (data as { error?: string } | null)?.error ?? "Update failed.",
        );
      }

      setDetail(data as PublicTrace);
      setNote("");
      setActionMessage("Case updated.");
      router.refresh();
    } catch (caught) {
      setActionMessage(
        caught instanceof Error ? caught.message : "Update failed.",
      );
    } finally {
      setPending(false);
    }
  }

  async function addNote() {
    if (!detail || note.trim().length < 2) return;
    setPending(true);
    setActionMessage("");

    try {
      const response = await fetch(`/api/reports/${detail.publicId}/notes`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ note }),
      });
      const data = (await response.json().catch(() => null)) as
        | PublicTrace
        | { error?: string }
        | null;

      if (!response.ok) {
        if (response.status === 401) {
          router.refresh();
          throw new Error("Session expired. Sign in again.");
        }
        throw new Error(
          (data as { error?: string } | null)?.error ?? "Could not add the note.",
        );
      }

      setDetail(data as PublicTrace);
      setNote("");
      setActionMessage("Note added.");
      router.refresh();
    } catch (caught) {
      setActionMessage(
        caught instanceof Error ? caught.message : "Could not add the note.",
      );
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    await fetch("/api/console/session", { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="mt-5 grid gap-4 lg:grid-cols-[0.92fr_1.08fr] lg:items-start">
      <section className="card overflow-hidden">
        <div className="border-b border-line bg-surface-2 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-ink">
              {openCount} open {openCount === 1 ? "case" : "cases"}
              {overdueCount > 0 ? (
                <span className="ml-2 rounded-full border border-bad/25 bg-bad-soft px-2 py-0.5 text-[10px] font-semibold text-bad">
                  {overdueCount} past target
                </span>
              ) : null}
            </p>
            <button
              type="button"
              onClick={signOut}
              className="text-[11px] font-semibold text-muted underline underline-offset-2 hover:text-primary"
            >
              Sign out
            </button>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search ID, area or words"
              aria-label="Search cases"
              className="field min-h-10 py-1.5 text-[13px]"
            />
            <select
              value={agencyFilter}
              onChange={(event) => setAgencyFilter(event.target.value)}
              aria-label="Filter by agency"
              className="field min-h-10 py-1.5 text-[13px]"
            >
              <option value="all">All desks</option>
              {agencies.map((agency) => (
                <option key={agency.id} value={agency.id}>
                  {agency.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-2 flex gap-1 overflow-x-auto pb-0.5">
            {FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => setStatusFilter(filter.value)}
                aria-pressed={statusFilter === filter.value}
                className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  statusFilter === filter.value
                    ? "border-primary bg-primary text-white"
                    : "border-line bg-surface text-ink-soft hover:border-primary"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[68vh] overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="px-4 py-8 text-[13px] text-muted">
              No cases match this filter.
            </p>
          ) : (
            filtered.map((report) => {
              const overdue =
                OPEN_STATUSES.has(report.status) && isPastDue(report.dueAt);
              const selected = selectedId === report.publicId;

              return (
                <button
                  key={report.publicId}
                  type="button"
                  onClick={() => select(report.publicId)}
                  aria-pressed={selected}
                  className={`block w-full border-b border-line px-4 py-3 text-left transition-colors last:border-b-0 ${
                    selected ? "bg-primary-soft/70" : "hover:bg-surface-2"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] font-semibold text-muted">
                      {report.publicId}
                    </span>
                    <StatusBadge status={report.status} />
                    {overdue ? (
                      <span className="rounded-full border border-bad/25 bg-bad-soft px-2 py-0.5 text-[10px] font-semibold text-bad">
                        overdue
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-ink-soft">
                    {report.summary ?? report.text}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-muted">
                    {report.neighborhood} · {CATEGORY_LABELS[report.category]} ·{" "}
                    {formatRelative(report.createdAt)}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="border-t border-line bg-surface-2 px-4 py-2 text-[10px] text-muted">
          {model} · {storage} · prototype console, not a real dispatch channel
        </div>
      </section>

      <section ref={detailRef} className="card scroll-mt-20 p-5">
        {detailError ? (
          <p className="rounded-lg border border-bad/30 bg-bad-soft px-3 py-2 text-[13px] text-bad">
            {detailError}
          </p>
        ) : loadingDetail && !detail ? (
          <p className="text-[13px] text-muted">Loading the case…</p>
        ) : !detail ? (
          <div className="py-8 text-center">
            <p className="font-serif text-xl text-ink">Select a case</p>
            <p className="mt-1 text-[13px] text-muted">
              The dispatch message, trace and status actions appear here.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[12px] font-semibold text-muted">
                {detail.publicId}
              </span>
              <StatusBadge status={detail.status} />
              <CategoryBadge category={detail.category} />
              <UrgencyBadge urgency={detail.urgency} />
            </div>

            <h2 className="mt-2 text-xl leading-snug text-ink">
              {detail.summary ?? detail.text}
            </h2>
            <p className="mt-1 text-[12px] text-muted">
              {detail.neighborhood}
              {detail.locationText ? ` · ${detail.locationText}` : ""} ·
              reported {formatRelative(detail.createdAt)}
            </p>

            <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-line bg-surface-2 p-3 text-[12px]">
              <div>
                <dt className="text-[10px] uppercase tracking-[0.08em] text-muted">
                  Agency
                </dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {detail.agency?.name ?? "Not routed"}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.08em] text-muted">
                  Response target
                </dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {detail.dueAt ? formatDue(detail.dueAt) : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.08em] text-muted">
                  Routed
                </dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {detail.routedAt ? formatRelative(detail.routedAt) : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.08em] text-muted">
                  Linked case
                </dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {detail.duplicateOf ?? "None"}
                </dd>
              </div>
            </dl>

            {detail.citizenMessage ? (
              <div className="mt-3 rounded-lg border border-line px-3 py-2">
                <p className="eyebrow">Resident update</p>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                  {detail.citizenMessage}
                </p>
              </div>
            ) : null}

            <div className="mt-3 rounded-lg border border-primary/20 bg-primary-soft/50 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <p className="eyebrow">Dispatch work order</p>
                {dispatch ? <CopyButton text={dispatch} label="Copy order" /> : null}
              </div>
              <pre className="mt-1.5 whitespace-pre-wrap break-words font-sans text-[12px] leading-relaxed text-ink-soft">
                {dispatch ??
                  (routeStep?.status === "blocked"
                    ? "No separate dispatch: this case is linked to an earlier report."
                    : "The routing step has not produced a work order yet.")}
              </pre>
            </div>

            <div className="mt-4 rounded-lg border border-line p-3">
              <label htmlFor="console-note" className="label">
                {AGENT_LABELS.route} note or field update
              </label>
              <textarea
                id="console-note"
                rows={2}
                maxLength={500}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Example: crew assigned, expected on site this afternoon"
                className="field resize-y text-[13px]"
                disabled={pending}
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => updateStatus("in_progress")}
                  disabled={pending || detail.status === "resolved"}
                  className="btn btn-primary min-h-9 px-3 py-1.5 text-[12px]"
                >
                  Start work
                </button>
                <button
                  type="button"
                  onClick={() => updateStatus("resolved")}
                  disabled={pending || detail.status === "resolved"}
                  className="btn btn-secondary min-h-9 px-3 py-1.5 text-[12px]"
                >
                  Mark resolved
                </button>
                <button
                  type="button"
                  onClick={addNote}
                  disabled={pending || note.trim().length < 2}
                  className="btn btn-ghost min-h-9 px-3 py-1.5 text-[12px]"
                >
                  Add note only
                </button>
              </div>
              {actionMessage ? (
                <p
                  role="status"
                  className="mt-2 text-[12px] font-semibold text-ink-soft"
                >
                  {actionMessage}
                </p>
              ) : null}
            </div>

            <div className="mt-5">
              <p className="eyebrow">Full trace</p>
              <div className="mt-2">
                <AgentTrace steps={detail.steps} />
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
