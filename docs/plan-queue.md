# Plan queue — the end-to-end loop

This file drives the work. A scheduled run reads it, takes the **first unchecked
item**, does it with sub-agents, ticks the box, commits and pushes. When a whole
volume's items are ticked, the volume is assembled into its PDF and merged to
`main`.

Work happens on the long-lived branch `volumes/end-to-end`. Code changes that
touch the game itself still go through a PR to `main` (CI gates them); documents
accumulate on the branch.

## The order, and why

**Build first, write from what was built.** A volume written before the code
describes a game that does not exist and is rewritten the moment the district
lands.

1. Code items first — they are the game growing.
2. Then the two volumes that are *inputs* to the next district: Volume 4
   (systems and tuning) and Volume 5 (art and audio).
3. Then Volume 3 (narrative) — the notes and panels are written per district as
   each one ships, so the strings have stopped moving.
4. Then the reference volumes — Volume 6, 7, 8, 9, 10 — which describe a game
   that has actually grown.

## The loop runs on completion

The queue is chained, not ticked on a clock: **when a sub-agent's result
arrives, the same turn verifies it, merges it, ticks the box and starts the
next item immediately** — no waiting for the next schedule.

The scheduled task is a watchdog, not the driver. It fires every two hours and
only does something when the chain has stalled (a result never arrived, an
agent failed, a run was cut short): it takes the first unchecked item and
restarts the chain from there. If the chain is healthy it says so in one line
and stops.

## How an item is done

1. Branch from `volumes/end-to-end` for the item, or commit straight to it for docs.
2. Hand the item to one to three background sub-agents. Every brief says:
   clone the repo, **create the branch and push within the first few minutes**,
   commit and push after every passing step, never end with uncommitted work,
   do not run `npm run test:browser` and take no screenshots (this sandbox
   renders at about 0.4 fps), do not merge PRs.
3. Verify: `npm run build` then `npm test` (run the build first — one SEO case
   reads `dist/`), `npm run check:budget` if source changed.
4. Tick the box here, commit, push, report one line: what was done, what is next.

Acceptance for every document item: the file exists under `docs/volumes/`,
every claim is true to the repo (no invented numbers — read the code), and
unknowns are written "not stated" rather than guessed.

Acceptance for every code item: it builds, `npm test` passes, the budget check
passes, and the behaviour can be seen in the game.

---

## Code work — PRs to main

- [x] **C2 District: Lamplighter's Lane** — the first district from Volume 2
      (Ring 3, wedge 4, θ 180–225°): the Wick Rule — oil as currency, lamps
      plantable, shadow volumes that advance when the light runs out. The lamp
      system already exists in the game (src/game/lamps.js), so this reuses a
      mechanic the player has met. Chapter: Volume 2, Chapter 1
      (docs/volumes or the Volume 2 PDF). Acceptance: walking out to wedge 4
      shows the lane, planting a lamp pushes the dark back, and the oil counter
      is visible.
- [x] **C1 Deterministic run replay** — seed + input log reproduces a run,
      addressable by URL. Touches loop.js, state.js, controls.js.

## Volume 4 — Systems and Balance (~110 pp) — an input for the next district

- [x] **V4.1 The six powers** — jump, dash, repulsor blast, portal hop, car
      boost, the gate: rule, numbers from the code, feel spec, acceptance test.
      `docs/volumes/v4-1-the-six-powers.md`.
- [x] **V4.2 The sentinel and the storm chaser** — phases, health, damage
      numbers, spawn and safe-zone rules, tuning tables.
      `docs/volumes/v4-2-the-sentinel-and-the-storm-chaser.md`.
- [x] **V4.3 The ghost and the time-trial** — recording rate, save shape,
      replay rules, the ghost-as-guide idea.
      `docs/volumes/v4-3-the-ghost-and-the-time-trial.md`.
- [x] **V4.4 Collectibles and the economy of time** — stones, notes, lamps,
      what a minute of play should buy, the session-shape table.

