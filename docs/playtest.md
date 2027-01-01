# Playtest — the first minute

Milestone M6's acceptance test: **4 of 5 testers reach the first goal inside
60 seconds, with no instruction.**

This is the protocol. It has not been run yet — nobody in this repo can sit a
tester down — so the results table at the bottom is empty and waiting.

The **first goal** is the first lore note collected: the `NOTES` counter ticks
to `1 / 8`, the note panel appears, and the objective pill changes from
`Find the glowing note` to `Collect the six stones`. That is what T4 measures.

---

## Setup

- A tester who has never seen the game. Not a friend who has watched you work
  on it — if they have, say so in the notes column and do not count them.
- A clean browser profile (no saved progress, no `?read` in the URL, no
  bookmarks, no history), one window, no other tabs.
- Sound on, at a normal volume. No dev tools, no console.
- The facilitator sits beside or behind the tester. **The facilitator does not
  touch the mouse or keyboard, and does not answer any question about the game
  until the stopwatch has stopped.**
- A stopwatch that reads to 0.1 s, and a pen for the table below.
- Note the date and hour of the run: the plaza layout is seeded from the date
  and hour (`src/config.js` `worldSeed`), so two runs an hour apart are not the
  same map.

## The script

Read this out loud, once, word for word. Nothing else is said before the run.

> "Thanks for helping. This is a small 3D thing in a browser. I'd like you to
> try it for a minute the way you'd try any link someone sent you — no
> instructions from me, and there are no wrong moves. I'm timing, but the time
> is not about you. Talk out loud if you feel like it, and stop whenever you
> want. Ready?"

Then: open a blank tab, hand over the keyboard, and when the tester says they
are ready, say **"Go."**

Do not add: "click the button", "you can read the CV instead", "use WASD", or
anything about notes, stones, markers or stations.

## The stopwatch — T1 to T5

Press start at the moment you say **"Go."** Write down the stopwatch reading at
each of these five moments. The tester's own first move is what you are timing,
so record what actually happens, not what the game intended.

| Mark | The moment | What you should see on screen |
|------|-----------|-------------------------------|
| **T1** | The URL is opened / "Go" is said. Start the stopwatch. | The loader: `DOOMSDAY`, `Waking the ruins…`, a progress bar |
| **T2** | The tester's first click or tap on the start screen — either button, or a scroll first | `Click to enter` / `Read the CV` on the start card |
| **T3** | The tester has control of the character: the start card is gone and the HUD is up | `Find the glowing note` at the top, the `▲` marker, the key hint along the bottom |
| **T4** | **The first goal** — the first note is collected | A cyan burst, a panel with a project name, `NOTES 1 / 8`, and the pill changing to `Collect the six stones` |
| **T5** | The first station panel is opened (or the 60 s mark, whichever comes first) | `Press E — About` (or `Projects` / `Skills` / `Contact`) has been pressed and the panel is open |

Notes on the marks:

- **T1 is the start of the run**, so the loader's own time counts against the 60
  seconds. That is deliberate — a stranger waits for it.
- If the tester opens **Read the CV** at T2, stop timing the 3D run, write
  `READ` in the notes column, and still ask the three questions. Do not count
  that run towards the 4-of-5.
- If the tester has not reached the first note by 60.0 s, write `—` for T4 and
  stop the stopwatch. Do not help them. Let them keep trying for a few more
  seconds so they are not left staring at a screen they cannot solve, then end
  the run.
- **T4 − T1 is the number that decides M6.** T5 is recorded as a signal for the
  next milestone, not as a pass condition.

## The three questions

Ask these after the stopwatch has stopped, in this order, **exactly as written**.
Do not rephrase, do not add a follow-up before they have answered, and do not
correct their answer — "yes, it's a portfolio" is not what you are measuring.
Write their answer down in their own words, or as close to them as you can.

1. **"In one sentence, what is this?"**
2. **"What did you think you were supposed to do first?"**
3. **"What was the first thing that confused you?"**

Only after all three: you may explain the game and thank them.

## The results table

One row per tester. Copy the header and the empty rows for each run.

| Tester | Date / hour | T1 | T2 | T3 | T4 (first goal) | T5 (first station) | **T4 − T1** | ≤ 60 s? | Q1 — what is this? | Q2 — what to do first? | Q3 — first confusion | Notes |
|--------|-------------|----|----|----|-----------------|--------------------|-------------|---------|--------------------|-------------------------|----------------------|-------|
| P1 |  | 0.0 s |  |  |  |  |  | ☐ |  |  |  |  |
| P2 |  | 0.0 s |  |  |  |  |  | ☐ |  |  |  |  |
| P3 |  | 0.0 s |  |  |  |  |  | ☐ |  |  |  |  |
| P4 |  | 0.0 s |  |  |  |  |  | ☐ |  |  |  |  |
| P5 |  | 0.0 s |  |  |  |  |  | ☐ |  |  |  |  |

### Summary

| Measure | Value |
|---------|-------|
| Testers run | 0 of 5 |
| Reached the first goal inside 60 s | 0 |
| Median T4 − T1 | — |
| Slowest of the five | — |
| Opened Read mode instead | 0 |
| **M6 verdict (4 of 5)** | **not run** |

### How to read it

- **Pass** — four or more of the five rows are ticked in the `≤ 60 s?` column,
  and Q1 answers describe the thing as a portfolio/CV of some kind (a stranger
  should be able to say what it is after a minute).
- **Fail, but useful** — the count is under four. The Q2 answers are the fix
  list: if three testers say "I didn't know what to do", the objective copy is
  still not doing its job; if they say "I was looking for the stones", the
  marker and the pill are disagreeing again.
- **Anything where T3 is far from T2** (the tester sat on the start screen)
  points at the start card, not at the game.
