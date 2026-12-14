# CivicPulse — Devpost submission pack

Everything below is ready to paste into the Zyrelyx Global AI Hackathon form, plus
the script for the required 2–3 minute technical walkthrough.

**Deadline:** 31 Dec 2026, 8:45pm IST = **3:15pm Sierra Leone (GMT)**.
**Submit by:** 31 Dec, 12:00pm GMT — do not spend the last three hours fighting
Vercel.

---

## Submission fields

**Project name**
CivicPulse

**Tagline**
One report. Five agents. A civic case that does not disappear.

**Live demo**
https://civicpulse-ten-lilac.vercel.app — `/api/health` must report `"persistent": true`

**Public repo**
https://github.com/Benjamin-911/civicpulse

**Video**
`screenshots/walkthrough/civicpulse-walkthrough-final.webm` (2:35, captioned, voiceover) — upload to YouTube as Unlisted and paste the URL here. Script below.

**Built with**
Next.js, React, TypeScript, Tailwind CSS, Gemini Flash Lite, libSQL, Turso,
Vercel, Zod, Node.js

---

## Inspiration

I live in Freetown. When a pipe bursts, a drain blocks or a transformer starts
sparking, the report usually goes into a phone call, a Facebook group or a
WhatsApp forward. Three things happen next: nobody owns it, nobody can see it,
and nobody calls back. The same burst pipe gets reported by five neighbours, a
crew is sent twice to one junction and not at all to the next street.

The people closest to the problem are the best sensor a city has. The failure is
not that residents do not report. It is that reporting has no shape: no case ID,
no owner, no clock and no way to see what happened.

CivicPulse is the smallest honest fix I could build in the time I had: give one
messy message a case, a desk and a deadline, and show every step that got it
there.

## What it does

A resident opens the page — no account, no app install — and writes one message
in plain language. Five agents run in sequence:

1. **Intake** summarises the report, classifies it, sets urgency, asks for one
   missing detail when the message is too vague, and strips phone numbers and
   emails out of the text.
2. **Dedupe** compares it with up to 60 open cases. A near-identical report in
   the same area is linked to the original instead of creating a second
   dispatch.
3. **Verify** decides accept, review or reject, with reasons and a spam score.
   A rejected message stops the pipeline and records the remaining steps as
   skipped.
4. **Route** picks the desk that owns the category and writes a dispatch work
   order. A case that needs human review goes to the general desk.
5. **Follow-up** sets an urgency-adjusted response target and writes the
   resident a plain-language update with the public ID.

The trace streams to the browser as newline-delimited JSON, so each step appears
when it actually finishes. Every step stores its reasoning, JSON input/output,
confidence, duration, model label and whether it fell back.

The agency console is the human side: a filtered board, the dispatch order, the
full trace, and status actions that write to the same case the resident sees.

## How I built it

**Pipeline, not one prompt.** Each agent is an async function with a fixed output
type: `{ output, reasoning, confidence, model, status }`. The next agent can only
read the typed output — a free-form string cannot leak down the chain. The
pipeline is linear because a civic case should be explainable line by line, not
emergent.

**Failure is a first-class state.** Gemini Flash Lite is called with a JSON
response schema, a 9-second timeout and one retry. Every response is parsed with
Zod. If the key is missing, the call times out, the JSON is unreadable or the
45-second pipeline budget runs out, the agent falls back to deterministic rules
and the step says so. The case still reaches an agency. The model is never the
only road through the desk.

**Redaction before storage.** Intake extracts phone numbers and emails, stores
them once with the case, and writes the redacted text back to the row. Later
agents and every public page see only the redacted copy. `toPublicReport` /
`toPublicTrace` also strip the internal UUID and the contact field from every
browser-facing response.

**Storage that tells the truth.** libSQL with a local SQLite file in
development and Turso in production. Vercel's filesystem is read-only, so a
deployment without Turso falls back to an in-memory store seeded on first use —
and `/api/health` reports that the store is ephemeral rather than pretending.
The demo never quietly loses a case and blames the user.

**Built for the phone people actually own.** No webfonts, no images, no icon
sprite. System font stacks, a CSS-gradient map texture, server-side
classification and analytics. The submit page is a textarea, two selects and one
small stream. It is usable on a cheap Android on a slow connection.

**Demo data from the real pipeline.** The 11 seeded cases are not hand-written
mocks. They were produced by running the same five agents in deterministic mode
with a compressed clock, so every step, score and timeline entry is a real
output of the code being judged.

## Challenges

- **Making the fallback path as good as the happy path.** It is easy to write a
  deterministic branch as an afterthought. I wrote and tested the rules first,
  then treated the model as an enhancement, so the demo is honest with no API
  key at all.
- **Duplicates without a vector database.** With no embedding service in the
  budget, I combined token overlap with same-category, same-area and recency
  signals. It is conservative by design: a missed link is better than sending a
  crew to the wrong place.
- **Streaming that survives a closed tab.** The client can go away mid-trace;
  the server must still finish its writes. The route handler keeps the pipeline
  running and ignores a closed controller, so the case is on the dashboard even
  if the browser never saw the last line.
- **Low bandwidth is an architecture constraint, not a theme.** Every design
  decision — fonts, images, rendering, transport — had to survive a 2G
  connection on a low-end device.

## Accomplishments

- A working five-agent desk with a live streamed trace, a public case page, an
  agency console and a dashboard, all reading the same three tables.
- A demo that runs with **zero API keys** and still routes, links duplicates,
  rejects spam and asks for missing detail.
- 24 pure-logic and agent checks (`npm test`), plus TypeScript, ESLint and a
  production build in `npm run verify`.
- No contact PII or internal report IDs in any browser-facing response — verified
  against the rendered pages and the live API, not just the types.

