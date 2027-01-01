# Volume 4, Chapter 4 — Collectibles and the economy of time

A run of the game hands you a small set of things to pick up and a smaller set
of numbers to spend. Six stones lie on a seeded ring round the plaza and each
unlocks a power. Eight notes lie on a second seeded ring and each is a project.
Three lamps sit in your pocket; oil fills a counter from 0 to 100; in one
district ten oil buys forty-five seconds of light. That is the whole inventory.
This chapter is the reference for it — what each thing is, where it is defined,
how it is obtained, what it does, where it is saved, and every constant that
tunes it.

Every number below is read from the code at this commit: `src/content.js` for
the eight notes and the lane's lore card, `src/config.js` for the station table,
the power list and the Wick Rule's tuning table, `src/game/game.js` for the
stones, `src/game/lamps.js` for the lamps, `src/game/wick.js` for oil and the
shadow volumes, `src/world/notes.js`, `secret.js`, `lane.js`, `guides.js`,
`camp.js`, `props.js` for what stands in the world, `src/game/save.js` for the
one blob they are written to, `src/main.js` and `src/game/loop.js` for the
wiring, `index.html` for the counters, and `test/notes.test.js`,
`lamps.test.js`, `wick.test.js`, `save.test.js`, `secret.test.js`,
`lane.test.js`, `game.test.js`, `content.test.js` for what is asserted.
Anything the code does not settle is written "not stated". Line numbers were
checked against `volumes/end-to-end` at commit `726f497` on 2 January 2027.

Volume 4, Chapter 1 (`docs/volumes/v4-1-the-six-powers.md`) owns what the six
powers do frame by frame; Chapter 2 owns the sentinel the sixth stone wakes;
Chapter 3 owns the best time and the ghost, the two entries in the save that
are a record rather than a collection. This chapter owns the stones, notes,
lamps and oil — sections 1 to 4 — and then the economy of time, the
session-shape table, the acceptance test and the list of what is not stated —
sections 5 to 8.

Three words are worth fixing up front. "Lamp" is two objects with two
lifetimes — the three you carry (`src/game/lamps.js:17`) and the lane's timed
ones (`:91`) — not the big lamp at the landmark (`src/world/lane.js:324`),
which is a static mesh the code never lights. "Stone" is one of six pickups
(`src/game/game.js:93`), not the `stoneMat` masonry (`src/world/lane.js:33`).
"Note" is one of eight pages (`src/content.js:10`), not one of the four station
panels (`src/config.js:34`, which are `STATIONS`).

---

## 1. What counts as a collectible

A collectible here is anything the player can end a session holding more of
than they started with. Exactly four things have a HUD counter, and the four
counters are four elements in `index.html`:

| counter | element | default | written by | written when |
| --- | --- | --- | --- | --- |
| stones | `#stat-stones` (`index.html:103`) | `0 / 6` | `src/game/game.js:274` | when the repaint key changes (`:271`) |
| notes | `#stat-notes` (`index.html:108`) | `0 / 8` | `src/world/notes.js:148` | every rendered frame (`src/game/loop.js:230`) |
| lamps | `#stat-lamps` (`index.html:109`) | `3` | `src/game/lamps.js:125` | on a plant (`:163`), and on a restore only if something was restored (`:147`) |
| oil | `#stat-oil` (`index.html:110`) | `60` | `src/game/wick.js:75` | on every write, rounded (`Math.round`, `:75`) |

Each default is the number the code starts from: six stones
(`src/game/game.js:52`), eight notes (`test/content.test.js:77`), three lamps
(`src/game/lamps.js:17`), sixty oil (`src/config.js:230`). A fresh profile
therefore shows the right numbers before a line of the game has run, and the
lamps counter is deliberately left alone until the first planting
(`src/game/lamps.js:146`–`147`, asserted at `test/lamps.test.js:74`).

**The inventory.**

| name | module | what it is | how obtained | what it does | persisted where |
| --- | --- | --- | --- | --- | --- |
| stone (×6) | `src/game/game.js:93` | emissive octahedron, torus ring and point light on a seeded ring r 13–25 | walk within 1.9 u (`:545`) | `game.stones += 1`; unlocks power *n* (`src/config.js:123`); the sixth opens the gate and arms the Aegis shield | `p3d-save` → `stones`, six booleans (`src/game/game.js:366`) |
| note (×8) | `src/content.js:10`, `src/world/notes.js:81` | a glowing page and a ring on a seeded ring r 15–24 | walk within 2.2 u (`:133`) | panel for 8 s (`:118`); the first completes the opening objective (`:141`–`144`) | `p3d-save` → `notes`, eight booleans (`src/game/game.js:367`) |
| carried lamp (×3) | `src/game/lamps.js:17` | a lamp post you put down where you stand | the `L` key (`src/ui/controls.js:76`) | a point light and a ground pool, kept across reloads | `p3d-save` → `lamps`, `[{x, z}]` (`src/game/lamps.js:134`) |
| timed lamp | `src/game/lamps.js:45`, `:91` | a lamp on one of the lane's nine posts | 10 oil and a 0.35 s hold at a dead post (`src/game/wick.js:214`) | 45 s of burn, a 7.0 u radius, holds back one shadow volume | not persisted — `track: false` (`src/game/wick.js:220`) |
| oil | `src/game/wick.js:57` | one number, clamped to `[0, 100]` (`:74`) | 60 at boot; 20 a press and 0.5 a second at a wick font | the only currency in the lane: 10 a lamp, 5 a shadow touch, 20 back on a snuff | not persisted — `createWick` gets no store (`src/main.js:345`–`353`) |
| the relic | `src/world/secret.js:13` | an icosahedron and a ring on the hills at r 36–46 | walk within 2.4 u while the weather is Fog or Snow (`:48`, `:56`) | one objective line and nothing else (`:61`) | not persisted — `createSecret` gets no store (`src/main.js:218`–`227`) |
| a lit post (×9) | `src/world/lane.js:256`, `src/game/wick.js:53` | one of the Snuffed Row's nine dead posts | `completePlant` (`src/game/wick.js:216`) | a lamp and a light radius; cleared wholesale on a snuff (`:260`–`263`) | not persisted |
| a shadow front (×4) | `src/world/lane.js:402`, `src/game/wick.js:102` | four volumes with a `front` length, seeded at 0 (`:121`) | they exist at boot and advance in the dark | a touch costs 5 oil and pushes 3 u (`:237`, `:250`) | not persisted |

**In the world but not a collectible** — listed so a reader counting "things in
the game" can rule them out from the code rather than from memory.

| thing | module | why it is not one |
| --- | --- | --- |
| the four station panels | `src/config.js:34` | read, not taken: `openPanel` writes the copy into `#panel-body` (`src/ui/interaction.js:44`); nothing counts it |
| the four guardians | `src/world/props.js:90`, `src/world/guides.js:21` | their only state is `awake`, true while the panel is open (`src/ui/interaction.js:51`) and false on close (`:65`); nothing is saved |
| the camp | `src/world/camp.js:8` | three tents, a fire, a signpost and a ring road at r 46 (`:16`–`17`); it returns `{camp, roadRadius, cx, cz}` (`:110`) and holds no state |
| the Shadow Well | `src/world/lane.js:288`–`318` | a sunken circle 7 u across beside the lane; a mesh and a collider, no interaction |
| the torch, the sentinel's health | `src/game/state.js:191`, `src/game/game.js` | a boolean toggled by `T` (`src/ui/controls.js:73`–`74`), and a per-run number owned by Chapter 2 |
| the landmark lamp | `src/world/lane.js:324` | r 68, θ 210°, 6.0 u tall; its glass is built with `emissiveIntensity: 0` (`:346`) and never changed. The lore card at its foot is triggered by distance (`src/game/wick.js:284`) |
| best time, the ghost | `src/game/save.js:28`, `src/game/ghost.js:11` | a record of a run, not a thing picked up; owned by Chapter 3 |

**One save file.** All progress lives behind one `localStorage` key
(`src/game/save.js:15`–`24`):

| constant | value | note |
| --- | --- | --- |
| `SAVE_KEY` | `p3d-save` | the only key progress is written to (`:15`) |
| `SAVE_VERSION` | `2` | a blob from another version is ignored, not migrated (`:65`) |
| `LEGACY_KEYS` | `p3d-save-v1`, `p3d-best`, `p3d-ghost` | cleared by `clear()` so a reset is a wipe (`:20`, `:140`) |
| `MAX_FLAGS` | `64` | cap on the `stones` and `notes` arrays (`:23`, `:34`) |
| `MAX_LAMPS` | `16` | cap on the `lamps` array (`:24`, `:41`) |
| a fresh profile | `{version: 2, stones: [], notes: [], lamps: [], best: 0}` | `freshSave()` (`:27`–`29`) |

Parsing never throws (`:51`–`73`): corrupt JSON, a non-object and a wrong
version each fall back (`:59`, `:62`, `:65`); `stones` and `notes` become strict
booleans truncated to 64 (`:32`–`35`); `lamps` keeps only entries with two
finite numbers, truncated to 16 (`:38`–`49`); `best` keeps only a finite
positive (`:70`–`71`). `patch()` merges and rewrites the blob (`:127`–`131`);
`clear()` wipes the key and the three legacy keys (`:134`–`146`). The store is
created once (`src/main.js:233`) and handed to two writers, `createLamps`
(`src/main.js:337`) and `createGame` (`src/main.js:380`); notes write through
`saveProgress`, a callback into `createGame` (`src/main.js:241`,
`src/game/game.js:362`–`370`), which is why one call writes the stones, the
notes and the best time together. Two other keys are not collections:
`p3d-settings` (`src/ui/settings.js:17`) and `p3d-ghost` (`src/game/ghost.js:11`).

**What the tests pin here.** `test/save.test.js` covers the fresh profile
(`:35`), the round trip (`:46`), `patch` merging and keeping the version
(`:71`), corrupt JSON (`:83`), another version (`:94`), wrong-typed fields —
`stones: "nope"` → `[]`, `notes: [true, 1, "yes", null, false]` →
`[true, false, false, false, false]`, a lamp without two finite numbers dropped
(`:106`–`126`) — a 500-entry blob capped at 16 lamps and 64 stones (`:128`), a
blocked `localStorage` crashing neither boot nor save (`:135`), `clear()`
wiping the legacy keys (`:158`) and `reload()` picking up another tab's write
(`:179`). `test/content.test.js:76` asserts eight notes with eight distinct
titles and no placeholder text (`:117`).

