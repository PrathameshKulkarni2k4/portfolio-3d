# Content audit — milestone M5, "content at volume"

The milestone's binary acceptance test is:

> every note and lamp placed and readable; no console errors in a full run;
> every asset in ATTRIBUTION.md as CC0 or MIT; the smoke test passes.

This is the audit of the parts that can be done **without a browser**. The
smoke test (`npm run test:browser`) was not run for this milestone — the
machine it was written on renders at ~0.4 fps, so the browser run stays a CI
job. Everything below is measured from the source tree and from
`npm test` / `npm run build` / `npm run check:budget`.

Audited on 2027-01-02, against `src/config.js`, `src/content.js`,
`src/world/notes.js`, `src/world/city.js`, `src/core/physics.js`,
`src/game/lamps.js`, `src/game/loop.js`.

## The numbers the content is built on

| Fact | Value | Where |
| --- | --- | --- |
| Lore notes | 8 (`NOTES`) | `src/content.js` |
| Note placement | seeded ring, `r = 15 + rng() * 9` → **r 15–24**, one note every 45° of arc ±0.34 rad | `src/world/notes.js` |
| Note seed | `mulberry32(worldSeed + 55)` | `src/world/notes.js` |
| Note pickup radius | 2.2 m, x/z distance only (height ignored) | `src/world/notes.js` |
| Note panel | `#note-panel` / `#note-title` / `#note-text`, 8 s timer, HUD `#stat-notes` "n / 8" | `src/world/notes.js`, `index.html` |
| Stations | 4 (`STATIONS`): about, projects, skills, contact | `src/config.js` |
| Station positions | (±11, 0, ±9) → r 14.2 from the origin | `src/config.js` |
| Station interact radius | 2.4 m, `E` opens the panel | `src/game/loop.js` |
| Station panel | `#panel-title` = label, `#panel-guide` = guide, `#panel-body` = `html` | `src/ui/interaction.js` |
| Lamps per run | 3 (`MAX_LAMPS`), planted where the player stands | `src/game/lamps.js` |
| Lamp rules | keep-out 3 m between lamps, no planting while driving, **plant radius ≤ 120 m** (added) | `src/game/lamps.js` |
| Player spawn | (0, 1.1, 12) | `src/core/physics.js` |
| Player capsule | 0.6 half-height, 0.35 radius | `src/core/physics.js` |
| Ground | flat to r 30 (`terrainHeight`), ground slab ±120, terrain mesh ±210 | `src/world/terrain.js`, `src/core/physics.js` |
| Tower ring | 46 towers, r 22–44, footprints 3.2–6.8 m wide, axis-aligned boxes | `src/world/city.js` |
| Monument collider | cylinder r 3.3 at (0, −2) | `src/core/physics.js` |

## The audit table

"Reachable" = the player can get within the interaction radius on foot from
the spawn, with the real colliders in the way. "Readable" = the text the
player is shown is present, non-empty and not a placeholder.

| Item | Where | Reachable | Readable | Gap |
| --- | --- | --- | --- | --- |
| Note 1 — TiffinSplit | `NOTES[0]`, ring r 15–24 | **yes** after fix (was: could spawn inside a tower) | yes — title + 134-char text | Was unreachable in ~1 in 22 runs — **fixed** |
| Note 2 — RoomBuddy | `NOTES[1]`, ring r 15–24 | **yes** after fix | yes | same fix |
| Note 3 — DigiPanchayat | `NOTES[2]`, ring r 15–24 | **yes** after fix | yes | same fix |
| Note 4 — This ruin | `NOTES[3]`, ring r 15–24 | **yes** after fix | yes | same fix |
| Note 5 — Lamplighter | `NOTES[4]`, ring r 15–24 | **yes** after fix | yes | same fix |
| Note 6 — Wanderer | `NOTES[5]`, ring r 15–24 | **yes** after fix | yes | same fix |
| Note 7 — Freefall | `NOTES[6]`, ring r 15–24 | **yes** after fix | yes | same fix |
| Note 8 — The plain portfolio | `NOTES[7]`, ring r 15–24 | **yes** after fix | yes | same fix |
| Station 1 — About | `STATIONS[0]` at (−11, 0, −7) | yes — r 14.2, flat plaza, no collider within 3 m | yes — 4 stat cards, lead, 2 paragraphs (286 chars) | none |
| Station 2 — Projects | `STATIONS[1]` at (11, 0, −7) | yes | yes — 4 project cards + "see all ten" link (274 chars) | none |
| Station 3 — Skills | `STATIONS[2]` at (−11, 0, 9) | yes | yes — 4 groups, 22 chips (240 chars) | none |
| Station 4 — Contact | `STATIONS[3]` at (11, 0, 9) | yes | yes — lead, email + resume CTA, 3 links (96 chars; short by design) | none |
| Lamp 1 of 3 | `lamps.js`, carried from spawn | yes — in hand at spawn, plantable anywhere the player stands | n/a (no text; HUD `#stat-lamps`) | Was plantable off the ground slab — **fixed** |
| Lamp 2 of 3 | same | yes | n/a | same fix |
| Lamp 3 of 3 | same | yes | n/a | same fix |
| HUD note counter | `#stat-notes`, written every frame | n/a | yes — "0 / 8" initial, "n / 8" live | none |
| HUD lamp counter | `#stat-lamps` | n/a | yes — starts at 3, written on first planting | none |