## What I learned

- Typed contracts between agents matter more than prompt cleverness. Most of
  the reliability came from what an agent was *allowed to return*.
- A visible failure is a feature. Judges and residents trust a trace that says
  "rules fallback" more than one that hides a 500.
- Honest infrastructure beats a fake demo. Reporting ephemeral storage on
  `/api/health` turned a limitation into a design decision I can defend.

## What's next

- Krio and local-language intake, with the resident choosing the language.
- Resident accounts (or a lightweight code) so a person can reopen, add detail
  or close their own case.
- Real agency integrations: signed webhooks or email-to-ticket per desk, with a
  proper audit log.
- Production auth for the console: agency SSO and per-role permissions instead
  of a shared code.
- A shared rate-limit and queue store for multi-instance deployments.

## Built with

`next.js` `react` `typescript` `tailwindcss` `gemini` `google-gemini`
`libsql` `turso` `vercel` `zod` `node.js`

---

## Technical walkthrough video (2–3 minutes)

**Recorded version:** `screenshots/walkthrough/civicpulse-walkthrough-final.webm`
(2:35, 1280×720, captioned, with voiceover). It drives the real app: a live
trace, a linked duplicate, a rejected spam case, the console note/status flow,
the dashboard and the architecture page. Upload it to YouTube as **Unlisted**
and paste the link into Devpost.

### What the narration says

### 0:03–0:32 · The problem, and the smallest honest fix

**Screen:** title card, then the home page.

> "In Freetown, a complaint usually goes into a phone call or a WhatsApp group.
> It gets no owner, no clock and no public record. So the same burst pipe is
> reported five times, and nobody knows what happened. CivicPulse turns one
> plain message into a routed, tracked case: every report gets an ID and a clock,
> and a human stays in the loop."

### 0:32–0:59 · One report, five agents

**Screen:** the report form, then the trace streaming step by step.

> "I paste one report and send it. These five steps stream from the server as
> each agent finishes — not staged afterwards. Intake classifies it and strips
> the phone number. Dedupe checks open cases. Verify accepts it. Route picks the
> Waste and Sanitation desk and writes a work order. Follow-up sets the response
> target and writes the resident a message."

### 0:59–1:19 · The case file, then the duplicate

**Screen:** the new public case page, then the linked duplicate.

> "Every case gets a public ID, an owning agency, a response target and a full
> timeline. This is the duplicate: dedupe linked it to the original, so the
> agency is not asked twice — but the resident still gets their own ID and a
> visible history."

### 1:19–1:35 · Spam stops at verification

**Screen:** the rejected submission with its skipped steps.

> "Spam stops at verification. Routing and follow-up are recorded as skipped, not
> silently faked — the trace explains exactly why the pipeline stopped, and
> nothing is dispatched."

### 1:35–1:52 · The agency console

**Screen:** sign in with `civicpulse-demo`, read a case, add a note, start work.

> "This is the human side. The desk signs in with the demo code, reads the
> dispatch order and the full trace, then leaves a note and moves the case
> forward. The model never closes a case on its own — people decide."

### 1:52–2:18 · Dashboard and architecture

**Screen:** `/dashboard`, then `/architecture`.

> "The dashboard reads the same rows differently: volume, backlog, response
> targets, duplicates. Under the hood, five narrow agents, each with a typed
> contract and a deterministic fallback. Gemini adds judgment — if a call fails,
> the rules still route the case. It runs on Turso, with honest persistence
> reporting."

### 2:18–2:35 · Close

**Screen:** closing card with the live URL and repo.

> "Built for a cheap Android on a slow connection: no account, no install, no
> webfonts, no images. One report, five agents, and a case that does not
> disappear."

---

## Screenshot / gallery checklist

Fresh 1280×720 captures are in `screenshots/` (gitignored). Upload them in this
order and use the caption beside each one:

| File | Devpost caption |
| --- | --- |
| `01-home.png` | CivicPulse turns one plain-language report into a tracked civic case for Freetown. |
| `02-trace-complete.png` | The five-agent trace streams live: intake, dedupe, verify, route and follow-up. |
| `03-case.png` | Every case gets a public ID, an owning agency, a response target and a timeline. |
| `04-duplicate.png` | Duplicate reports are linked to the original case instead of creating a second dispatch. |
| `05-rejected.png` | Spam is rejected at verification; the remaining steps are recorded as skipped. |
| `06-console.png` | The agency console shows the dispatch order, the full trace and status actions. |
| `07-dashboard.png` | The dashboard reads the same rows: volume, backlog, response targets and duplicates. |
| `08-architecture.png` | Five typed agents, one deterministic fallback each, and a model that is never the only path. |
| `09-phone.png` | Built for a cheap Android on 2G: no account, no install, no images, no webfonts. |

## Pre-submit checklist

- [x] Repo is public and MIT licensed.
- [x] `README.md` live URL replaced.
- [x] Vercel env: `GEMINI_API_KEY`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`,
      `NEXT_PUBLIC_SITE_URL` (leave `CONSOLE_CODE` unset so judges see the demo
      code on the sign-in page).
- [x] `/api/health` shows `"persistent": true` (Turso, 13 cases).
- [x] Home, `/console`, `/dashboard`, `/architecture`, one `/reports/CP-xxxxxx`
      all load on the live URL.
- [x] Console sign-in works; status and note actions persist in Turso.
- [ ] Video is 2–3 minutes, public/unlisted, and plays without login.
      (Recorded: 2:35 with voiceover. Upload
      `screenshots/walkthrough/civicpulse-walkthrough-final.webm`.)
- [ ] Devpost gallery captions are sentences, not filenames.
- [x] Anchor remains live and untouched throughout judging.