---

## 2. The stones

Six stones, one per power, in the order `POWERS` names them
(`src/config.js:123`–`130`). That array is the mapping: the *n*-th stone
unlocks `POWERS[n - 1]`, and the objective says so in those words — `Stone 1/6
— unlocked: super jump` (`src/game/game.js:434`, asserted at
`test/game.test.js:334`). What each power does is Chapter 1's subject; this
table is only the stone-to-power ladder and where the gate on it sits.

| # | power | the gate | the stone's own effect | where |
| --- | --- | --- | --- | --- |
| 1 | `super jump` | `game.stones < 1` returns (`:439`) | `state.vy = 12.5` (`:441`), needs `computedGrounded()` (`:440`) | `game.js:438`–`443` |
| 2 | `dash` | `game.stones < 2` returns (`:446`) | `dashReady = now + 1.2`, `dashUntil = now + 0.3` (`:449`–`450`) | `game.js:445`–`452` |
| 3 | `repulsor blast` | `game.stones < 3` returns (`:455`) | `blastReady = now + 0.55` (`:458`) | `game.js:454`–`489` |
| 4 | `portal hop` | `game.stones < 4` returns (`:491`) | `portalReady = now + 3` (`:494`) | `game.js:490`–`508` |
| 5 | `car boost` | `game.stones >= 5` in the expression | `boost = 1.5` while `ShiftLeft` is held | `src/game/car.js:314`–`319` |
| 6 | `the gate` | `game.stones >= game.total` (`:422`) | opens the gate, wakes the sentinel, arms the Aegis shield | `game.js:422`–`432` |

The sixth is the only one that changes the world rather than the player.
`collectStone` sets `gateOpen = true` (`:423`), hides the gate (`:424`), calls
`world.removeCollider(gateCollider, true)` (`:425`), sets `sentinelActive`
(`:426`), shows the sentinel (`:427`) and its light at 40 (`:428`), plays
`sfx.sentinel()` (`:429`), sets `shieldReadyAt` to now (`:430`) and writes
`Aegis shield armed — destroy the sentinel at the castle` (`:431`). The shield
eats one hit and recharges for 8 s (`:319`–`322`, `test/game.test.js:374`);
its readiness starts at `Infinity` (`:66`) so it does nothing until stone six.

**Where they are.** The spots are seeded from the run's world seed, so every
run puts them elsewhere (`src/game/game.js:76`–`85`):

| step | expression | value |
| --- | --- | --- |
| its own PRNG | `mulberry32(worldSeed + 17)` (`:78`) | a different stream from the notes' `+ 55` and the relic's `+ 91` |
| base angle | `sr() * Math.PI * 2` (`:79`) | one draw, 0–2π |
| angle of stone *i* | `base + (i / 6) * 2π + (sr() - 0.5) * 0.55` (`:81`) | even sixths, jittered ±0.275 rad |
| radius | `13 + sr() * 12` (`:82`) | **13–25** u |
| height | `1.4` (`:83`) | fixed, not sampled from the terrain |
| stored as | `[cos(a) * r, 1.4, sin(a) * r]` (`:83`) | an array pushed to `STONE_SPOTS` |

Two consequences the code does not guard: the ring r 13–25 crosses the note
ring r 15–24, and no stone spot is tested against a tower footprint the way a
note's is (§3). Whether a stone can be seeded inside a tower is **not stated**
by the code or by any test.

**The geometry**, one group per stone (`src/game/game.js:94`–`120`): material
`color 0x000000`, emissive `0xffd166` at `emissiveIntensity 3.2` (`:87`–`91`);
core `OctahedronGeometry(0.7, 0)` (`:96`); ring `TorusGeometry(1.1, 0.05, 8,
32)` at emissive 2.2 with `rotation.x = π/2` (`:99`–`106`); light
`PointLight(0xffd166, 12, 12, 2)` (`:108`); group at `(x, 1.4, z)` (`:110`).

**The pickup.** Every frame, for each untaken stone, `updateGame` spins the
group at 1.1 rad/s (`:542`), the core at 0.8 rad/s (`:543`), bobs the group
`pos.y + sin(t * 2 + pos.x) * 0.22` (`:544`), and tests horizontal distance
only: `Math.hypot(pt.x - s.pos.x, pt.z - s.pos.z) < 1.9` (`:545`) — the y
difference is ignored, so a stone is taken from any height. `collectStone`
(`:410`) then sets `taken = true` (`:411`), hides the core and ring and zeroes
the light while leaving the light object in the scene, because removing a light
makes three.js recompile every shader (`:414`–`416`), adds one to
`game.stones` (`:417`), plays `sfx.pickup()` (`:418`), calls
`syncPowerButtons()` (`:419`), bursts at `(x, 0.4, z)` in `0xffd166` (`:420`),
runs the sixth-stone branch or writes the objective (`:422`–`434`), and calls
`saveProgress()` (`:436`).

**Respawn: there is none.** No path in `src/` sets `taken` back to `false`;
`restoreProgress` only sets it true (`:380`–`386`). A stone stays taken for the
life of the profile and `clear()` is the only way to get the six back
(`src/game/save.js:134`). `test/game.test.js:627` asserts the other direction:
a stone is counted once, and not from across the plaza.

**The three ability buttons** appear with their stone: `#btn-jump` at 1,
`#btn-dash` at 2, `#btn-blast` at 3 (`src/game/game.js:301`–`303`), the
elements at `index.html:133`–`135`. There is no button for portal hop, car
boost or the gate — **not stated** why.

**Save and restore.** `saveProgress` writes `stones.map((st) => st.taken)`
(`src/game/game.js:366`) — six booleans in index order, so the save is
positional, not keyed by name. `restoreProgress` (`:372`) returns early with
neither a stone nor a note in the save (`:377`); otherwise it marks each stone,
hides its core and ring and zeroes its light (`:380`–`386`), sets
`game.stones` to the count (`:394`), calls `syncPowerButtons` (`:395`), and
rebuilds the objective — the sentinel's line if all six are in hand
(`:397`–`404`), else `Stone n/6 — unlocked: <power>` (`:405`–`406`). It runs
once, at construction, right after the ability buttons are looked up (`:309`);
the source notes why: everything the restore needs must be declared by then.

**Tuning table — the stones.** The cooldowns, ranges and damages of the powers
themselves are Chapter 1's; these are the numbers a stone owns.

| tunable | file:line | value | unit | note |
| --- | --- | --- | --- | --- |
| stone count | `src/game/game.js:52` | 6 | — | `game.total`; HUD default `index.html:103` |
| seed offset | `src/game/game.js:78` | `worldSeed + 17` | — | its own `mulberry32` stream |
| angular step | `src/game/game.js:81` | `(i / 6) * 2π` | rad | even sixths |
| angular jitter | `src/game/game.js:81` | `(sr() - 0.5) * 0.55` | rad | ±0.275 |
| ring | `src/game/game.js:82` | 13 + 12 | u | i.e. 13–25 |
| resting height | `src/game/game.js:83` | 1.4 | u | |
| core radius | `src/game/game.js:96` | 0.7 | u | `OctahedronGeometry(0.7, 0)` |
| ring tube | `src/game/game.js:99` | 0.05 | u | `TorusGeometry(1.1, 0.05, 8, 32)` |
| light | `src/game/game.js:108` | `(0xffd166, 12, 12, 2)` | — | colour, intensity, distance, decay |
| group spin | `src/game/game.js:542` | 1.1 | rad/s | |
| core spin | `src/game/game.js:543` | 0.8 | rad/s | about x |
| bob | `src/game/game.js:544` | 0.22 | u | at 2 rad/s, phase `pos.x` |
| pickup radius | `src/game/game.js:545` | 1.9 | u | horizontal only |
| pickup burst | `src/game/game.js:420` | `(x, 0.4, z, 0xffd166)` | — | the stone's own colour |
| Aegis recharge | `src/game/game.js:321` | 8 | s | after eating one hit |

**What the tests pin.** `test/game.test.js:204` every power refused before its
stone; `:239` the 1.2 s dash cooldown; `:269` the 0.55 s blast cooldown; `:289`
and `:316` portal hop's 3 s wait and its wrap from the last station to the
first; `:334` that a stone updates the HUD to `1 / 6` and writes the objective;
`:347` that it counts to `6 / 6`; `:356` that the sixth opens the gate, removes
one collider, wakes the sentinel and writes the Aegis line; `:374` the 8 s
shield; `:492` that `saveProgress` writes stones, notes and best time; `:524`
that a fresh game restores the stones, the notes and the unlocked powers;
`:550` that restoring a finished run re-opens the gate; `:627` the once-only
pickup; `:643` that the sentinel stays hidden until the sixth stone.

---

## 3. The notes

Eight, and their titles are their identifiers. There is no id field: the array
at `src/content.js:10`–`43` is a list of `{title, text}` pairs, and everything
else keys a note by index or matches on the title. The comment above it calls
it "the single source of truth for the eight lore notes in the ruins AND for
the project lines in the Read mode overlay" (`src/content.js:6`–`7`). Three
places read it:

| consumer | file:line | what it does with the array |
| --- | --- | --- |
| the world | `src/world/notes.js:81`–`101` | one page per entry; index *i* → title and text |
| Read mode | `src/ui/readMode.js:99`, `:107` | the featured titles become project cards, the rest a "more" list |
| the tests | `test/content.test.js:77` | asserts `NOTES.length === 8` and eight distinct titles |

**The eight.**

