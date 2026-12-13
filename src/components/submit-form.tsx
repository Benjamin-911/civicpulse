"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CATEGORY_LABELS, AGENT_LABELS } from "@/lib/labels";
import { formatDue } from "@/lib/format";
import { NEIGHBORHOOD_NAMES } from "@/lib/neighborhoods";
import type { PublicReport, PublicStep, PublicTrace } from "@/lib/public";
import { AGENT_NAMES, CATEGORIES, type Category } from "@/lib/types";
import { AgentTrace } from "./agent-trace";
import { CategoryBadge, StatusBadge, UrgencyBadge } from "./badges";

type Phase = "idle" | "running" | "done" | "error";

type StreamEvent =
  | { type: "created"; report: PublicReport }
  | { type: "updated"; report: PublicReport }
  | { type: "step"; step: PublicStep }
  | { type: "done"; report: PublicTrace }
  | { type: "error"; message: string };

interface Example {
  label: string;
  text: string;
  area: string;
  category: Category;
}

const EXAMPLES: Example[] = [
  {
    label: "Burst pipe",
    text: "A burst pipe is flooding the road near the Lumley market. Water has been running since morning and cars cannot pass.",
    area: "Lumley",
    category: "water",
  },
  {
    label: "Blocked drain",
    text: "People are dumping rubbish into the drain at Kroo Bay. The drain is blocked and when it rains the water comes into our house.",
    area: "Kroo Bay",
    category: "waste",
  },
  {
    label: "Streetlight out",
    text: "The streetlight at the corner of Wilkinson Road has been out for four nights. It is dark and unsafe for people walking home.",
    area: "Congo Town",
    category: "roads",
  },
  {
    label: "Sparking transformer",
    text: "A transformer near the Wellington market is sparking and making a loud noise. Children are playing close to it.",
    area: "Wellington",
    category: "electricity",
  },
];

