import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { AGENT_BLURBS, AGENT_LABELS } from "@/lib/labels";
import { AGENT_NAMES } from "@/lib/types";

export const metadata: Metadata = {
  title: "Architecture",
  description:
    "How CivicPulse works: five typed agents, a visible trace, deterministic fallbacks and a human console.",
};

const CONTRACTS = [
  {
    agent: "Intake",
    input: "Free text, area choice, optional category",
    output: "Summary, category, area, urgency, clarification, redacted text",
    fallback: "Keyword rules, first-sentence summary, contact redaction",
  },
  {
    agent: "Dedupe",
    input: "New case plus up to 60 open cases",
    output: "Link decision, candidate scores, reason",
    fallback: "Weighted token overlap + same category + same area + recency",
  },
  {
    agent: "Verify",
    input: "Redacted text and intake fields",
    output: "accept / review / reject, reasons, spam score",
    fallback: "Spam phrases, caps ratio, repeated characters, length",
  },
  {
    agent: "Route",
    input: "Category, urgency, review flag, agency list",
    output: "Agency ID, reason, dispatch work order",
    fallback: "Specialist desk lookup, general desk for review",
  },
  {
    agent: "Follow-up",
    input: "Routed case, agency SLA, urgency, duplicate link",
    output: "SLA hours, due time, resident message",
    fallback: "Urgency-adjusted SLA maths and a templated message",
  },
] as const;

const FAILURES = [
  {
    path: "No Gemini key",
    behaviour:
      "The app runs every agent on its deterministic path. The trace labels the model as rules-v1 and the desk still routes the case.",
  },
  {
    path: "Model timeout",
    behaviour:
      "Each call is aborted at 9 seconds. One retry covers a transient 429 or 5xx, then the agent falls back.",
  },
  {
    path: "Pipeline budget",
    behaviour:
      "The route handler passes a 45-second deadline. An agent will not start a model call with less than 2.5 seconds left.",
  },
  {
    path: "Unreadable JSON",
    behaviour:
      "Every response is parsed with Zod. A shape mismatch is treated as a failure, never trusted partially.",
  },
  {
    path: "Wrong agency",
    behaviour:
      "The router can only choose from the known agency list and must match the category (or the general desk). A mismatch is corrected to the rules result.",
  },
  {
    path: "Browser disconnects",
    behaviour:
      "The stream stops receiving lines, but the pipeline finishes its database writes. The case remains on the dashboard.",
  },
  {
    path: "Spam or a test message",
    behaviour:
      "Verification rejects it early. Routing and follow-up are recorded as skipped steps so the trace explains the stop.",
  },
  {
    path: "Duplicate report",
    behaviour:
      "Dedupe links it to the original. Routing is skipped, no second work order is created, and the resident is told about the link.",
  },
] as const;