| # | title | the text, verbatim | line |
| --- | --- | --- | --- |
| 0 | TiffinSplit | "A calculator-only tiffin splitter. Supabase and Vercel, no payments, built because splitting a mess bill should not need an app store." | `:11`–`14` |
| 1 | RoomBuddy | "Student room booking around PCMC and Pune — listings, map, booking flow, modelled on Stanza Living and Zolo." | `:15`–`18` |
| 2 | DigiPanchayat | "A panchayat portal: grievances with NLP, scheme eligibility, OCR form filling, a voice assistant and tax payments." | `:19`–`22` |
| 3 | This ruin | "three.js, Rapier physics in WASM, a day-night cycle, weather, a boss fight — built free and deployed on GitHub Pages." | `:23`–`26` |
| 4 | Lamplighter | "A Rust and Bevy roguelike. You carry a lamp and plant it to hold back shadows; oil is the only currency." | `:27`–`30` |
| 5 | Wanderer | "A GTA-like Lohagad fort game in Rust and Bevy, compiled to WASM and played in the browser." | `:31`–`34` |
| 6 | Freefall | "An open-source Windows automation agent. I work on the Rust port and the Windows verification path." | `:35`–`38` |
| 7 | The plain portfolio | "The fast, recruiter-first site — the escape hatch from this ruin. Add ?classic to the URL to jump to it." | `:39`–`42` |

Note 4 is the district's own game and note 7 is the escape hatch out of the
ruin; the eighth note's text is the only place `?classic` is written down in
the content file. `src/world/notes.js:2` calls them "eight pages hidden round
the ruins — each one a project".

**Where they sit.** A second seeded ring (`src/world/notes.js:65`–`103`):
PRNG `mulberry32(worldSeed + 55)` (`:67`); page `PlaneGeometry(0.5, 0.66)`
(`:68`) in `color 0x0a1a22`, emissive `0x7dd3fc` at `emissiveIntensity 1.4`,
`DoubleSide` (`:69`–`74`); ring `TorusGeometry(0.52, 0.02, 6, 24)` at emissive
1.1, `rotation.x = π/2` (`:89`–`90`); angle `(i / 8) * 2π + nr() * 0.6` (`:82`);
radius `clearOfTowers(a, 15 + nr() * 9, buildings)` (`:83`); height `1.5`
(`:92`); spin 0.8 rad/s (`:130`); bob `pos.y + sin(t * 1.5 + pos.x) * 0.15`
(`:131`); pickup `Math.hypot(...) < 2.2` (`:133`). The jitter is forward only —
`nr() * 0.6`, never `(nr() - 0.5) * 0.6` — unlike the stones'.

**The tower clearance** is the one piece of geometry the notes get and the
stones do not. The header at `:13`–`24` states it in numbers: the tower ring is
r 22–44 and a tower is up to 6.8 m wide; the pickup radius is 2.2 m and the
player capsule 0.35 m, so a note more than 1.85 m inside a wall can never be
reached; a 200,000-seed sweep found one such note in 4.5% of runs.
`clearOfTowers` (`:45`–`59`) pulls the radius inward in 1 m steps until
`insideBuilding` with a 1 m pad (`:30`) returns false, stopping at `RING_MIN`
15 (`:26`). `insideBuilding` (`:32`–`42`) is an axis-aligned box test against
each building's `x`, `z`, `w`, `d`.

| constant | value | line |
| --- | --- | --- |
| `RING_MIN` | 15 | `src/world/notes.js:26` |
| `RING_STEP` | 1 | `:27` |
| `BUILDING_CLEARANCE` | 1 | `:30` |
| seeded ring | `15 + nr() * 9`, i.e. 15–24 | `:83` |
| pickup radius | 2.2 | `:133` |
| player capsule radius | 0.35 | `:17` (a comment; the capsule is built in `src/core/physics.js`) |
| the reachable margin it implies | 1.85 | `:17` (a comment) |

`test/notes.test.js:63`–`72` asserts eight pages, all untaken, all at r 14–25;
`:165` and `:199` sweep 200 seeds and assert no note is inside a footprint and
every note is at least 1 m from a wall; `:213` asserts the plain ring when no
buildings are handed in.

**The pickup and the panel.** `updateNotes(dt, t)` (`src/world/notes.js:121`)
runs once per rendered frame (`src/game/loop.js:230`). It counts the taken
notes, spins and bobs the rest, and on a pickup (`:133`) does six things in
order: `taken = true` (`:134`), hide the group (`:136`), burst at `(x, 0.4, z)`
in `0x7dd3fc` (`:137`), `sfx.pickup()` (`:138`), `showNote(n)` (`:139`),
`saveProgress()` (`:140`). The first note of a page load also fires
`onFirstNote` (`:141`–`144`), which `src/main.js:245` wires to
`setObjective(FIRST_STEPS.stones)` — the opening objective `Find the glowing
note` (`src/config.js:140`) becomes `Collect the six stones` (`:141`).

The panel is the same three elements the lane's lore card uses
(`index.html:158`–`160`): `#note-panel`, `#note-title`, `#note-text`. `showNote`
writes title and text, removes `hidden` (`:113`–`117`) and sets `noteTimer = 8`
(`:118`); `updateNotes` decrements it and adds `hidden` back at zero
(`:150`–`153`). The timer is 8 s of rendered time, not wall clock.
`test/notes.test.js:74`–`90` asserts the panel opens on the pickup; `:127` that
it hides again.

**The read-state rules.** There is exactly one bit per note and it is `taken`.

| rule | where | note |
| --- | --- | --- |
| read = taken | `src/world/notes.js:134` | there is no separate "read" flag; picking a note up is reading it |
| the counter counts taken notes | `:126`–`128`, `:148` | written every frame as `n / 8` |
| the counter catches up in the same frame | `:135`, `:148` | `found += 1` happens inside the same loop, before the text is written; `test/notes.test.js:95`–`116` |
| the panel shows once per pickup | `:139` | a note is taken once, so its panel shows once |
| a taken note is skipped before any panel work | `:126`–`128` | the taken branch `continue`s |
| a taken note is hidden, not removed | `:136` | the group stays in the scene with `visible = false` |
| the first note changes the objective once per page load | `:141`–`144` | `firstNoteTaken` is a module-local (`:111`) and is not saved |
| the panel's timer is not saved | `:109` | a reload mid-note loses the panel |
| a restored note is hidden at boot | `src/game/game.js:387`–`392` | `restoreProgress` sets `taken` and `group.visible = false` |
| the note bit is saved with the stones | `src/game/game.js:367` | `notes: noteItems.map((n) => n.taken)` |

The minimap marker prefers the notes while any is untaken — the pool is the
notes if `notes.length && !notes.some(n => n.taken)` and the stones otherwise
(`src/ui/minimap.js:53`–`56`) — so the opening arrow points at the nearest note
until the first is in hand.

**The lane's lore card is not a note.** `LANE_LORE` (`src/content.js:48`–`74`)
is a `{title, note, station}` object shown in the *same* panel by
`src/game/wick.js:281`–`295`: within `LANE.loreRange` 3.2 u
(`src/config.js:201`) of the landmark, once per page load (`loreShown`, `:66`),
for `loreT = 14` s (`:289`), note and station joined by a blank line (`:287`).
It is not counted, not saved and not in the eight. `test/wick.test.js:312`
asserts the card appears at the landmark.

**Tuning table — the notes.**

| tunable | file:line | value | unit |
| --- | --- | --- | --- |
| count | `src/content.js:10` | 8 | — |
| seed offset | `src/world/notes.js:67` | `worldSeed + 55` | — |
| angular step | `src/world/notes.js:82` | `(i / 8) * 2π` | rad |
| angular jitter | `src/world/notes.js:82` | `nr() * 0.6` | rad |
| ring | `src/world/notes.js:83` | `15 + nr() * 9` | u |
| pull-in floor | `src/world/notes.js:26` | 15 | u |
| pull-in step | `src/world/notes.js:27` | 1 | u |
| wall clearance | `src/world/notes.js:30` | 1 | u |
| page size | `src/world/notes.js:68` | 0.5 × 0.66 | u |
| resting height | `src/world/notes.js:92` | 1.5 | u |
| pickup radius | `src/world/notes.js:133` | 2.2 | u |
| panel duration | `src/world/notes.js:118` | 8 | s |
| lore card reach | `src/config.js:201` | 3.2 | u |
| lore card duration | `src/game/wick.js:289` | 14 | s |

**What the tests pin.** `test/notes.test.js:63` eight pages inside the ring;
`:74` a pickup shows the panel, saves once, bursts once, plays one sound and
writes `1 / 8`; `:95` the counter is never a frame behind; `:118` standing away
picks up nothing; `:127` the panel hides again; `:165` and `:199` the tower
clearance; `:213` the plain ring with no buildings. `test/content.test.js:76`
eight notes, eight titles, no placeholder text; `test/game.test.js:569` a
collected note is still collected after a reload.

---

## 4. The lamps and the oil

Two mechanics, two modules, one shared mesh builder. `src/game/lamps.js` (171
lines) owns every lamp post: the three you carry, the ones restored from a
save, and the timed ones the Wick Rule plants. `src/game/wick.js` (401 lines)
owns oil, the nine posts, the three wick fonts and the four shadow volumes. The
seam is one dependency: wick asks for a lamp through `buildLamp` rather than
building its own (`src/main.js:349`, `src/game/wick.js:44`).

### 4.1 The three you carry

`MAX_LAMPS = 3` (`src/game/lamps.js:17`) and `PLANT_RADIUS = 120` (`:23`). The
radius is not a preference: the ground slab in `src/core/physics.js:18` is a
120 × 120 half-extent cuboid, so past r = 120 there is nothing to stand on and
a lamp planted there hangs over the void. `inBounds` (`:128`–`130`) refuses a
spot that is not finite or is outside that circle, and the same test is applied
to lamps restored from a save (`:142`).

`placeLamp` (`:150`) is four guards and a build: `lampsLeft <= 0 ||
state.driving` returns (`:151`); a spot within 3 u of *any* placed lamp returns
(`:155`–`157`, and the test walks the whole list, not just the last one —
`test/lamps.test.js:155`); `inBounds` returns before the counter is spent
(`:160`); then `lampsLeft -= 1`, repaint, `buildLamp`, `persist`, `sfx.pickup`
(`:162`–`167`). A refused plant costs nothing — no counter, no sound, no pool
(`test/lamps.test.js:127`, `:277`).

