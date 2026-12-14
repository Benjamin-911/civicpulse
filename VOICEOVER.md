# CivicPulse voiceover — record these 7 lines

The video is already cut (2:35). You read **7 short paragraphs** and I place each
one at the right moment, trim the edges and level the volume. You do not need to
hit an exact length — anything from the rough time upward is fine.

**Status: recorded and mixed.** The final video is
`screenshots/walkthrough/civicpulse-walkthrough-final.webm` (2:35, voiceover).

## How to record

1. Start menu → **Voice Recorder**.
2. Quiet room, door closed, fans off. Mic about a hand's width from your mouth.
3. Record **one paragraph at a time**. Press record, wait a second, read, stop.
4. Save/copy the 7 files into:

   ```
   C:\Users\ANGEL MABORNEH\civicpulse\screenshots\walkthrough\voice\full\
   ```

   Name them so each file **starts with its number**: `1`, `2`, `3`, `4`, `5`,
   `6`, `7`. (`1.m4a` and `1.m4a.mp4` both work.)

Read slightly slower than feels natural. Pause at the commas. Do not add music.
If you stumble, stop and redo that one paragraph — nothing else is affected.

---

## 1 · about 24 seconds

> In Freetown, a complaint usually goes into a phone call or a WhatsApp group. It
> gets no owner, no clock and no public record. So the same burst pipe is
> reported five times, and nobody knows what happened. CivicPulse turns one
> plain message into a routed, tracked case: every report gets an ID and a clock,
> and a human stays in the loop.

## 2 · about 20 seconds

> I paste one report and send it. These five steps stream from the server as each
> agent finishes — not staged afterwards. Intake classifies it and strips the
> phone number. Dedupe checks open cases. Verify accepts it. Route picks the
> Waste and Sanitation desk and writes a work order. Follow-up sets the response
> target and writes the resident a message.

## 3 · about 17 seconds

> Every case gets a public ID, an owning agency, a response target and a full
> timeline. This is the duplicate: dedupe linked it to the original, so the
> agency is not asked twice — but the resident still gets their own ID and a
> visible history.

## 4 · about 11 seconds

> Spam stops at verification. Routing and follow-up are recorded as skipped, not
> silently faked — the trace explains exactly why the pipeline stopped, and
> nothing is dispatched.

## 5 · about 15 seconds

> This is the human side. The desk signs in with the demo code, reads the
> dispatch order and the full trace, then leaves a note and moves the case
> forward. The model never closes a case on its own — people decide.

## 6 · about 19 seconds

> The dashboard reads the same rows differently: volume, backlog, response
> targets, duplicates. Under the hood, five narrow agents, each with a typed
> contract and a deterministic fallback. Gemini adds judgment — if a call fails,
> the rules still route the case. It runs on Turso, with honest persistence
> reporting.

## 7 · about 11 seconds

> Built for a cheap Android on a slow connection: no account, no install, no
> webfonts, no images. One report, five agents, and a case that does not
> disappear.

---

## How it was mixed

| Clip | Lands at | Recorded | Fitted |
| --- | --- | --- | --- |
| 1 | 0:03 | 29.6 s | 28.6 s |
| 2 | 0:32 | 30.4 s | 27.2 s |
| 3 | 0:59 | 21.7 s | 19.8 s |
| 4 | 1:19 | 15.9 s | 15.6 s |
| 5 | 1:35 | 17.6 s | 16.8 s |
| 6 | 1:52 | 28.5 s | 26.3 s |
| 7 | 2:18 | 15.3 s | 14.8 s |

Each clip was trimmed of dead air, high-passed, normalised to −16 LUFS, and
fitted to its window with a speed change of at most 1.11× (pitch preserved), so
nothing sounds rushed. The closing card was held eight seconds longer than the
original cut to give the last two sections room; the picture is otherwise
frame-identical to the screencast. Narration runs from 0:03 to 2:33 with no gap
longer than a breath.