### The note-placement gap, in numbers

A 200,000-seed sweep of the seeded ring against the real tower-ring geometry
(46 towers, r 22–44, 3.2–6.8 m wide — 800,000 note placements):

| | before | after |
| --- | --- | --- |
| notes seeded **inside** a tower footprint | 132,450 (16.6%) | **0** |
| seeds with at least one note inside a footprint | 47.4% | **0** |
| notes more than 1.85 m inside a wall — **impossible to pick up** | 9,311 (1.16%) | **0** |
| seeds with at least one unreachable note | 9,078 (4.54%) | **0** |
| closest any note comes to a wall | 0 m (inside it) | 1.00 m |

Why 1.85 m is the line: the pickup radius is 2.2 m and the player capsule is
0.35 m, so a note that is `d` metres inside a wall can only be approached to
`d + 0.35` — it is out of reach once `d ≥ 1.85`. The deepest note found was
3.30 m inside a wall.

**Fix** (`src/world/notes.js`): the seeded radius is pulled inward in 1 m steps
until the note is 1 m clear of every footprint. It always terminates — the
closest a tower can come to the origin is 22 − √(3.4² + 3.4²) ≈ 17.2 m, so the
inner edge of the ring (r 15) is tower-free. `main.js` now hands `buildings`
to `createNotes`. The ring is still r 15–24; 72.9% of seeds move at least one
note, 47.4% of them because the note was literally inside a wall.

### The lamp gap

The ground slab is a 120 × 120 half-extent cuboid, and nothing clamped the
player, so a lamp could be planted past the edge of the world — where there is
no floor to stand on and the lamp hangs over the void. The restore path was
worse: `save.data.lamps` was rebuilt verbatim, so a hand-edited or old save
with `x = 1e6` built a lamp kilometres away.

**Fix** (`src/game/lamps.js`): `PLANT_RADIUS = 120`. `placeLamp()` refuses
before the counter is spent, and the restore loop skips any entry that is out
of bounds or not a finite number.

### What is *not* a gap

- **Notes are never behind the monument or a station pad.** Notes are at
  r ≥ 15; the monument collider is r 3.3 at (0, −2) and the station pads are
  at r 14.2 with a 1.7 m pad — the note ring and the station ring do not
  overlap in radius.
- **Notes need no vertical reach.** Pickup is an x/z distance only, and the
  notes float at y = 1.5 ± 0.15 over flat ground (r < 30 → `terrainHeight` 0),
  so the player can always be at the right height.
- **The station panels have no placeholder text.** All four carry real copy —
  checked mechanically by `test/content.test.js` (see below).
- **A note near a station is harmless.** ~10% of notes land within 4.6 m of a
  pad, so the `E` prompt and the note pickup can be live at the same time;
  they are different keys and do not interfere. Left as is.
- **All 63 `getElementById` lookups resolve.** Every id used under `src/` is
  present in `index.html`, and no id is duplicated.

## Where the milestone's binary criteria are **not** met

1. **"every asset in ATTRIBUTION.md as CC0 or MIT" — not literally true, and
   not fixable by editing the doc.** Four files under `public/draco/` are
   **Apache-2.0** (that is what upstream Draco is — relabelling them MIT would
   be a false statement), and three files the owner wrote himself
   (`Prathamesh_Kulkarni_Resume.pdf`, `og.png`, `robots.txt`) are marked
   "© Prathamesh Kulkarni — all rights reserved" / "same terms as the project".
   Every one of the 20 files under `public/` does have a row and a stated
   licence, which is what the new test enforces. Suggested restatement of the
   criterion: *every file under `public/` has a row in ATTRIBUTION.md with a
   stated licence, and every third-party asset is CC0, MIT or Apache-2.0.*
   Flagged for the owner; the wording was not changed unilaterally.
2. **"no console errors in a full run" — statically checked, not proven.**
   `test/console-errors.test.js` covers the boot-time failure modes that can be
   seen from the source tree (a null `getElementById`, a broken import, a
   duplicate id, a non-module script tag, `console.error` on the happy path).
   The actual claim still rests on `scripts/smoke.browser.test.js`, which was
   not run here.
3. **"the smoke test passes"** — not run. CI runs it (`test.yml`).

## The tests this audit added

| Test file | Cases | What it asserts |
| --- | --- | --- |
| `test/content.test.js` | 7 | every file under `public/` has a section in ATTRIBUTION.md stating a licence; 8 notes and 4 stations each have a non-empty title and text, ≥ 20 chars, and no "TODO" / "lorem" / "placeholder"; the station panels carry real copy (4 project cards, 22 skill chips, the resume link) |
| `test/console-errors.test.js` | 5 | every `getElementById` id exists in `index.html`; no duplicate ids; every relative import under `src/` resolves; the module script tag points at a file that exists; no `console.error` |
| `test/notes.test.js` (added 3) | 3 | a note seeded inside a tower is pulled clear; across 200 seeds no note is inside a footprint or closer than 1 m to a wall |
| `test/lamps.test.js` (added 2) | 2 | a lamp cannot be planted off the slab; an out-of-bounds lamp in a save is skipped, not rebuilt |