`buildLamp(x, z, opts)` (`:45`) is used three ways — a fresh planting, a
restore, and a timed lamp — and its defaults are the difference: `y` is
`terrainHeight(x, z)` (`:46`, so a carried lamp sits on the terrain and not at
the player's feet — `test/lamps.test.js:169`), `color` `0xffd9a0` (`:47`),
`intensity` 24 (`:48`), `distance` 20 (`:49`), `burn` 0 meaning forever (`:50`),
and `track` — anything but `false` puts the lamp in `placedLamps`, `track:
false` puts it in `timedLamps` (`:91`).

| the mesh | value | line |
| --- | --- | --- |
| pole | `CylinderGeometry(0.07, 0.1, 1.9, 8)`, `0x0b1510`, roughness 0.6, metalness 0.7, at `y 0.95` | `:53`–`58` |
| bulb | `SphereGeometry(0.22, 10, 8)`, emissive the lamp's colour, at `y 2.0` | `:60`–`69` |
| bulb emissive at build | `burn ? 2.4 : 3` | `:65` |
| light | `PointLight(color, intensity, distance, 2)` at `y + 2` | `:74`–`76` |
| ground pool | `addLightPool(x, z, color, 7, 0.3)` | `:78` |
| group position | `(x, y, z)` | `:71` |
| the record | `{x, z, g, light, bulb, baseIntensity, burn, burnLeft, lit}` | `:80`–`90` |

Persistence is one line: `save.patch({ lamps: placedLamps.map((l) => ({ x:
l.x, z: l.z })) })` (`:134`). Only the coordinates are written; colour,
intensity and burn are defaults on the way back in. The restore at construction
(`:138`–`148`) takes `save.data.lamps.slice(0, MAX_LAMPS)` (`:139`), skips any
spot failing `inBounds` (`:142`), rebuilds the rest (`:143`) and sets
`lampsLeft = Math.max(0, MAX_LAMPS - placedLamps.length)` (`:145`) — so the
carried count is never stored, it is derived from how many lamps came back.
`test/lamps.test.js:208` the round trip; `:250` a fresh profile still starts
with three and an empty counter; `:258` a corrupt lamp list is ignored; `:296`
a restored lamp at `x = 1e6` is skipped and not counted as spent. There is no
way to get a carried lamp back inside a session: `lampsLeft` only decreases
(`:162`), and the only route to the full three is a reload with fewer than
three planted.

### 4.2 The timed lamps and the dim

The Wick Rule's lamps go into `timedLamps` (`:29`, `:91`): not carried, not
counted, not saved. `updateLamps(dt)` (`:97`) is called from wick's own frame
tick (`src/game/wick.js:327`). For each lit timed lamp it subtracts `dt` from
`burnLeft` (`:100`); at zero the lamp goes dark — `lit = false`, intensity 0,
bulb emissive 0 (`:101`–`106`). Otherwise:

| constant | value | line |
| --- | --- | --- |
| `DIM_TIME` | 8 | `src/game/lamps.js:34` |
| `FULL_EMISSIVE` | 2.4 | `:35` |
| `LOW_EMISSIVE` | 0.3 | `:36` |
| dim factor `k` | `burnLeft < 8 ? burnLeft / 8 : 1` | `:108` |
| bulb emissive | `0.3 + (2.4 - 0.3) * k` | `:109` |
| light intensity | `baseIntensity * k` | `:110` |
| dark state | intensity 0, emissive 0 | `:104`–`105` |

A 45 s lamp therefore holds its full 2.4 and its full intensity for the first
37 s and falls linearly to 0.3 over the last 8. `extinguishAll` (`:115`) puts
every timed lamp out at once and leaves the carried ones alone — the district's
snuff, called from `respawn` (`src/game/wick.js:265`).
`test/lamps.test.js:320` the 45 s burn and the dark state; `:347` that the
glass dims only over the last 8 s; `:361` that `extinguishAll` clears the timed
lamps and not the carried ones.

### 4.3 Oil — the only number in the district

`src/config.js:227`–`252` is the tuning table, one named object, `WICK`. Every
constant in it:

| key | value | unit | line | what it prices |
| --- | --- | --- | --- | --- |
| `oilCap` | 100 | oil | `:229` | the ceiling `setOil` clamps to |
| `startOil` | 60 | oil | `:230` | what a page load starts with |
| `plantCost` | 10 | oil | `:231` | one lamp on one post |
| `holdTime` | 0.35 | s | `:232` | the hold before a plant completes |
| `burnTime` | 45 | s | `:233` | a lane lamp's life |
| `lampRadius` | 7.0 | u | `:234` | how far a lamp holds a shadow volume back |
| `shadowAdvance` | 1.2 | u/s | `:235` | a front's speed in the dark |
| `shadowRecede` | 2.0 | u/s | `:236` | a front's speed under a lit lamp |
| `hitCost` | 5 | oil | `:237` | one touch by a front |
| `hitPush` | 3.0 | u | `:238` | how far that touch throws you |
| `pushTime` | 0.25 | s | `:239` | over how long |
| `hitCooldown` | 0.8 | s | `:240` | between touches |
| `hitRadius` | 1.2 | u | `:241` | how close the front must be to touch |
| `respawnOil` | 20 | oil | `:242` | what you come back with |
| `snuffTime` | 1.0 | s | `:243` | the fade before the respawn |
| `volumeMaxFront` | 16 | u | `:244` | the front's ceiling |
| `refillRange` | 2.6 | u | `:247` | how close a wick font must be to press |
| `refillAmount` | 20 | oil | `:248` | one press |
| `refillCooldown` | 3.0 | s | `:249` | the lockout after a press |
| `dripRange` | 2.2 | u | `:250` | how close a wick font must be to drip |
| `dripRate` | 0.5 | oil/s | `:251` | the drip |

`setOil` (`src/game/wick.js:73`) clamps both ends and rounds for the HUD
(`Math.round`, `:75`); `addOil` (`:80`) is `setOil(oil + delta)`, so nothing in
the district can push the reserve out of `[0, 100]` (`test/wick.test.js:107`).
The reserve starts at `WICK.startOil` (`:57`) and `setOil(oil)` is called once
at the end of construction (`:382`) so the counter reads 60 before the first
frame.

### 4.4 The wick fonts

Three, at `LANE.fontStations = [0.122, 0.456, 0.789]` of the lane's length
(`src/config.js:197`), on the sides `fontSides = [1, -1, 1]` (`:198`) at
`fontOffset` 2.1 (`:199`); the comment at `:193`–`196` says each fraction is
midway between two posts so a font and a post never crowd each other. Each is a
basin `CylinderGeometry(0.5, 0.42, 0.3, 10)` at `PAD_Y + 0.15` and a rim
`TorusGeometry(0.52, 0.09, 6, 12)` at `PAD_Y + 0.32`, with a collider of radius
0.5 and half-height 0.16 (`src/world/lane.js:371`–`394`); `lane.fonts` is
`[{x, z, notch}]` with `notch` 1 to 3 (`:394`). `test/lane.test.js:111`
asserts three fonts, each between r 48 and r 70, each 1.5–3.2 u off the spine,
none within 0.8 u of a post, and one basin mesh per font.

Two ways to get oil, both only at a font:

| verb | key | range | gain | lockout | guards | line |
| --- | --- | --- | --- | --- | --- | --- |
| draw | `E` | `refillRange` 2.6 | 20 | 3 s | cooldown, snuffing, driving, no font in range, reserve already full | `src/game/wick.js:159`–`168` |
| drip | none | `dripRange` 2.2 | 0.5/s | none | no fonts, reserve full | `:171`–`180` |

`nearestFont` (`:145`) walks the list with `bd` starting at `refillRange`, so a
draw needs a font within 2.6 u; `drip` uses `<= dripRange` (`:175`) and adds
`dripRate * dt` (`:176`), returning after the first font in range. The drip has
no lockout: 100 oil from empty is 200 s of standing at a basin.
`test/wick.test.js:373` the 20-and-3-s draw; `:397` that a draw away from a font
or with a full reserve does nothing; `:412` the drip to the cap; `:427` that
the drip only runs at a font; `:527` that an empty reserve is snuffed even at a
font — the snuff test runs before the drip in the frame (`:373` then `:375`).

### 4.5 Planting on a dead post

`LANE.postCount = 9` (`src/config.js:179`), `postOffset = 2.1` (`:180`),
`plantRange = 2.2` (`:200`). The nine posts are built in
`src/world/lane.js:256`–`281`: arclength `s = ((i + 0.6) / 9) * laneLength`
(`:261`), alternating sides `i % 2 === 0 ? -1 : 1` (`:265`), offset
`side * 2.1` along the lane's normal (`:266`), a pole `CylinderGeometry(0.09,
0.12, 1.6, 6)` at `PAD_Y + 0.8` (`:258`, `:271`), a cage `CylinderGeometry(0.26,
0.26, 0.5, 8, 1, true)` at `PAD_Y + 1.85` (`:259`, `:276`) and a collider of
radius 0.18 and half-height 1.6 (`:279`); each post is `{x, z, side, notch: i +
1}` (`:280`).

`laneLength` is the sum of the spine's segments (`src/world/lane.js:147`–`152`)
over the seven-point waypoint table, r 50 to r 68 at 202.5°–210°
(`src/config.js:182`–`190`). Measured from those points it is **20.53 u**; the
district's prose calls the lane 22 u and the test records the difference as a
rounding in the waypoint table (`test/lane.test.js:84`–`86`, asserting only
`20 < laneLength < 23`). The nine arclengths that follow from `:261` —
computed, not constants in the code — are 1.37, 3.65, 5.93, 8.21, 10.49, 12.78,
15.06, 17.34 and 19.62, i.e. r 51.4 to 66.0; the three fonts sit at s = 2.50,
9.36 and 16.20.

| the plant | value | line |
| --- | --- | --- |
| key | `E`, the same key as the draw and the station interact | `src/ui/controls.js:59`–`65` |
| also a touch button | `#btn-plant` (`index.html:136`) | `src/ui/controls.js:251` |
| reach | `LANE.plantRange` 2.2 u, unlit posts only | `src/game/wick.js:186`–`198` |
| start | `beginPlant` sets `holding`, `holdT = 0`, `holdPost` | `:201`–`208` |
| refuses | while driving or snuffed | `:202` |
| hold | `holdT += dt`, completes at `WICK.holdTime` 0.35 s | `:329`–`335` |
| cost | 10 oil, refused under it | `:214`–`215` |
| the lamp | `buildLamp(post.x, post.z, {y: padY, burn: 45, track: false, color: 0xffb65c, intensity: 6, distance: 14})` | `:217`–`224` |
| sound | `sfx.ignite()`, falling back to `sfx.pickup()` | `:227`–`228` |
| a lit post is never planted twice | `:213`, `test/wick.test.js:180` | |