export function SubmitForm() {
  const [text, setText] = useState("");
  const [area, setArea] = useState("Central");
  const [category, setCategory] = useState<"" | Category>("");
  const [contact, setContact] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [steps, setSteps] = useState<PublicStep[]>([]);
  const [preview, setPreview] = useState<PublicReport | null>(null);
  const [finished, setFinished] = useState<PublicTrace | null>(null);
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const traceRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const running = phase === "running";
  const progress = steps.length;

  function applyExample(example: Example) {
    setText(example.text);
    setArea(example.area);
    setCategory(example.category);
    setError("");
  }

  function reset() {
    abortRef.current?.abort();
    setText("");
    setCategory("");
    setContact("");
    setSteps([]);
    setPreview(null);
    setFinished(null);
    setError("");
    setPhase("idle");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSteps([]);
    setPreview(null);
    setFinished(null);

    if (text.trim().length < 20) {
      setError("Add at least 20 characters so the agents have enough to work with.");
      setPhase("error");
      return;
    }

    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;
    setPhase("running");

    if (window.innerWidth < 1024) {
      window.setTimeout(() => {
        traceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 200);
    }

    let sawDone = false;
    let sawError = false;

    function applyStreamEvent(payload: StreamEvent) {
      if (payload.type === "created" || payload.type === "updated") {
        setPreview(payload.report);
        return;
      }
      if (payload.type === "step") {
        setSteps((current) =>
          current.some((step) => step.id === payload.step.id)
            ? current
            : [...current, payload.step],
        );
        return;
      }
      if (payload.type === "done") {
        sawDone = true;
        setFinished(payload.report);
        setPreview(payload.report);
        setPhase("done");
        return;
      }
      if (payload.type === "error") {
        sawError = true;
        setError(payload.message);
        setPhase("error");
      }
    }

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text,
          neighborhood: area,
          category: category || undefined,
          contact,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(data?.error ?? "The desk could not accept that report.");
      }

      if (!response.body) {
        throw new Error("This browser could not read the live trace.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const processLine = (line: string) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        try {
          applyStreamEvent(JSON.parse(trimmed) as StreamEvent);
        } catch {
          // Ignore a partial or malformed line rather than kill the trace.
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) processLine(line);
      }

      buffer += decoder.decode();
      processLine(buffer);

      if (!sawDone && !sawError) {
        throw new Error(
          "The trace ended early. The case may still be saved — check the dashboard.",
        );
      }
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      setError(
        caught instanceof Error ? caught.message : "Something went wrong.",
      );
      setPhase("error");
    }
  }

  const nextAgent =
    running && steps.length < AGENT_NAMES.length
      ? AGENT_LABELS[AGENT_NAMES[steps.length]]
      : null;

  return (
    <div className="grid gap-4 lg:grid-cols-[1.02fr_0.98fr] lg:items-start">
      <div className="card overflow-hidden">
        <div className="border-b border-line bg-surface-2 px-5 py-4">
          <p className="eyebrow">The live desk</p>
          <h2 className="mt-1 text-xl text-ink">Tell us what is happening</h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            One report. Plain language. The agents do the sorting out.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5" noValidate>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
                Try
              </span>
              {EXAMPLES.map((example) => (
                <button
                  key={example.label}
                  type="button"
                  onClick={() => applyExample(example)}
                  disabled={running}
                  className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-soft transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
                >
                  {example.label}
                </button>
              ))}
            </div>

            <label htmlFor="report-text" className="label mt-4">
              What is the problem?
            </label>
            <textarea
              id="report-text"
              name="text"
              rows={5}
              required
              minLength={20}
              maxLength={2000}
              value={text}
              onChange={(event) => setText(event.target.value)}
              disabled={running}
              placeholder="Example: A burst pipe is flooding the road near the market. Water has been running since morning."
              className="field resize-y"
              aria-describedby="report-text-help"
            />
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <p id="report-text-help" className="text-[11px] text-muted">
                A landmark or street name helps the desk act faster.
              </p>
              <span className="text-[11px] tabular-nums text-muted">
                {text.length}/2000
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="report-area" className="label">
                Area
              </label>
              <select
                id="report-area"
                name="neighborhood"
                value={area}
                onChange={(event) => setArea(event.target.value)}
                disabled={running}
                className="field"
              >
                {NEIGHBORHOOD_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="report-category" className="label">
                Category
              </label>
              <select
                id="report-category"
                name="category"
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value as "" | Category)
                }
                disabled={running}
                className="field"
              >
                <option value="">Let the agents decide</option>
                {CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {CATEGORY_LABELS[item]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="report-contact" className="label">
              Phone or email{" "}
              <span className="font-normal text-muted">(optional)</span>
            </label>
            <input
              id="report-contact"
              name="contact"
              type="text"
              inputMode="text"
              maxLength={120}
              value={contact}
              onChange={(event) => setContact(event.target.value)}
              disabled={running}
              placeholder="Only if you want an update"
              className="field"
              aria-describedby="report-contact-help"
            />
            <p id="report-contact-help" className="mt-1 text-[11px] text-muted">
              Stored with the case, never shown on the public page.
            </p>
          </div>

          <button
            type="submit"
            disabled={running || text.trim().length < 20}
            className="btn btn-primary w-full"
          >
            {running ? "The agents are working…" : "Send to the civic desk"}
          </button>

          <p className="text-center text-[11px] leading-relaxed text-muted">
            No account. No app install. This is a prototype — for an emergency,
            call the agency directly.
          </p>
        </form>
      </div>

      <div ref={traceRef} className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2 px-5 py-4">
          <div>
            <p className="eyebrow">Agent trace</p>
            <h2 className="mt-1 text-xl text-ink">
              {phase === "done" ? "Case processed" : "Five agents, one case"}
            </h2>
          </div>
          <p
            aria-live="polite"
            className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-soft"
          >
            {running
              ? nextAgent
                ? `${steps.length} of 5 done · ${nextAgent} working`
                : "Finishing up"
              : phase === "done"
                ? "Trace complete"
                : phase === "error"
                  ? "Stopped"
                  : "Waiting for a report"}
          </p>
        </div>

        <div className="p-5">
          <div
            role="progressbar"
            aria-label="Agents finished"
            aria-valuemin={0}
            aria-valuemax={5}
            aria-valuenow={progress}
            className="mb-5 h-1.5 overflow-hidden rounded-full bg-surface-2"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500"
              style={{ width: `${Math.min(progress, 5) * 20}%` }}
            />
          </div>

          {preview && running ? (
            <p className="mb-4 rounded-lg border border-info/20 bg-info-soft px-3 py-2 text-[12px] text-info">
              <span className="font-semibold">{preview.publicId}</span> created.
              Keep this page open to watch the trace.
            </p>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-bad/30 bg-bad-soft px-3 py-2 text-[13px] text-bad"
            >
              {error}
            </div>
          ) : null}

          {finished ? (
            <div
              className={`mb-5 rounded-xl border p-4 ${
                finished.status === "rejected"
                  ? "border-bad/25 bg-bad-soft/60"
                  : "border-primary/20 bg-primary-soft/60"
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={finished.status} />
                <CategoryBadge category={finished.category} />
                <UrgencyBadge urgency={finished.urgency} />
              </div>

              <p className="mt-2 font-serif text-xl text-ink">
                {finished.status === "rejected"
                  ? `${finished.publicId} was not accepted`
                  : `${finished.publicId} is with ${finished.agency?.name ?? "the general desk"}`}
              </p>

              {finished.summary ? (
                <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                  {finished.summary}
                </p>
              ) : null}

              {finished.dueAt ? (
                <p className="mt-2 text-[12px] font-semibold text-ink-soft">
                  Response target: {formatDue(finished.dueAt)}
                </p>
              ) : null}

              {finished.citizenMessage ? (
                <p className="mt-2 rounded-lg border border-line bg-surface px-3 py-2 text-[12px] leading-relaxed text-ink-soft">
                  {finished.citizenMessage}
                </p>
              ) : null}

              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href={`/reports/${finished.publicId}`}
                  className="btn btn-secondary min-h-10 px-3 py-2 text-[13px]"
                >
                  Open the case file
                </Link>
                <button
                  type="button"
                  onClick={reset}
                  className="btn btn-ghost min-h-10 px-3 py-2 text-[13px]"
                >
                  Report another
                </button>
              </div>
            </div>
          ) : null}

          <AgentTrace steps={steps} running={running} />

          {phase === "idle" ? (
            <p className="mt-5 rounded-lg border border-line bg-surface-2 px-3 py-2 text-[11px] leading-relaxed text-muted">
              With a Gemini key each agent reasons over the text. Without one,
              the same five steps run on deterministic rules so the demo still
              works — and the trace says which path was used.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
