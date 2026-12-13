import { CATEGORY_LABELS, STATUS_LABELS, URGENCY_LABELS } from "@/lib/labels";
import type {
  Category,
  ReportStatus,
  StepStatus,
  Urgency,
} from "@/lib/types";

const STATUS_TONE: Record<ReportStatus, string> = {
  received: "border-info/25 bg-info-soft text-info",
  processing: "border-info/25 bg-info-soft text-info",
  awaiting_info: "border-warn/30 bg-warn-soft text-warn",
  routed: "border-primary/25 bg-primary-soft text-primary",
  in_progress: "border-accent/30 bg-accent-soft text-accent",
  resolved: "border-ok/30 bg-ok-soft text-ok",
  rejected: "border-bad/30 bg-bad-soft text-bad",
  failed: "border-bad/30 bg-bad-soft text-bad",
};

const URGENCY_TONE: Record<Urgency, string> = {
  low: "border-line bg-surface-2 text-muted",
  normal: "border-info/25 bg-info-soft text-info",
  high: "border-warn/30 bg-warn-soft text-warn",
  critical: "border-bad/30 bg-bad-soft text-bad",
};

const STEP_TONE: Record<StepStatus, string> = {
  ok: "border-ok/30 bg-ok-soft text-ok",
  retry: "border-warn/30 bg-warn-soft text-warn",
  fallback: "border-info/25 bg-info-soft text-info",
  blocked: "border-line-strong bg-surface-2 text-muted",
  error: "border-bad/30 bg-bad-soft text-bad",
};

export function StatusBadge({ status }: { status: ReportStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none ${STATUS_TONE[status]}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {STATUS_LABELS[status]}
    </span>
  );
}

export function CategoryBadge({ category }: { category: Category }) {
  return (
    <span className="inline-flex items-center rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold leading-none text-ink-soft">
      {CATEGORY_LABELS[category]}
    </span>
  );
}

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none ${URGENCY_TONE[urgency]}`}
    >
      {URGENCY_LABELS[urgency]}
    </span>
  );
}

export function StepStatusPill({ status }: { status: StepStatus }) {
  const label =
    status === "ok"
      ? "done"
      : status === "retry"
        ? "retried"
        : status === "fallback"
          ? "rules fallback"
          : status === "blocked"
            ? "skipped"
            : "error";

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${STEP_TONE[status]}`}
    >
      {label}
    </span>
  );
}