The hold is not a hold in the key-down sense: `beginPlant` starts the timer and
`update` completes it 0.35 s later whether or not the key is still down — there
is no keyup handler for the plant (`src/ui/controls.js:83` only deletes the key
from the `keys` set).

### 4.6 The shadow volumes

Four, at `LANE.volumeStations = [0.32, 0.5, 0.66, 0.82]` of the lane's length
(`src/config.js:192`), built at `src/world/lane.js:402`–`409`. Each is seeded
`{x, z, dx, dz}` where `(dx, dz)` is the unit vector **from the volume toward
the gate** (`:406`–`408`), so the front advances back down the lane at the
player. `test/lane.test.js:159` asserts 3 to 5 volumes, all inside the wedge.

In `src/game/wick.js` each volume becomes a group with a `BoxGeometry(
laneHalfWidth * 2, 2.6, 1)` body and a `PlaneGeometry(...)` edge plate, both at
`y 1.3`, placed at `padY + 0.04` and yawed by `atan2(dx, dz)` (`:102`–`119`);
the state is `{...v, front: 0, g, body, edge}` (`:121`). `placeVolume` (`:128`)
scales the body's z by the front, moves the edge to the front and hides the
group below `front > 0.01` (`:133`). The two pure rules are exported so the
tests can drive them alone (`:21`–`41`):

| rule | definition | line |
| --- | --- | --- |
| `volumeLit(lamps, x, z, radius = WICK.lampRadius)` | true if any lamp with `lit !== false` is strictly inside `radius` | `:27`–`33` |
| `stepFront(front, dt, lit)` | `lit ? front - 2.0 * dt : front + 1.2 * dt`, clamped to `[0, 16]` | `:38`–`41` |

`test/wick.test.js:439` asserts 6.9 u is in the light and 7.1 u is dark, and
that an empty list and a `lit: false` lamp light nothing; `:452` asserts
`stepFront(0, 1, false) === 1.2`, `stepFront(10, 0.5, false) === 10.6`,
`stepFront(10, 1, true) === 8`, the floor at 0 and the ceiling at
`volumeMaxFront`. A front at the ceiling of 16 u is 16 u of lane against a lane
of 20.53 u. Only the *planted* lamps count: `litLampNear` calls
`volumeLit(planted, ...)` (`:137`–`139`), so a carried lamp planted with `L`
does nothing to the shadow — the lane answers only to lamps on its own posts —
and a lamp that burns out stops counting because `updateLamps` sets `lit =
false` (`src/game/lamps.js:103`), which `test/wick.test.js:230` asserts.

**A touch.** Each frame, for each volume with `front > 0.01` and no snuff
running, the front sits at `v.x + v.dx * front` (`:362`–`363`) and the test is
`Math.hypot(pt.x - fx, pt.z - fz) < WICK.hitRadius`, 1.2 u, with `hitCool <= 0`
(`:365`). `hit` (`:235`) sets the cooldown to 0.8 s (`:236`), takes 5 oil
(`:237`) and pushes you along the horizontal vector away from the front —
falling back to the volume's own direction if that vector is shorter than 1e-3
(`:242`–`246`) — at `hitPush / pushTime` = 3.0 / 0.25 = **12 u/s** (`:249`),
integrated over 0.25 s at `:339`–`348`. `test/wick.test.js:251` asserts the 5
oil and the 3-unit displacement; `:267` that a hit never takes oil below 0.

**The snuff.** `if (oil <= 0 && snuffT <= 0) snuffT = WICK.snuffTime` (`:373`),
a 1.0 s fade, after which `respawn` (`:254`) clears `snuffT`, `holding`,
`holdPost`, `push` and `hitCool` (`:255`–`259`), unlights every post and drops
its lamp reference (`:260`–`263`), empties `planted` (`:264`), calls
`extinguishAll()` (`:265`), resets every front to 0 (`:266`–`269`), sets oil to
`WICK.respawnOil` 20 (`:270`) and puts the player at the Wicket Gate at `padY +
1.1` (`:271`–`274`). `test/wick.test.js:276` asserts the whole of that: snuffed
at 0, still snuffed at 0.2 s, back at 1.2 s with 20 oil, no post lit, nothing
planted.

**The prompt.** `updatePrompt` (`:304`) returns early if the player is driving
or near a station or the car (`:305`), because `src/game/loop.js` writes those
prompts first and the lane may only win the frame. Its three strings are `E —
draw oil at the wick font` (`:310`), `E — light this post (10 oil)` (`:314`) or
`No oil — draw some at a wick font` (`:315`) at a post, and `FIRST_STEPS.lane`
— `Light the posts on Lamplighter's Lane` (`src/config.js:142`) — anywhere in
the wedge until the first lamp is lit (`:316`, with `hinted` set at `:226`).
`test/wick.test.js:468`, `:487` and `:508` assert the strings, the first-step
hint, and that the prompt is left alone while a station or the car has it.

### 4.7 The lore card, and one wiring defect

`updateLore` (`:281`) shows `LANE_LORE` in the note panel once per page load
within 3.2 u of the landmark for 14 s (§3). It is the lane's only reading.

One thing a reader of this code should know, because it changes what §4.4–4.6
describe: **the Wick Rule's frame tick is not called from the loop at this
commit.** `createWick` returns an object whose tick is named `update`
(`src/game/wick.js:384`–`400`), but `src/main.js:354` destructures `const {
updateWick, beginPlant, drawOil } = wick;`, so `updateWick` is `undefined`;
`src/game/loop.js:26` takes it as a dependency and `:231` calls `if (updateWick)
updateWick(dt)` — a guard that is false, so the call is skipped without an
error. Nothing else in `src/` calls `wick.update`. The two verbs that *are*
wired — `beginPlant` and `drawOil`, through `src/main.js:459`–`460` into
`src/ui/controls.js:62`–`63` — still fire, but the hold timer, the push, the
cooldowns, the snuff fade, the shadow fronts and the drip advance only inside
`wick.update`. The unit tests call it directly (`test/wick.test.js:88`), which
is why they pass. Whether this is deliberate or an extraction slip is **not
stated**; it is recorded here as a reading of `src/main.js:354` against
`src/game/wick.js:384`. This chapter was written from the source without
running the browser test, and the numbers in §4.3–4.6 are the numbers the
module implements.

### 4.8 Tuning tables — lamps, oil and the lane

The Wick Rule's twenty-one constants are in §4.3's table; `test/wick.test.js:328`
deep-equals thirteen of them and asserts `LANE.plantRange === 2.2`. What
follows is what that table does not already carry.

| tunable | file:line | value | unit | note |
| --- | --- | --- | --- | --- |
| lamps carried | `src/game/lamps.js:17` | 3 | — | `MAX_LAMPS`; HUD default `index.html:109` |
| plant radius | `src/game/lamps.js:23` | 120 | u | `PLANT_RADIUS`, the slab's half-extent (`src/core/physics.js:18`) |
| keep-out | `src/game/lamps.js:156` | 3 | u | against every placed lamp |
| lamp light | `src/game/lamps.js:48`–`49` | intensity 24, distance 20 | — | decay 2 (`:74`) |
| lamp colour | `src/game/lamps.js:47` | `0xffd9a0` | — | the lane's are `0xffb65c`, intensity 6, distance 14 (`src/game/wick.js:221`–`223`) |
| ground pool | `src/game/lamps.js:78` | radius 7, opacity 0.3 | — | |
| pole | `src/game/lamps.js:54` | 1.9 tall, r 0.07→0.1 | u | 8 sides, base at `y 0.95` |
| bulb | `src/game/lamps.js:61` | r 0.22 | u | 10 × 8 segments, at `y 2.0` |
| save cap on read | `src/game/save.js:24` | 16 | entries | the module takes only the first three (`src/game/lamps.js:139`) |
| posts, fonts, volumes | `src/config.js:179`, `:197`, `:192` | 9, 3, 4 | — | the lane's own geometry, Volume 2, Chapter 1 |

**Derived, not stored.** Arithmetic the code computes rather than declares:

| figure | derivation | value |
| --- | --- | --- |
| lane length | the sum of the seven spine segments, `src/world/lane.js:147`–`152` | 20.53 u |
| push speed | `hitPush / pushTime` = 3.0 / 0.25, `src/game/wick.js:249` | 12 u/s |
| oil per second of lane light | `plantCost / burnTime` = 10 / 45 | 0.222 oil/s |
| a full reserve in lamps | `oilCap / plantCost` = 100 / 10 | 10 lamps, 450 s of burn |
| a full reserve from empty, at a font | `oilCap / dripRate` = 100 / 0.5 | 200 s |
| a full reserve from the start | `(oilCap - startOil) / dripRate` = 40 / 0.5 | 80 s |
| the start to the 10-oil floor | `(startOil - plantCost) / dripRate` = 50 / 0.5 | 100 s |

---

## 5. The economy of time

A collectible is not paid for in points. There is no score in this build. What
a collectible costs is **seconds** — of walking, of holding a key, of standing
at a basin, of reading a panel that will not wait — and every one of those
costs is a number in the source. This section takes the four real time costs
the code implements (travel, the note panel, the lamp burn, the oil drip and
lockout) and reduces them to exchange rates: seconds of play per stone, per
note, per lamp lit, per oil unit.

Two rules apply throughout. **Where the code fixes a number, the number is
quoted with its line** — no figure here is a playtest value, because the
playtest has not been run (`docs/playtest.md`). **Where a rate is a design
choice the code merely enacts, it is marked:** `not stated` means the constant
exists but no document, comment or test says why it has that value; `proposed`
means the figure is this chapter's suggestion and is not in the build.

### 5.1 The five clocks

The build keeps five clocks, and they are not synchronised. Three of them are
driven by the frame's `dt`, one by `performance.now()`, and one by the player's
reading speed.

