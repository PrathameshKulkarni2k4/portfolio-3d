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
lamps and oil. It is Part A — sections 1 to 4. The economy of time, the
session-shape table, the acceptance test and the list of what is not stated are
Part B and are not written here.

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

That is Part A: the inventory, the stones, the notes, and the lamps and the
oil, with the numbers that price them.
