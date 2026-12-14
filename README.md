# CivicPulse

**One report. Five agents. A civic case that does not disappear.**

CivicPulse is a civic reporting desk for Freetown, Sierra Leone. A resident
writes one plain-language message about a burst pipe, a blocked drain or a
sparking transformer. Five narrow AI agents classify it, check it against open
cases, verify that it is a real report, route it to the desk that owns the
problem, and set a response target — while the resident watches each hand-off
appear live.

Built for the [Zyrelyx Global AI Hackathon 2026](https://zyrelyx-global-ai-hackathon.devpost.com/)
by Bernard Gamanga, solo, in Freetown.

- **Live app:** https://civicpulse-ten-lilac.vercel.app
- **Repo:** `https://github.com/Benjamin-911/civicpulse`
- **Walkthrough (2:36):** https://youtu.be/2bXHh73_wVU
- **Console demo code:** `civicpulse-demo`

## Why this exists

In Freetown, a civic complaint usually travels through a phone call, a
Facebook group or a WhatsApp forward. Three things go wrong:

1. **Nothing is a case.** There is no public ID, no owner, no clock and no
   shared view. A report can vanish without anyone deciding that it should.
2. **The same issue is reported five times.** Crews are sent twice to one burst
   pipe and not at all to the next street.
3. **Residents stop reporting.** When nothing comes back, the rational move is
   to give up. The desk loses its best sensor: the people who live there.

CivicPulse is an attempt at the smallest honest fix: make the pipeline visible,
give every report an ID and a clock, and keep a human in the loop.

## What it does

| Agent | Job | Deterministic fallback |
| --- | --- | --- |
| **Intake** | Summarises the text, picks a category, area, urgency, asks for one missing detail, removes phone numbers and emails | Keyword rules, first-sentence summary, regex redaction |
| **Dedupe** | Compares the new report with up to 60 open cases and links the same issue | Weighted token overlap + same category + same area + recency |
| **Verify** | Decides accept / review / reject, with reasons and a spam score | Spam phrases, caps ratio, repeated characters, length |
| **Route** | Chooses a desk and writes a dispatch work order | Specialist desk lookup, general desk when review is needed |
| **Follow-up** | Sets an urgency-adjusted response target and writes the resident a plain-language update | SLA maths and a templated message |

The pipeline is linear and deliberate. Each agent has a typed output and one
deterministic path. If the model is unavailable, slow or returns bad JSON, the
step is recorded as a fallback and the case still reaches an agency. A rejected
report records routing and follow-up as **skipped**, so the trace explains the
stop instead of pretending the work happened.

## Try it

1. Open the live app and press one of the example chips (**Burst pipe** is the
   best first run). Submit it and watch five steps stream in.
2. Submit the same example again. Dedupe links it to the first case; the route
   step is skipped and no second work order is created.
3. Submit the spam example. Verification rejects it; the trace stops honestly.
4. Open **Agency console** and sign in with `civicpulse-demo`. Start work on a
   case, leave a note, or mark it resolved. The public case page updates.
5. Open **Dashboard** to see intake, status mix, desk load and the latest
   timeline entries from the same tables.

## Stack

- **Next.js 16.5.1** App Router, React 19, TypeScript, Tailwind CSS 4
- **Gemini Flash Lite** via a server-only helper (`src/lib/llm.ts`), JSON
  response schema, 9-second call timeout, one retry, Zod validation
- **libSQL** (`@libsql/client`) — SQLite file locally, Turso in production
- **NDJSON over `fetch`** — one streamed line per pipeline event, no WebSocket
  and no polling
- **No auth provider, no webfont, no image downloads** — system fonts only, and
  the map texture is a CSS gradient

## Run locally

Requires Node 20.9+.

```bash
npm install
cp .env.example .env.local   # optional; the app runs with an empty file
npm run dev
```

Open <http://localhost:3000>. The first request seeds 11 demo cases into
`.data/civicpulse.db`. Nothing is sent to a model unless `GEMINI_API_KEY` is
set.

Useful commands:

```bash
npm test        # 24 pure-logic and agent checks, no network
npm run lint    # ESLint
npm run typecheck
npm run build
npm run verify  # test + typecheck + production build
npm run seed    # seed the demo desk if it is empty
npx tsx scripts/seed.ts --reset   # replace the demo data
```

## API

| Route | Purpose |
| --- | --- |
| `POST /api/reports` | Run the pipeline and stream events as NDJSON |
| `GET /api/reports` | Public feed; filters `status`, `category`, `agency`, `open`, `limit` |
| `GET /api/reports/:publicId` | One case with steps, events and linked duplicate |
| `POST /api/reports/:publicId/status` | Console only: `routed`, `in_progress`, `resolved` + optional note |
| `POST /api/reports/:publicId/notes` | Console only: append a desk note |
| `POST /api/console/session` | Exchange the access code for an HTTP-only cookie (`DELETE` signs out) |
| `GET /api/analytics` | Counts, median route time, category and status buckets |
| `GET /api/health` | Storage mode, model label, report count, key presence |

Every browser-facing response is mapped through `src/lib/public.ts`, which
removes the internal UUID and the stored contact field. The intake step writes
the redacted text back to the row, so later agents never see the original
contact details either.

## Data model

Three tables, created on first use:

- `reports` — public ID, redacted text, summary, category, area, urgency,
  status, agency, duplicate link, due time, timestamps, contact (server only)
- `report_steps` — append-only agent trace: agent, status, reasoning, JSON
  input/output, confidence, duration, model, attempt
- `report_events` — the resident-facing timeline: created, status change, desk
  note, message sent back to the resident

## Storage modes

| Mode | When | Behaviour |
| --- | --- | --- |
| `file` | Local dev, no Turso URL | SQLite under `.data/`, seeded on first load |
| `turso` | `TURSO_DATABASE_URL` set | Persistent hosted libSQL |
| `memory` | Vercel without Turso, or `CIVICPULSE_MEMORY_DB=1` | In-process store, seeded on first use, **resets on a cold start** |

`/api/health` always reports which mode is active, so the demo never pretends
to be persistent when it is not. For a judge-proof deployment, set a free Turso
database and token.

## Privacy and safety

- Phone numbers and emails are extracted at intake and excluded from every
  public shape; the public case page only ever renders redacted text.
- Case pages are `noindex` and use a random six-character public ID, not a
  sequential row number.
- The console is a separate surface with an HTTP-only cookie. The shared code is
  a prototype gate, not production auth.
- Agents propose; people decide. A vague or sensitive report goes to review
  instead of being auto-closed.
- Status changes are written by a human in the console. The model never closes
  a case on its own.
- Submissions are rate limited to 8 per 10 minutes per IP; console sign-in to 6
  attempts per 10 minutes.

## Honest limits

- Agency names are real, but contact routes and response targets are
  illustrative, not contractual. A real deployment needs each agency's official
  channel and a data-sharing agreement.
- Deterministic duplicate detection is conservative: it catches near-identical
  wording, not every paraphrase. The model path widens that; a human can unlink.
- Rate limiting is per server instance. Multi-instance deployments should move
  the counter into the database or Redis.
- There is no resident account, so a resident cannot edit or close their own
  report. The public ID is the only handle.
- English only. Krio and other local-language intake is a clear next step, not
  a shipped claim.
- This is a prototype, not an emergency channel.

## Deploy

1. Push the repo and import it into Vercel (framework preset: Next.js).
2. Add `GEMINI_API_KEY` (optional) and `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN`
   (recommended), plus `NEXT_PUBLIC_SITE_URL` set to the deployment URL.
3. Deploy, open `/api/health`, and confirm `storage` is `turso` and
   `persistent` is `true`.
4. Optionally set `CONSOLE_CODE` to a private value; otherwise the demo code is
   `civicpulse-demo` and is shown on the sign-in screen for judges.

No build step beyond `next build`; no background workers or cron jobs.

## License

MIT © 2026 Bernard Gamanga. See [LICENSE](LICENSE).