| clock | what it measures | driven by | where | resolution |
| --- | --- | --- | --- | --- |
| **run clock** | the whole run, start button to win | `performance.now()` difference | `src/game/game.js:268`–`270` | floored to whole seconds for the HUD (`fmtTime`, `game.js:258`–`263`) |
| **simulation clock** | physics and every timer in the table below | `dt`, clamped to 0.05 s | `src/game/loop.js:165` | 1/60 s fixed steps (`loop.js:211`–`221`) |
| **panel clock** | how long a note or a lore card stays on screen | `dt` | `src/world/notes.js:150`–`153`; `src/game/wick.js:291`–`294` | 8 s and 14 s |
| **lamp clock** | the burn of a lane lamp | `dt` | `src/game/lamps.js:97`–`112` | 45 s, dimming over the last 8 |
| **oil clock** | the drip and the draw lockout | `dt` | `src/game/wick.js:171`–`180`, `:337` | 0.5 oil/s; 3 s |

The run clock is the only one the player sees, and it is the only one that does
**not** slow down. `dt = Math.min(raw, 0.05)` (`loop.js:165`) means that below
20 fps the world advances at most 50 ms per rendered frame while the HUD keeps
counting real seconds from `game.startAt` (`src/ui/controls.js:90`). Every
timer in the lamp, oil and panel clocks therefore stretches under load and the
time-trial does not. On the sandbox this chapter was written on, which renders
at about 0.4 fps, the stretch is twentyfold; on a 60 fps machine the clamp never
bites. The asymmetry is a fact of the code, not a claim about intent.

### 5.2 The travel clock

Three numbers set what a second of movement is worth, and one easing curve
sets what a burst is worth.

| how you move | speed | where |
| --- | --- | --- |
| walk | 5.5 u/s | `loop.js:334` (`keys.has("ShiftLeft") ? 9 : 5.5`) |
| sprint (`ShiftLeft`) | 9 u/s | `loop.js:334` |
| dash | ×3 while `now < game.dashUntil` | `loop.js:333`–`334`, `game.js:445`–`452` |
| car | 24 u/s | `src/game/car.js:28` (`maxSpeed: 24`) |
| car boost (`ShiftLeft`, ≥ 5 stones) | ×1.5, so 36 u/s | `car.js:314`, `:317` |

The dash is not the 3 × 0.3 s its constants suggest. The velocity is eased into
its target every frame with `ease = 1 - Math.pow(0.0009, dt)`
(`loop.js:392`–`394`), a time constant of 0.143 s at 60 fps, and the dash
window is only 0.3 s (`game.js:450`) with a 1.2 s cooldown (`game.js:449`).
Simulating the loop's own easing over one 1.2 s cycle — 0.3 s of dash target 27
then 0.9 s of target 9, starting from 9 — the hero peaks at **23.06 u/s**, not
27, and covers **16.2 u** in the cycle against **10.8 u** for sprinting alone:
a 50 % gain, not a 200 % one. The dash also requires two stones (`game.js:446`),
so this is the speed a player has after their second pickup, not before it.

Distances come from the seeded placement code, not from a map. The six stones
sit on a ring of radius `13 + sr() * 12`, i.e. **13–25 u** from the plaza centre
(`game.js:82`), 60° apart with up to ±0.275 rad of jitter (`game.js:81`). The
eight notes sit on a ring of `15 + nr() * 9`, i.e. **15–24 u** (`notes.js:83`),
45° apart with up to 0.6 rad of jitter (`notes.js:82`), each pulled inward in
1 m steps until its pickup circle clears every tower (`notes.js:45`–`59`). The
player spawns at **(0, 1.1, 12)** (`src/core/physics.js:76`).

A 20,000-seed sweep of those two generators, with a nearest-neighbour tour
starting from the spawn, gives the walking distances below. The note figures are
an **upper bound**: `clearOfTowers` only ever moves a note inward, toward the
spawn, and the sweep does not apply it. Both figures are straight-line: the
tower ring is r 22–44 (`notes.js:14`–`16`), which the outer stones at r 22–25
overlap, so the real path is longer.

| route | min | p10 | median | p90 | max |
| --- | --- | --- | --- | --- | --- |
| spawn → nearest note | 3.0 | 5.1 | **8.2 u** | 11.3 | 15.4 |
| spawn → nearest stone | 1.0 | 3.9 | **8.3 u** | 12.3 | 16.9 |
| spawn → all 8 notes (tour) | 85.9 | 103.0 | **111.7 u** | 120.1 | 134.7 |
| spawn → all 6 stones (tour) | 68.3 | 90.9 | **102.7 u** | 113.7 | 141.4 |
| spawn → the Wicket Gate (fixed) | — | — | **53.75 u** | — | — |
| gate → Lamplighter's Lamp (fixed) | — | — | **21.35 u** | — | — |

The gate is at r 48, θ 202.5° (`config.js:167`, `:170`), i.e. (−44.35, −18.37);
the lane's own spine runs 20.53 u from r 50 to r 68 (`config.js:182`–`190`,
summed by `lane.js:147`–`152`). The nearest-note median of 8.2 u agrees with the
4–13 m range `docs/first-minute.md` records over 50 seeds.

### 5.3 Seconds per stone

The stone pickup radius is 1.9 u (`game.js:545`), so the last 1.9 u of every
leg need not be walked. With a median tour of 102.7 u over six stones:

```
travel per stone  = 102.7 / 6                  = 17.1 u
walking per stone = (17.1 - 1.9) / 5.5         = 2.8 s
sprinting per stone = (17.1 - 1.9) / 9         = 1.7 s
```

So **one stone is worth about 17 units of walking, or 2–3 seconds of it**, plus
whatever the bots charge on the way. The four bots patrol rings of 13, 16, 19
and 22 u at 0.22–0.37 rad/s (`game.js:145`–`153`) — the same annulus the stones
and the notes occupy — and a touch costs 12 health (`game.js:561`) with a 0.9 s
damage gate (`game.js:316`). At 0 health the player is put back at the spawn
with full health (`game.js:330`–`334`), which costs the whole walk again. The
sentinel is worth 14 health a touch (`game.js:595`).

The sixth stone is the expensive one, because it opens the gate and arms the
sentinel (`game.js:422`–`431`) and the win then needs four repulsor blasts of
25 damage each against 100 health (`game.js:469`, `:254`) at a 0.55 s cooldown
(`game.js:458`), from within 45 u and inside a 0.82 dot cone (`game.js:468`).
The blasts need three stones to be unlocked (`game.js:455`).

### 5.4 Seconds per note

A note is not free the moment it is picked up. Collection is automatic inside
2.2 u (`notes.js:133`), and the pickup opens the note panel for **8 seconds**
(`notes.js:118`) with the panel text set from `src/content.js`.

| cost | value | where |
| --- | --- | --- |
| walking, per note | (111.7 / 8 − 2.2) / 5.5 = **2.3 s** | §5.2, `notes.js:133` |
| sprinting, per note | (111.7 / 8 − 2.2) / 9 = **1.4 s** | §5.2 |
| panel time, per note | **8.0 s** | `notes.js:118` |
| words per note | 16–21, **150 words for all eight** | `src/content.js` `NOTES` |

Reading is the dominant cost, and the code's 8 s is almost exactly a 200 wpm
read of a median 19-word note: 19 / 200 × 60 = 5.7 s. At 200 wpm the eight
notes are 45 s of reading against 12.4 s of sprinting to reach them — **78 % of
the cost of the note economy is the panel, not the walk**. At 300 wpm the
reading drops to 30 s and the ratio is 71 %.

Two facts about the panel matter for the clock, both read from the code.

- **The panel does not pause anything.** `isPanelOpen()` is true only for a
  station panel (`src/ui/interaction.js:34`, `:46`, `:93`), and the note panel
  never sets it. The run clock is `performance.now()` and keeps counting;
  movement is not gated (`loop.js:340` tests `getPanelOpen()`); the bots and the
  sentinel keep updating. Reading is paid for in run time.
- **The panel hides itself after 8 s** (`notes.js:150`–`153`). A slow reader who
  misses it cannot reopen it in the 3D view; the same text is available in Read
  mode (`?read`, `src/ui/readMode.js`), which is outside the run entirely.

The lane's lore card is the outlier. `LANE_LORE` is **251 words** (179 in
`note`, 72 in `station`), it opens within 3.2 u of the landmark
(`config.js:201`, `wick.js:284`), and it hides after **14 s** (`wick.js:289`).
14 s at 251 words is a 1,075 wpm reading rate. A 200 wpm reader needs 75 s. The
card is the one piece of text in the build that the panel clock cannot pay for,
and there is no second chance at it in the same life.

### 5.5 Seconds per lamp lit

The lane's lamps are the only thing oil buys. Every number is in `WICK`
(`config.js:228`–`252`) and `LANE` (`config.js:162`–`202`).

| quantity | value | where |
| --- | --- | --- |
| cost to light one post | 10 oil | `config.js:231` (`plantCost: 10`) |
| hold to light it | 0.35 s | `config.js:232` (`holdTime: 0.35`) |
| burn time | 45 s | `config.js:233` (`burnTime: 45`) |
| light radius | 7.0 u | `config.js:234` (`lampRadius: 7.0`) |
| posts in the lane | 9 | `config.js:179` (`postCount: 9`) |
| reach to plant | 2.2 u | `config.js:200` (`plantRange: 2.2`) |
| reach to draw oil | 2.6 u | `config.js:247` (`refillRange: 2.6`) |
| reach for the drip | 2.2 u | `config.js:250` (`dripRange: 2.2`) |
| dim window before it dies | 8 s | `lamps.js:34` (`DIM_TIME = 8`) |

Posts are at `((i + 0.6) / 9) × laneLength` along the spine, alternating sides by
`postOffset = 2.1` (`lane.js:260`–`266`, `config.js:180`), which puts them
4.78–5.14 u apart — **0.87–0.93 s of walking at 5.5 u/s**. Adding the 0.35 s
hold, one post costs about **1.25 s of player time plus 10 oil**. The nine-post
row is 90 oil and about 11 s of planting, before the walk from the gate.

The oil side of the exchange:

```
drip:   0.5 oil/s                       (config.js:251)
        10 oil / 0.5 oil/s        = 20.0 s standing at a font
draw:   20 oil per press, 3 s lockout   (config.js:248, :249)
        20 / 3                    =  6.7 oil/s while the key is being tapped
        10 oil at that rate       =  1.5 s of lockout
```

So **one lamp lit is 20 s of standing at a wick font, or 1.5 s of key-tapping,
and it buys 45 s of a 7-unit light**. The drip-to-burn ratio is 45 / 20 = 2.25:
the font gives back a little more than twice the time it takes. The
key-tap-to-burn ratio is 30:1, which is the single most generous conversion in
the build. Whether 2.25 or 30 is the intended rate is **not stated**.

