# Recording the CivicPulse walkthrough

Target: **2:30**, hard limit 3:00. One take is fine. No editing needed except
trimming the first and last second.

## Before you press record

1. **Deploy first.** Record the live URL, not localhost. Open `/api/health` and
   confirm `"persistent": true` and `"reports"` is at least 11.
2. **Clean the demo data.** With Turso env vars in `.env.local`, run:
   `npx tsx scripts/seed.ts --reset`. This rebuilds the 11 cases on the live database.
   Do this the same hour you record, so timestamps read sensibly.
3. **Open these tabs, in this order**, and leave them there:
   - `https://<your-domain>/`
   - `https://<your-domain>/architecture`
   - `https://<your-domain>/console`
4. **Window:** 1280×720 or larger, browser zoom 100%, bookmarks bar hidden
   (`Ctrl+Shift+B`). Close Slack, WhatsApp, and notifications.
5. **Sign in to the console** before recording, so the board is visible and you
   don't type the code on camera.
6. **Sound:** phone earbuds are fine. Record in a quiet room, one metre from the
   mic. Do a 10-second test and listen back.
7. **Screen recorder:** OBS (free) or Windows `Win+G`. 30 fps is enough.
8. **Have this page open on your phone** for the script, or print it.

Tip: the form needs at least 20 characters. Paste the prepared text instead of
typing on camera — typing looks slow and invites mistakes.

**Prepared report to paste:**

> The drain in front of the mosque on Sanders Street has been blocked for three
> days. Dirty water is standing next to the school gate and the children have to
> walk through it.

Area: **Central**. Category: **Waste & sanitation**.

---

## The script

### 0:00 – 0:20 · Problem (home page, top)

> "In Freetown, a civic complaint usually goes into a phone call or a WhatsApp
> group. It gets no owner, no clock, and no public record — so the same burst
> pipe is reported five times and nobody knows what happened. CivicPulse turns
> one message into a routed, tracked case."

### 0:20 – 1:00 · Live pipeline (paste the report, submit)

Start talking, then submit. Do not narrate every click.

> "I paste one report and send it. These five steps are not an animation — each
> line is streamed from the server as the agent finishes. Intake classifies it as
> waste, sets critical urgency because children are walking through it, and
> removes any phone number from the text. Dedupe compares it with every open
> case. Verify accepts it. Route picks the Waste and Sanitation desk and writes a
> work order. Follow-up sets a 24-hour response target and writes the resident a
> message with the case ID."

**Click** "Inspect input & output" on the dedupe step.

> "Every step stores its input, output, confidence, duration and model, so the
> decision is auditable rather than a black box."

### 1:00 – 1:25 · Duplicate handling (open the linked case)

Click **Open the case file**, scroll to the yellow "Linked to an earlier case"
box.

> "This is the duplicate case page. Dedupe linked it to the original, so the
> agency is not asked twice — but the resident still gets their own ID and a
> timeline. That is the difference between a report and a case."

### 1:25 – 1:45 · Rejection (back to home, submit the spam sample)

Paste: `BUY NOW!!! FREE MONEY!!! Click here to claim your prize!!!` — area
Central.

> "Spam stops at verification. Routing and follow-up are recorded as skipped, not
> silently faked. The trace explains the stop."

### 1:45 – 2:15 · Console (console tab, pick an open case)

Click a case, click **Start work**, type a short note, click **Mark resolved**.

> "This is the human side. The desk sees the work order and the full trace, then
> moves the case forward. That writes to the same event table the public page
> reads, so the resident's timeline updates immediately. The model never closes a
> case on its own — people decide."

### 2:15 – 2:40 · Architecture and failure (architecture tab, then `/api/health`)

> "Five agents, five typed contracts, one deterministic path each. Gemini is
> called with a JSON schema, a nine-second timeout and one retry, and every
> response is validated with Zod. If the key is missing, the call times out, or
> the JSON is unreadable, the agent falls back and the step says so — the case
> still reaches a desk. Storage is libSQL: a local file in development, Turso in
> production, and health reports whether the store is persistent instead of
> pretending."

### 2:40 – 2:55 · Close (dashboard tab)

> "It is built for a cheap Android on a slow connection: no account, no install,
> no webfonts, no images. Twenty-four logic tests, a strict typecheck and a
> production build all pass. Next is Krio intake and real agency integrations.
> CivicPulse — one report, five agents, and a case that does not disappear."

Stop recording.

---

## Upload

1. YouTube → **Unlisted** is enough, or public if you prefer.
2. Title: `CivicPulse — Zyrelyx Global AI Hackathon 2026 walkthrough`.
3. Paste the link into Devpost. Check it plays in a private window.
4. Do not re-upload after the deadline.

## If something goes wrong on camera

- **Trace stalls:** wait up to 15 seconds; the deterministic path finishes. If it
  dies, reload and submit again — the first case is still saved.
- **Wrong category:** that is a legitimate demo moment. Say "the resident chose
  waste and the agent kept that choice" and carry on.
- **Console says session expired:** sign in again before the next take.
- **You fluff a line:** keep going. Judges score clarity, not polish.