export default function ArchitecturePage() {
  return (
    <>
      <SiteHeader current="/architecture" />

      <main id="main" className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <p className="eyebrow">Architecture &amp; operating notes</p>
        <h1 className="mt-2 text-3xl leading-tight text-ink sm:text-4xl">
          A small, observable pipeline — not a black box
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-soft">
          CivicPulse takes one resident report and moves it through five narrow
          agents. Every step is a typed contract, every failure has a fallback,
          and every hand-off is written to a table the public case page can read.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/#report" className="btn btn-primary">
            Try the live desk
          </Link>
          <Link href="/console" className="btn btn-secondary">
            Open the console
          </Link>
          <a
            href="https://github.com/Benjamin-911"
            className="btn btn-ghost"
            rel="noreferrer"
          >
            GitHub
          </a>
        </div>

        <section className="mt-10 grid gap-3 sm:grid-cols-2">
          <div className="card p-4">
            <p className="eyebrow">Runtime</p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
              Next.js 16 App Router on Vercel. Server Components read the
              database directly; one client component handles the streaming
              submit form; one handles the console.
            </p>
          </div>
          <div className="card p-4">
            <p className="eyebrow">Model</p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
              Gemini Flash Lite through a server-only route. JSON response
              schema, 9-second call timeout, one retry, Zod validation. The key
              never reaches the browser.
            </p>
          </div>
          <div className="card p-4">
            <p className="eyebrow">Storage</p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
              libSQL: a local SQLite file in development, a free Turso database
              in production. Three tables — reports, steps, events.
            </p>
          </div>
          <div className="card p-4">
            <p className="eyebrow">Transport</p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
              Newline-delimited JSON streamed from a Route Handler. No
              WebSocket, no polling, no third-party queue, and the trace appears
              while the work happens.
            </p>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-2xl text-ink">The pipeline</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
            A report is created first, so the resident gets a public ID before
            any model call. Each agent then reads the current row, writes one
            immutable step, and the next agent continues from the updated row.
          </p>

          <ol className="mt-4 grid gap-2 sm:grid-cols-5">
            {AGENT_NAMES.map((name, index) => (
              <li key={name} className="card p-3">
                <p className="font-mono text-[10px] font-semibold text-muted">
                  0{index + 1}
                </p>
                <p className="mt-1 text-[13px] font-semibold text-ink">
                  {AGENT_LABELS[name]}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
                  {AGENT_BLURBS[name]}
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-3 overflow-x-auto whitespace-nowrap rounded-lg border border-line bg-surface-2 px-3 py-2 font-mono text-[10px] text-ink-soft">
            report → classification → duplicate decision → verdict → dispatch →
            response target
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-2xl text-ink">Agent contracts</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
            Each agent is an async function returning{" "}
            <code className="rounded bg-surface-2 px-1 py-0.5 text-[12px]">
              {"{ output, reasoning, confidence, model, status }"}
            </code>
            . The output type is fixed, so the pipeline cannot accidentally pass
            a free-form string into the next stage.
          </p>

          <div className="mt-4 overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[46rem] border-collapse text-left text-[12px]">
              <thead className="bg-surface-2 text-[10px] uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 font-semibold">Agent</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Input</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Output</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Deterministic path</th>
                </tr>
              </thead>
              <tbody>
                {CONTRACTS.map((contract) => (
                  <tr key={contract.agent} className="border-t border-line align-top">
                    <th scope="row" className="px-3 py-2 font-semibold text-ink">
                      {contract.agent}
                    </th>
                    <td className="px-3 py-2 text-ink-soft">{contract.input}</td>
                    <td className="px-3 py-2 text-ink-soft">{contract.output}</td>
                    <td className="px-3 py-2 text-ink-soft">{contract.fallback}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-2xl text-ink">Failure is a first-class state</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
            A civic report should not disappear because an API returned a 500.
            The model is never the only path through the desk.
          </p>

          <div className="mt-4 space-y-2">
            {FAILURES.map((failure) => (
              <div
                key={failure.path}
                className="grid gap-1 rounded-lg border border-line bg-surface px-3 py-2.5 sm:grid-cols-[11rem_1fr] sm:gap-3"
              >
                <p className="text-[12px] font-semibold text-ink">
                  {failure.path}
                </p>
                <p className="text-[12px] leading-relaxed text-ink-soft">
                  {failure.behaviour}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-2xl text-ink">Data model</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="card p-4">
              <p className="font-mono text-[11px] font-semibold text-primary">
                reports
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                Public ID, redacted text, summary, category, area, urgency,
                status, agency, duplicate link, due time, timestamps.
              </p>
            </div>
            <div className="card p-4">
              <p className="font-mono text-[11px] font-semibold text-primary">
                report_steps
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                Append-only trace: agent, status, reasoning, JSON input/output,
                confidence, duration, model, attempt.
              </p>
            </div>
            <div className="card p-4">
              <p className="font-mono text-[11px] font-semibold text-primary">
                report_events
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                The resident-facing timeline: created, status change, desk note
                and the message sent back to the resident.
              </p>
            </div>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-2xl text-ink">Privacy and public shapes</h2>
          <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-ink-soft">
            <li className="flex gap-2">
              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              Phone numbers and emails are extracted at intake, stored once with
              the case, and excluded from every public shape. The API maps rows
              through <code className="rounded bg-surface-2 px-1 py-0.5 text-[12px]">toPublicReport</code>{" "}
              before sending them.
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              The intake step writes the redacted text back to the report, so
              later agents and the public page never see the original contact
              details.
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              Case pages are <code className="rounded bg-surface-2 px-1 py-0.5 text-[12px]">noindex</code>{" "}
              and use a random six-character public ID, not a sequential row
              number.
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              The console is a separate surface with an HTTP-only access cookie.
              A real deployment would replace the shared code with agency SSO
              and per-role permissions.
            </li>
          </ul>
        </section>

        <section className="mt-10">
          <h2 className="text-2xl text-ink">Low-bandwidth decisions</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-line bg-surface px-4 py-3">
              <p className="text-[12px] font-semibold text-ink">Zero font bytes</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                System stacks only. A cheap Android already has Roboto and Noto;
                a webfont would add latency for no civic value.
              </p>
            </div>
            <div className="rounded-lg border border-line bg-surface px-4 py-3">
              <p className="text-[12px] font-semibold text-ink">Zero image bytes</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                The map texture is a CSS radial gradient. There is no hero
                photograph and no icon sprite to download.
              </p>
            </div>
            <div className="rounded-lg border border-line bg-surface px-4 py-3">
              <p className="text-[12px] font-semibold text-ink">Server-side work</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                Classification, SLAs and analytics run on the server. The phone
                receives text and one small trace stream.
              </p>
            </div>
            <div className="rounded-lg border border-line bg-surface px-4 py-3">
              <p className="text-[12px] font-semibold text-ink">Progressive trace</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                NDJSON flushes each step as it finishes, so the resident sees
                progress instead of waiting for one large response.
              </p>
            </div>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-2xl text-ink">What this prototype does not do</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[14px] leading-relaxed text-ink-soft">
            <li>
              The agency contact routes, phone numbers and response targets are
              modelled, not contractual. Real integrations would use each
              agency&apos;s official channel and a signed data-sharing agreement.
            </li>
            <li>
              Duplicate detection in deterministic mode is conservative: it
              catches near-identical wording, not every paraphrase. The model
              path widens that, but a human can still unlink a case.
            </li>
            <li>
              Rate limiting is per server instance. A multi-instance deployment
              should move the counter into the shared database or Redis.
            </li>
            <li>
              There is no resident account, so a resident cannot edit or close
              their own report yet. The public ID is the only handle.
            </li>
            <li>
              The demo is English-only. Krio and other local-language intake is a
              clear next step, not a shipped claim.
            </li>
          </ul>
        </section>

        <section className="mt-10">
          <h2 className="text-2xl text-ink">How it was checked</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
            Pure logic is unit-tested with Node&apos;s assert module: category
            inference, urgency, redaction, duplicate scoring, SLA maths,
            analytics and message construction. The production build and
            TypeScript check run in the same verification command.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg border border-line bg-surface-2 p-3 text-[11px] leading-relaxed text-ink-soft">
{`npm test
npm run typecheck
npm run build
npm run verify`}
          </pre>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">
            Local development uses a SQLite file under <code>.data/</code> and
            seeds the desk on first load. A Turso URL switches the same code to a
            hosted database.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-2xl text-ink">A short tour for judges</h2>
          <ol className="mt-3 space-y-2 text-[14px] leading-relaxed text-ink-soft">
            <li>
              <span className="font-semibold text-ink">1.</span> Submit the
              “Burst pipe” example and watch five steps stream in. Inspect the
              JSON for the dedupe candidates.
            </li>
            <li>
              <span className="font-semibold text-ink">2.</span> Submit the same
              example again. The dedupe agent links it to the first case and the
              route step is deliberately skipped.
            </li>
            <li>
              <span className="font-semibold text-ink">3.</span> Submit the spam
              example. Verification rejects it and the remaining steps are marked
              skipped.
            </li>
            <li>
              <span className="font-semibold text-ink">4.</span> Open the console
              with the demo code, start work on a case, then mark it resolved.
              The public case timeline updates.
            </li>
            <li>
              <span className="font-semibold text-ink">5.</span> Open the
              dashboard and the case page to see the same rows from a different
              angle.
            </li>
          </ol>
        </section>

        <div className="mt-10 flex flex-wrap gap-2">
          <Link href="/#report" className="btn btn-primary">
            Send a report
          </Link>
          <Link href="/dashboard" className="btn btn-secondary">
            See the dashboard
          </Link>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