The burn is a real 45 s of light and an irreversible 10 oil. `wick.js` sets
`post.lit = true` when the post is planted (`:216`) and resets it in exactly
one place: `respawn()` (`:261`). `lamps.js` sets the *lamp's* `lit` false when
the burn runs out (`:103`) — which is what stops the light and stops the shadow
volumes being held (`wick.js:27`–`33` tests `l.lit === false`) — but the post
stays `lit` in `wick.js` for the rest of the life. `nearestPost` skips lit posts
(`wick.js:190`), so **a burnt-out post cannot be re-lit until the player is
snuffed**, and `respawn()` is the only thing that clears the row. That makes
the nine posts a one-way spend of 90 oil per life rather than a 90-oil-per-45-
seconds upkeep bill, and it makes the snuff the only reset button in the
district.

The three lamps the player carries (`MAX_LAMPS = 3`, `lamps.js:17`) are outside
this economy entirely. They are planted with no `burn` option, so `burn` is `0`
(`lamps.js:50`), they go into `placedLamps` rather than `timedLamps`
(`lamps.js:91`–`92`), `updateLamps` never touches them (`:97`), they cost no
oil and they are written into the save (`:134`). They are permanent and free, and
they do not hold a shadow volume — `volumeLit` is called on `planted` only
(`wick.js:137`–`139`).

### 5.6 Seconds per oil unit

Taking the drip as the base unit of oil income:

| one oil is worth | arithmetic | where |
| --- | --- | --- |
| 0.5 s of dripping | 1 / 0.5 | `config.js:251` |
| 0.15 s of key-tap lockout | 3 s / 20 oil | `config.js:248`–`249` |
| 4.5 s of lane lamp light | 45 s / 10 oil | `config.js:231`, `:233` |
| 0.2 of a shadow hit | 1 / 5 | `config.js:237` (`hitCost: 5`) |
| 0.5 s of a snuff | 1.0 s fade, all oil gone | `config.js:243`, `wick.js:373` |

| the reserve | oil | buys | where |
| --- | --- | --- | --- |
| start of a life | 60 | 6 posts = 270 s of light | `config.js:230` |
| after a snuff | 20 | 2 posts = 90 s of light | `config.js:242` |
| cap | 100 | 10 posts = 450 s of light — more than the lane has | `config.js:229` |
| the whole row | 90 | 9 posts; 1.5 reserves, so two draws from a cold start | `config.js:179`, `:231` |

A shadow hit is 5 oil (`config.js:237`) and a 3 u push over 0.25 s
(`config.js:238`–`239`) with a 0.8 s cooldown (`:240`) and a 1.2 u touch radius
(`:241`) — 10 s of dripping per hit. A snuff is a 1.0 s fade (`:243`) and then
`respawn()` (`wick.js:254`–`275`): every post dark, every front back to 0, oil
set to 20, player back at the gate. **Oil is not persisted.** `createWick`'s
deps carry no `save` (`wick.js:44`), so a reload restores 60 oil whatever the
lane was doing. The carried lamps are persisted; the oil is not.

The shadow fronts the oil is spent against advance at 1.2 u/s in the dark and
recede at 2.0 u/s under a lit lamp, capped at 16 u (`config.js:235`–`236`,
`:244`, `wick.js:38`–`41`). The four volume stations sit at 0.32, 0.5, 0.66 and
0.82 of the lane's length (`config.js:192`), and each front runs toward the
gate (`lane.js:403`–`409`). Their straight-line distance to the gate, and the
time a front left alone needs to reach it:

| volume | at s = | distance to gate | time to reach the gate | nearest post | posts within 7.0 u |
| --- | --- | --- | --- | --- | --- |
| 0 | 6.57 u | 8.46 u | **7.0 s** | post 2, 2.50 u | 0, 1, 2, 3, 4, 5 |
| 1 | 10.27 u | 11.76 u | **9.8 s** | post 4, 2.11 u | 1, 2, 3, 4, 5, 6 |
| 2 | 13.55 u | 14.88 u | **12.4 s** | post 5, 2.14 u | 3, 4, 5, 6, 7, 8 |
| 3 | 16.84 u | 17.91 u | **14.9 s** | post 7, 2.16 u | 4, 5, 6, 7, 8 |

Every volume's nearest post is 2.11–2.50 u away, well inside the 7.0 u radius,
and each post covers four to six of the four volumes — the light radius is
generous enough that a single well-placed lamp holds more than one front. The
16 u cap is reached in 13.3 s, so a front that is ignored parks at the cap
rather than running forever.

### 5.7 What a minute of play buys

Sixty seconds of wall clock on the HUD, at the rates above:

| the minute spent | what 60 s buys | arithmetic |
| --- | --- | --- |
| walking | 330 u | 60 × 5.5 |
| sprinting | 540 u — 5.3 stone tours | 60 × 9 |
| sprinting with a dash each 1.2 s (≥ 2 stones) | 810 u | 60 × 13.5 (§5.2) |
| reading notes | 7.5 note panels; all eight need 64 s | 8 × 8 s (`notes.js:118`) |
| standing at a wick font | 30 oil = 3 posts = 135 s of light | 60 × 0.5; 30 / 10 × 45 |
| tapping the draw key | 400 oil of demand against a 100 cap | 60 / 3 × 20 |
| in the car | 1,440 u | 60 × 24 |
| in the car, boosted (≥ 5 stones) | 2,160 u | 60 × 36 |

The two statements the numbers will support:

- **A minute is more than a stone tour.** The whole six-stone tour is 102.7 u,
  11.4 s at a sprint. A minute of travel is 5.3 of those. What makes the run
  long is not distance; it is the sentinel, the bots, the reading and the
  player's own navigation.
- **A minute is not enough to read the game.** All eight note panels at their
  own 8 s are 64 s, and the lane's lore card alone would be 75 s at 200 wpm.
  The text is the only part of the build whose cost the code does not control.

The arithmetic floor for a win — every leg at a sprint, straight lines, no
obstacles, no bots, the sentinel taken the moment it appears:

```
stone tour, p10           90.9 / 9            = 10.1 s
approach to blast range   (75 - 45) / 9       =  3.3 s   (worst case, §5.3)
three blast cooldowns     3 × 0.55            =  1.7 s
                                            ----------
                                              ~15.1 s
```

The 3.6 s fly-in (`loop.js:12`) is inside the run clock (`controls.js:90`–`91`)
but is not a movement lock: `walk()` runs every fixed step regardless
(`loop.js:211`–`221`). So the floor is about 15 s, a clean run is nearer a
minute, and a first-timer is several minutes. **The last two figures are
estimates**; they rest on the geometry above and on nothing else.

### 5.8 Which of these rates is a design choice

Everything in `WICK` and `LANE` is a constant with no stated rationale — the
chapter can say what the rates are and not why they were chosen.

| rate | value | status |
| --- | --- | --- |
| 10 oil per post | `config.js:231` | **not stated** — no comment, no test pins it |
| 45 s burn | `config.js:233` | **not stated** |
| 0.5 oil/s drip | `config.js:251` | **not stated** |
| 20 oil per draw, 3 s lockout | `config.js:248`–`249` | **not stated** |
| 60 start oil, 100 cap, 20 respawn oil | `config.js:230`, `:229`, `:242` | **not stated** |
| 7.0 u lamp radius | `config.js:234` | **not stated** |
| 1.2 / 2.0 u/s shadow front | `config.js:235`–`236` | **not stated** |
| 5 oil a hit | `config.js:237` | **not stated** |
| 8 s note panel, 14 s lore card | `notes.js:118`, `wick.js:289` | **not stated** |
| target session length | — | **not stated** — no figure anywhere in the tree |
| target rate of stones or notes per minute | — | **not stated** |
| "one stone per 20 s of travel, one note per 8 s of reading" | — | **proposed** by this chapter as a way to state the budget; not in the build |
| a 90-oil row that can be re-lit | — | **proposed**; today a post is consumed for the life (§5.5) |
| a lore card sized to its 14 s panel | — | **proposed**; today 251 words against 14 s |

---

## 6. The session-shape table

What can a player actually reach in a session of a given length, in the build as
it stands? Every cell below is either a number read from the source or an
explicit estimate. The estimate column says what the estimate rests on.

The world is seeded from the date and hour — `worldSeed` is
`Number(new Date().toISOString().slice(0, 13).replace(/\D/g, "")) % 100000`
(`config.js:23`–`24`) — so **two sessions in the same hour are the same map**,
and the distances in §5.2 hold for the whole hour.