## Volume 5 — The Art and Audio Bible (~100 pp) — an input for the next district

- [x] **V5.1 Palette, materials and lighting** — the real values from
      src/style.css and the material code; the three rules of the world.
      `docs/volumes/v5-1-palette-materials-and-lighting.md`.
- [x] **V5.2 The asset pipeline** — every file under public/ with licence,
      the triangle/KB budgets, the 60-second model checklist.
- [x] **V5.3 VFX priority list** — what exists (from src/world/effects.js,
      dust.js, shafts.js, weather.js) and what to add, ranked with costs.
      `docs/volumes/v5-3-vfx-priority-list.md`.
- [x] **V5.4 Sound: what plays today** — the generated wavs, the recipes for
      the drone, the tick, the rain, the thunder, the splash; audio
      accessibility rules.

## Volume 3 — The Narrative Bible (~90 pp) — after the districts

- [ ] **V3.1 String inventory** — `docs/volumes/v3-strings.md`: every
      player-visible string in the game (index.html, src/config.js STATIONS,
      src/content.js NOTES, loading lines, prompts, errors, help panel, Read
      mode), with file and line. A small script under `scripts/` that greps
      them, so the list can be regenerated.
- [ ] **V3.2 The eight lore notes** — final text, the lore-card fields
      (title, date, hook, three facts, one cost, link — "not stated" where the
      owner must confirm), and the reading order in the world.
- [ ] **V3.3 Station panels and Read mode** — the six surfaces in full: About,
      Projects, Skills, Contact, the Read-the-CV overlay, the help panel; with
      the plain-voice rewrite for each.
- [ ] **V3.4 Voice guide and banned phrases** — the rules of the voice
      (plain, specific, dated, no superlatives), a banned-phrase list with
      replacements, and five worked before/after examples.
- [ ] **V3.5 Loading lines, prompts and errors** — every transient string:
      loader beats, the prompt line, the objective pill, the note panel, the
      victory text, the error fallbacks.

## Volume 6 — The Engineering Reference (~120 pp)

- [ ] **V6.1 The module map and the API of every createX factory** — read
      every src module header and list the exports and the deps.
- [ ] **V6.2 Testing patterns and the CI pipeline** — the fake-deps pattern,
      the smoke test, the budget check, the test-count guard.
- [ ] **V6.3 Performance budget and profiling** — from docs/perf.md, made a
      reference chapter.
- [ ] **V6.4 Release runbook and maintenance calendar** — v* tag to Vercel,
      the token expiry, the monthly checklist.

## Volume 7 — Research and References (~80 pp)

- [ ] **V7.1 The comparables** — the games and sites studied in Volume 1, with
      what was taken and what was rejected.
- [ ] **V7.2 The sources** — every number the plan cites, with its source.

## Volume 8 — Playtest and Metrics Log (~70 pp)

- [ ] **V8.1 The protocols** — the 5-tester script (from docs/playtest.md),
      the stopwatch marks, the three questions.
- [ ] **V8.2 The ledger** — a template that records every change made for
      "fun" with a before and an after (empty rows until a playtest happens).

## Volume 9 — The 2027 Season Log (~120 pp)

- [ ] **V9.1 The eight season plans** — season by season: goal, district,
      powers, boss, notes, acceptance test, hours.

## Volume 10 — Appendices (~60 pp)

- [ ] **V10.1 Templates** — lore card, district brief, season retro, bug
      report, playtest script.
- [ ] **V10.2 Glossary and index** — every named idea in the plan.

## Blocked on the owner

- [ ] **B1 The 20-second capture** — needs a real GPU and a recorder; the shot
      list is in docs/launch.md.
- [ ] **B2 Real dates and links for the seven projects** — the lore cards say
      "not stated" until these arrive.
- [ ] **B3 The 5-tester playtest** — five real people, the script in
      docs/playtest.md.