| session | the HUD reads | what is plausibly reached | the numbers behind it | confidence |
| --- | --- | --- | --- | --- |
| **1 min** | `TIME 0:59` | the first note; one to three stones; the walk to the gate and the first lamp lit | nearest note 8.2 u median → 1.5 s walk + 8 s panel; nearest stone 8.3 u → 1.5 s; spawn → gate 53.75 u → 9.8 s at 5.5 u/s; 60 start oil lights 6 posts without any drawing | **measured** (distances) + **estimate** (a stranger's pace; `docs/first-minute.md` puts the first note at 1–3 s of walking) |
| **3 min** | `TIME 2:59` | all six stones; the gate opens and the sentinel arms; a win is on the table | 6-stone tour 102.7 u → 11.4 s sprint; sentinel 100 hp / 25 per blast = 4 blasts at 0.55 s; blast needs 3 stones (`game.js:455`), 45 u range and a 0.82 cone (`game.js:468`) | **measured** (arithmetic floor ~15 s) + **estimate** (a first run will not be clean) |
| **5 min** | `TIME 4:59` | a win, the eight notes, and one pass down the lane | 8-note tour 111.7 u → 12.4 s sprint + 8 × 8 s of panels = 76 s; lane: 53.75 u in + 11 s of planting 9 posts + 90 oil (60 start + 2 draws at 3 s lockout) | **estimate** — rests on the sums, not on a playtest |
| **10 min** | `TIME 9:59` | the same content, replayed — but only after a page reload | `game.finished` is never cleared (`game.js:514`–`531`); "Play again" is `location.reload()` (`src/main.js:497`). Within the same hour the reload gives the same seeded map | **measured** (the reload rule) + **estimate** (whether a player bothers) |
| **20 min** | `TIME 19:59` | nothing new. The build has no system that generates content: six stones, eight notes, nine posts, four shadow volumes, one sentinel | the full inventory is the sum of the constants in `config.js:162`–`202` and `game.js:52`; oil is not persisted (`wick.js:44`), the posts reset only on a snuff, the lamps persist in the save | **measured** |

Three things the table makes visible.

1. **The build is a five-minute experience with a fifteen-second floor.** The
   whole of the content is a 102.7 u stone tour, a 111.7 u note tour, a 20.53 u
   lane and one sentinel. Five minutes is where the sums land.
2. **The lane is not a win.** There is no completion state for it: nothing
   checks whether all nine posts are lit, and `win()` (`game.js:514`) is
   reachable only through the sentinel. The district's only exit is the snuff.
3. **A second run costs a reload**, and inside the same hour it is the same
   map. The session that exceeds five minutes is a session of repetition, not
   of new content.

---

## 7. Acceptance test

Steps a tester can run by hand in a browser, in order, with no test runner and
no screenshots. Each step names what to look for; a failure of any check means
the collectible economy has changed and this chapter needs re-reading. The
console is the only tool used, and every value read from it is a value the code
exposes on `window.__p3d` (`src/main.js:586`).

**Setup.** `npm ci && npm run build && npm run preview`, or `npm run dev`, and
open the page in a desktop browser with the console available. Start from a
clean profile: DevTools → Application → Local Storage → delete every `p3d-*`
key, then reload. Confirm the console shows no errors on load.

1. **The counters are the ones this chapter describes.** Before pressing start,
   the HUD reads `STONES 0 / 6`, `TIME 0:00`, `BEST —`, `NOTES 0 / 8`,
   `LAMPS 3`, `OIL 60` (`index.html:103`–`110`). In the console,
   `__p3d.wick.getOil()` returns `60` — the `startOil` of `config.js:230`.
2. **Oil is not in the save.** `JSON.parse(localStorage.getItem("p3d-save"))`
   has the five keys `version`, `stones`, `notes`, `lamps`, `best` and no oil
   field (`save.js:28`). Plant a lamp, reload, and `OIL` is back to `60`.
3. **The walking speed is 5.5, and 9 with Shift.** Stand in the open plaza.
   In the console: `const a = __p3d.playerBody.translation()`; hold `W` for a
   full three seconds; `const b = __p3d.playerBody.translation()`;
   `Math.hypot(b.x - a.x, b.z - a.z)` should read about 15.7 units — 5.5 × 3
   less the 0.143 s easing ramp (`loop.js:392`). Repeat with `ShiftLeft` held
   and it should read about 25.7 (`loop.js:334`).
4. **The first note is the cheap win.** Walk into the nearest note (the `▲`
   marker points at it until one is taken, `src/ui/minimap.js:54`–`55`). The
   note panel appears, `NOTES` ticks to `1 / 8`, and
   `__p3d.noteItems.filter((n) => n.taken).length` is `1`. The marker's distance
   readout before the walk should be a single digit — the median is 8 m
   (`minimap.js:76`).
5. **The panel is on a clock and the run clock is not.** With the note panel
   open, watch `TIME`: it keeps counting. The panel disappears on its own about
   8 s after the pickup (`notes.js:118`). `TIME` must be 8 s further on than it
   was at the pickup.
6. **The stone radius is 1.9.** Walk to within about two metres of a stone and
   it is taken; `__p3d.stones.filter((s) => s.taken).length` increments
   (`game.js:545`). No key press is needed.
7. **The lane's start oil lights six posts.** Walk, or use the console to place
   the hero at the gate: `__p3d.playerBody.setTranslation({ x: -44.35, y: 3.1,
   z: -18.37 }, true)`. Read `OIL 60`. Hold `E` at each post for about half a
   second (`WICK.holdTime` is 0.35 s, `config.js:232`). After each, `OIL` drops
   by 10 and `__p3d.wick.posts.filter((p) => p.lit).length` goes up by one. The
   seventh post must refuse: `OIL` reads `0` after six, and the prompt switches
   to `No oil — draw some at a wick font` (`wick.js:315`).
8. **The drip is 0.5 a second.** Stand within 2.2 u of a wick font and press
   nothing. Note `__p3d.wick.getOil()` at a known moment and again 10 s later:
   it should have risen by about 5 (`config.js:251`). Read the counter: it is
   rounded for display (`wick.js:75`), so use the console value for the rate.
9. **The draw is 20 with a 3 s lockout.** Press `E` at the font twice within
   one second. The first press adds 20; the second does nothing. Wait 3 s and
   press again: another 20 (`config.js:248`–`249`).
10. **The burn is 45 s and the post does not come back.** Light one post and
    start a stopwatch. The lamp's light and its bulb dim over the last 8 s
    (`lamps.js:34`, `:108`–`110`) and it is dark at 45 s. Then, in the console,
    `__p3d.wick.planted[0].lit` is `false` but
    `__p3d.wick.posts.find((p) => p.lit)` is still a post — the post stays
    consumed for the life (§5.5). Stand at that post: there is no
    `E — light this post (10 oil)` prompt.
11. **The row is 90 oil.** Nine posts at 10 each. From the gate's 60 oil, two
    draws are needed: `60 + 20 + 20 = 100`, leaving 10.
12. **A snuff is the only reset.** Let the oil run to 0 (or draw it to 0 and
    stand still). After a 1.0 s fade (`config.js:243`) the hero is back at the
    gate, `OIL` reads `20`, every post is dark and
    `__p3d.wick.posts.filter((p) => p.lit).length` is `0` (`wick.js:254`–`275`).
    `TIME` has not stopped at any point.
13. **A win is four blasts.** Take all six stones: the gate disappears, the
    sentinel appears at (0, 5, −56) (`game.js:210`), the objective reads
    `Aegis shield armed — destroy the sentinel at the castle` (`game.js:431`).
    Four `F` presses aimed at it, 0.55 s apart, within 45 u, end the run
    (`game.js:469`, `:474`). The victory line reads `Time m:ss · best m:ss`
    (`game.js:529`).
14. **The note panel does not appear in the lane's lore card window.** Walk to
    within 3.2 u of the landmark at r 68, θ 210°: the panel opens for 14 s with
    a 251-word text (`wick.js:284`–`289`). Time it. A 200 wpm reader will not
    finish it — that is the finding, not a failure of the test.
15. **The lane has no completion state.** Light all nine posts. Nothing on
    screen changes, no objective is set, and `win()` is not reachable from the
    lane: a grep of `src/` for a check on the post count returns nothing.

A failure of any check above means one of the constants in §5 has moved. The
values to compare against are the tables in §5.1–§5.6, all of which carry the
file and line they were read from.

---

## 8. What is not stated

- **What a minute of play is supposed to buy.** There is no target anywhere in
  the tree: no comment, no test, no line in `docs/plan-queue.md` (the V4.4 entry
  at `:71`–`:72` says "what a minute of play should buy, the session-shape
  table" and nothing more), and no figure in `docs/playtest.md`. **Not stated.**
- **A target session length.** Nothing in the code or the docs says whether the
  game is meant to be a three-minute run or a twenty-minute one. **Not stated.**
- **Any target economy rate** — stones per minute, notes per minute, oil per
  minute. **Not stated.**
- **Why 10 oil plants a lamp, and why a lamp burns 45 s.** The two numbers set
  the whole of the lane's economy and neither carries a comment. **Not stated.**
- **Why the drip is 0.5 oil/s and the draw is 20 with a 3 s lockout** — a 30:1
  ratio between the two ways of getting oil. **Not stated.**
- **Whether the two oil incomes are meant to differ that much**, or whether the
  drip is a fallback for a player who cannot find the key. **Not stated.**
- **Whether a burnt-out post is meant to be re-lightable.** `post.lit` is set
  at `wick.js:216` and cleared only in `respawn()` at `:261`; no comment says
  whether that is the design or an oversight, and no test asserts either.
  **Not stated.**
- **Whether the 8 s note panel is meant to be a reading budget.** 8 s is very
  close to a 200 wpm read of the median note (5.7 s) but nothing says the
  number was chosen that way. **Not stated.**
- **Whether the lane's 251-word lore card is meant to be read in 14 s.** The
  text and the timeout are in two different files (`src/content.js:48`,
  `wick.js:289`) and neither refers to the other. **Not stated.**
- **Whether oil is meant to persist.** It does not (`wick.js:44` carries no
  `save`), while the three carried lamps do (`lamps.js:134`) and the best time
  does (`game.js:525`). **Not stated.**
- **Whether the lane is meant to have a completion state.** Nothing checks the
  nine posts, and there is no objective string for finishing the district.
  **Not stated.**
- **What the Lamplighter's Lamp at r 68, θ 210° is for.** Its glass has
  `emissiveIntensity: 0` (`lane.js:346`) and nothing in `wick.js` ever lights
  it. The lore card in `content.js` says "One lamp at the end that takes forty
  oil" — there is no 40-oil mechanic anywhere in `src/`: `WICK` (`config.js:228`
  –`252`) has no such cost and no code path subtracts 40 oil. **Not stated**
  which of the two is correct.
- **Whether the shadow volumes are meant to be held by the lamps the player
  carries.** They are not: `litLampNear` reads `planted` only
  (`wick.js:137`–`139`), which holds the lane's own timed lamps. **Not stated**
  whether that is deliberate.
- **Whether the note ring's tower-clearance rule is meant to keep the notes
  where they are.** `clearOfTowers` moves a note inward only (`notes.js:45`
  –`59`), so a note can end up at the same radius as another. No test pins the
  distribution. **Not stated.**
- **Whether the 0.05 s `dt` clamp is known to stretch the lamp and oil timers
  below 20 fps** while the run clock keeps real time (`loop.js:165`). Nothing
  in `docs/perf.md` or the suite mentions it. **Not stated.**

---

Line numbers above were read at commit `726f497` of `volumes/end-to-end` on
2 January 2027. Distances in §5.2, §5.5 and §6 were computed from the placement
code in `src/config.js`, `src/game/game.js`, `src/world/notes.js` and
`src/world/lane.js` over 20,000 seeds; the arithmetic in §5.3–§5.7 is shown in
full so it can be re-run by hand.
