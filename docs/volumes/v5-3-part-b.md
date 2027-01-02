## 5. The ranking method

Every candidate is scored **value ÷ cost**, each an integer on the two scales
below. The score is a sorting device, not a measurement: it exists so that a
one-line accessibility gate outranks a forty-line particle system, and so the
reason a thing was dropped is written down rather than felt.

**Cost** is counted in the currencies this repo charges in: **lines and files**
(the diff a reviewer reads); **draw calls** (nothing in the repo caps them —
**not stated** — so the count is stated per candidate); **lights and particles**
(`docs/perf.md:43`: every additional point light joins the shader loop of every
lit material); **bytes** (`docs/perf.md:201` states the enforced
**1,000,000-byte** budget, enforced by `scripts/check-budget.mjs:28`). A new
dependency is not scored — it is rejected (§6.13).

**Value** is counted in **how often the player sees it** (per frame, per repeated
action, once a run) and **whether it fixes something the repo already says is
broken or unreadable** (a line in `docs/backlog.md`, `docs/accessibility.md`,
`docs/first-minute.md`, `docs/launch.md` or `docs/content-audit.md`).

**Cost tier** — 1: ≤ 10 lines, one file, no new draw call, light or asset. 2:
11–30 lines, or 1–3 new draw calls, or a second file. 3: > 30 lines, a new module,
> 3 new draw calls, or any new light, asset or dependency.

**Value** — 5: fixes a stated open ask in the repo's docs, visible every frame or
run. 4: fixes something the docs call unreadable, or an action with no feedback at
all. 3: visible on a repeated action that already has partial feedback. 2: pure
polish, seen often. 1: pure polish, seen rarely.

Ties break by: stated in a doc first; then fewer new draw calls; then the smaller
diff.

**Estimated versus read.** Every line, particle and draw-call count in §6 is an
**estimate**, marked **(est.)**, from reading the code on `volumes/end-to-end` —
no profiler, no browser (this sandbox renders at about 0.4 fps,
`docs/perf.md:108-112`). Anything the repo states is cited to its `file:line` and
is not marked est. Bundle arithmetic uses the measured **960,816 bytes** against
the **1,000,000** budget, leaving **39,184 bytes** (`docs/perf.md:201-204`).

One inconsistency, recorded because it is the budget this section spends: the
comment at `scripts/check-budget.mjs:23-24` says **960,618** bytes while
`docs/perf.md:202` says **960,816** — the script comment is stale by 198 bytes,
since `test/budget.test.js` syncs the budget, not the measured figure
(`docs/perf.md:236-238`).

**Verdicts.** *do now* = small, asked for by the repo, no new budget. *later* =
worth doing, but polish or it spends a draw call. *no* = the repo's own rules or
budgets argue against it, recorded in §6.12–§6.13 and §8.3.

---

## 6. The priority list

### 6.1 The table

| # | Effect | File it touches | Cost (est.) | Value | Verdict |
| --- | --- | --- | --- | --- | --- |
| 1 | Bloom honours reduce-motion | `src/game/loop.js:167-185` | 2–4 lines, 0 draw calls, **−1 full-screen fill** | 5 | **do now** |
| 2 | Weather particles honour reduce-motion | `src/game/game.js:634-652`, `src/main.js:360-381` | 4–6 lines, **saves 900 segments + 700 points** | 5 | **do now** |
| 3 | Lightning: one shared flash cap, and a reduce-motion gate | `src/game/loop.js:187-197`, `src/world/weather.js:37-85` | 12–18 lines, 2 files | 5 | **do now** |
| 4 | A glow sprite on the eight lore notes | `src/world/notes.js:62-103`, `src/main.js:236-246` | 10–25 lines, **1 or 8 draw calls**, 0 bytes | 4 | **do now** |
| 5 | A shockwave for the repulsor blast | `src/game/game.js:337-360, 454-488` | 20–30 lines, 1 draw call | 4 | **do now** |
| 6 | The sky rift pulses | `src/world/effects.js:13-23` | 8 lines, 0 draw calls | 2 | later |
| 7 | A dash trail | `src/game/loop.js:333-334` | 30–45 lines, 1 draw call, 32–64 particles | 3 | later |
| 8 | The gate dissolves on the sixth stone | `src/game/game.js:158-169, 423-425` | 15–25 lines, 0 draw calls | 2 | later |
| 9 | A halo sprite on each planted lamp | `src/game/lamps.js:45-94` | 10–14 lines, **up to 3 draw calls** | 2 | later |
| 10–11 | A car boost exhaust, and a portal-hop arrival flash | `src/game/car.js:66-76, 314-318`, `src/game/game.js:490-512` | 12–18 lines + 2 draw calls; 10–15 lines + 1–2 draw calls | 1 | later |
| N1 | A jump/air trail | `src/game/hero.js:212-215` | — | — | **no** (§6.12) |
| N2, N4 | Smoke on a lamp burning out; a brighter or wider bloom | `src/game/lamps.js:97-112`, `src/core/engine.js:51-57` | — | — | **no** (§8.3) |
| N3 | Any new full-screen pass or new dependency | `src/core/engine.js:49-150` | — | — | **no** (§6.13) |
| N5 | Any new `PointLight` for a VFX | `docs/perf.md:43` | — | — | **no** (§8.3) |

### 6.2 (1) Bloom honours reduce-motion — do now

**Sees.** With *Reduce motion* on, the halo on the rift, the torch, the stone
cores and the lamp bulbs stops being drawn.

**Hook.** `src/game/loop.js:167-185` already owns `bloom` — `bloom.strength =
0.4` at `:180`, `bloom.enabled = false` at `:183`. `settings` and `bloom` are
loop deps already (`src/main.js:560`, `:566`) and the setting is read three times
in that file (`src/game/loop.js:243`, `:273`, `:419`). One line there. The gap
is the repo's own: `docs/backlog.md:16-18` — "**Still open:** bloom, the
lightning flash (no flash-rate cap) and the weather particles ignore it."

**Cost (est.).** 2–4 lines, one file, plus one test. 0 draw calls and **−1
full-screen fill** (`docs/perf.md:44`) — the only candidate here cheaper at
runtime than not doing it; ~100 bytes of gzip (`docs/perf.md:206-209`).

**Risk.** The ladder only steps down, to `bloom.enabled = false`
(`src/game/loop.js:181-184`), so the two agree; the trap is a one-shot write the
ladder could overwrite. `index.html:197-198` promises only "no camera bob or
shake" — widen it.

**Acceptance.** Tick *Reduce motion*: the glow on the stone cores and the torch
head goes, untick and it returns. A `test/loop.test.js` case beside the intro
pair (`docs/accessibility.md:178-179`), with a stub `bloom`, asserts
`bloom.enabled === false` after one `animate()` tick.

### 6.3 (2) Weather particles honour reduce-motion — do now

**Sees.** With *Reduce motion* on and weather Rain, Storm, Fog or Snow, the rain
streaks and snow flakes stop being drawn; sky, fog and wet-floor roughness stay.

**Hook.** The particles update inside `updateGame`, not the loop — `driftSnow`
`src/game/game.js:649`, `updateLightning` `:650`, `updateClouds` `:651`,
`driftRain` `:652`. Visibility and count are already centralised three lines
above: `rain.visible`/`snow.visible` in `setWeather`
(`src/world/weather.js:176-177`) and the rain draw range each frame at
`src/game/game.js:634-636` (520 segments in rain, **900** in storm, 160 in fog, 0
in clear). So `rainCount = settings.reduceMotion ? 0 : rainCount` at `:634-636`
plus `snow.visible = false`. `createGame` has no `settings` dep
(`src/main.js:360-381`): one line there, one destructure at
`src/game/game.js:22-30`.

**Cost (est.).** 4–6 lines, two files, **negative** draw cost: 900 line segments
(`RAIN_COUNT`, `src/world/weather.js:142`) and 700 points (`SNOW_COUNT`, `:180`)
stop drawing, and `driftSnow` already early-returns on `!snow.visible` (`:203`).

**Risk.** `docs/backlog.md:17` names the item but no doc says what to do — hide,
thin or slow is **not stated**. No rule reads the particles: the Wick Rule reads
weather *state* (`getWeather()`), not the rain.

**Acceptance.** *Reduce motion* ticked, Storm selected with `G`: no rain crosses
the frame and the HUD still reads `Storm`. `test/weather.test.js` drives
`setWeather` headless, so assert `rainGeo.drawRange.count === 0`.

### 6.4 (3) One flash cap, and a reduce-motion gate for lightning — do now

**Sees.** A storm stops strobing the sky: the flash is fired by **two independent
timers**, neither capped against the other.

**Hook.** `src/game/loop.js:187-197` is the ambient flash, re-armed at `:190` to
`0.7 + Math.random() * 2` in storm and `4 + Math.random() * 8` otherwise, setting
`state.flashLevel` at `:191`, driving hemisphere and moon at `:195-196`, decaying
at `dt * 3.5` (`:194`) — about **0.29 s** a flash. `src/world/weather.js:37-85` is
the bolt: `state.flashLevel = 1` at `:65`, a 260-intensity `PointLight` at `:63`,
its own timer re-armed at `:81` to `1.1 + Math.random() * 1.8`.
`docs/accessibility.md:269-270` states both intervals and `:272-274` the gap:
"Nothing caps the rate and `prefers-reduced-motion` does not suppress it."

Each source alone is slower than the WCAG threshold the doc names
(`docs/accessibility.md:270-271`, three per second); together they are not — at
the storm minima a loop flash at t = 0 and t = 0.7 (`src/game/loop.js:190`) plus
a bolt at t = 0.1 (`src/world/weather.js:81`) is **three full-sky luminance
changes inside one second**.

**Cost (est.).** 12–18 lines, two files: a `lastFlashAt` field in `state` (which
already carries `flashLevel` and `shake`, `src/game/state.js:56-61`), read by both
sites, plus the gate on both. 0 draw calls added — bolt geometry
(`src/world/weather.js:18-29`) and the strike light (`:31-32`) exist.
`createWeather`'s deps (`src/main.js:200-205`) have no `settings`, so the gate is
one added dep or is read in the loop only.

**Risk.** `docs/accessibility.md:276-278` calls this "a decision rather than a
cleanup". Gating only `src/game/loop.js:189` leaves the bolt and its 260-intensity
light firing (`src/world/weather.js:63-64`) — two halves or not a fix. The cap
must be one **shared** timer.

**Acceptance.** In Storm with *Reduce motion* on, the sky never brightens and no
bolt is drawn; with it off, no one-second window holds more than three flashes —
reachable via `window.__p3d.setWeather(2)` (`src/main.js:586`).

### 6.5 (4) A glow sprite on the eight lore notes — do now

**Sees.** Eight cyan pages float at r 15–24 among the towers
(`src/world/notes.js:81-93`) with **no light and no glow sprite**: `pageMat` at
`emissiveIntensity: 1.4` (`:69-74`), `ringMat` `1.1` (`:75-79`), on a page
**0.5 × 0.66 m** (`:68`). The copy calls it "the glowing note"
(`docs/first-minute.md:33`, `:40`, `:97`), so the player is sent to find a glow
that in Clear daylight is a small dim plane.

**Hook.** `src/world/notes.js:87-93` is the per-note group (sprite at `y` 1.5,
`:92`). The helper exists — `addGlow(x, y, z, color, size, opacity)` at
`src/world/city.js:474-489`, on the shared 128 px radial texture at `:440-452` —
and reaches `createCamp` (`src/main.js:166`), `createLane` (`:169`) and
`createShafts` (`:507`), but not `createNotes` (`src/main.js:236-246`).

**Cost (est.).** 10–25 lines, two files. **8 draw calls** if one sprite per note
(`addGlow` returns one `THREE.Sprite`, `src/world/city.js:475-488`), or **1** as a
single `Points` cloud on the same texture. 0 bytes of asset; no light, so nothing
joins the shader loop (`docs/perf.md:43`).

**Risk.** Notes already spin and bob (`src/world/notes.js:130-131`) and the HUD
marker points at the nearest (`src/main.js:590-592`) — polish on a guided path,
hence 4 not 5. The glow must die with the note: `n.group.visible = false` at
`:136` covers a sprite parented into `g`, not a Points cloud.

**Acceptance.** At Clear midday, 20 m from the nearest note: it reads as a cyan
point against the ruins; pick it up and the glow goes with it.

### 6.6 (5) A shockwave for the repulsor blast — do now

**Sees.** The blast (third stone, `src/game/game.js:454-488`) is **invisible from
the player's side**: `sfx.blast()` at `:459`, the sentinel eye emissive rolled
5 → 9 and back at `:470-473`, every bot in a 26 m cone hidden at `:478-487`.
Nothing is drawn at the muzzle, along the cone, or on the bots.

**Hook.** The ring exists — `burstRing` at `src/game/game.js:337-360` (0.6/0.85
`RingGeometry`, additive, flat), animated over 0.7 s at `:626-632`. The cheap
version is a second ring built the same way, fired inside `blast()` at `:461-463`
where `origin` and `dir` are already computed.

**Cost (est.).** 20–30 lines, one file, 1 draw call, no light, no asset. Reusing
`burstRing` is **3 lines** and wrong: that one mesh is shared by the stone pickup
(`:420`), every note (`src/world/notes.js:137`), the secret relic
(`src/world/secret.js:59`) and the landing dust (`src/game/hero.js:213`), and
`burstAt` re-colours its material (`:355`) — a blast during a pickup would steal
its ring. A trap, not a saving.

**Risk.** The blast has a 0.55 s cooldown (`:458`) and exists only from three
stones (`:455`), so the risk is a stolen effect, not an overlapping one. The ring
is a ground ring (`rotation.x = -Math.PI / 2`, `:348`): from a 1.7 m camera it
reads as a shockwave on the floor ahead.

**Acceptance.** With three stones, aim at the plaza floor and fire: a ring
expands away from the hero for about half a second and fades, and a bot inside
26 m of the cone still vanishes.

### 6.7 (6) The sky rift pulses — later

**Sees.** The rift is the largest object in the sky —
`TorusGeometry(26, 0.45, 16, 96)` at `(0, 44, -30)`, `emissiveIntensity: 2.4`
(`src/world/effects.js:13-23`) — and it is **completely static**: nothing writes
to it after creation. It is returned at `src/world/effects.js:110` and
destructured at `src/main.js:194`, and the module's only per-frame consumers are
`driftEmbers` and `updateBirds`.

**Hook.** A `pulseRift(dt, t)` returned from `createEffects`
(`src/world/effects.js:110`), called from the per-frame block at
`src/game/loop.js:223-225` beside `driftEmbers`.

**Cost (est.).** ~8 lines: 4–5 in `src/world/effects.js` (a slow
`emissiveIntensity` oscillation, optionally a slow `rotation.z`), one call at
`src/game/loop.js:223-225`, one dep line at `src/main.js:537-539`. 0 draw calls,
0 lights, 0 particles, ~100 bytes of gzip.

**Risk.** It is motion, so it needs `settings.reduceMotion` — and
`createEffects`' deps (`src/world/effects.js:9-10`, only `doomGold`) have no
`settings`. `test/effects.test.js` asserts `emissiveIntensity === 2.4` and the
exact position, so the pulse must oscillate *around* 2.4.

**Acceptance.** Look up at the rift: its brightness breathes over a few seconds;
tick *Reduce motion* and it holds steady.

### 6.8 (7) A dash trail — later

**Sees.** Dash (second stone, `src/game/game.js:445-452`) sets
`game.dashUntil = now + 0.3` at `:450` and that is the whole visual story:
`src/game/loop.js:333-334` triples the walk speed while it lasts and `:433` widens
the field of view to 78; the cape shader's speed uniform
(`src/game/loop.js:236-237`) makes the cape flutter faster — the only body-side
cue.

**Hook.** The state is already readable in the walker as `dashing`
(`src/game/loop.js:333`). A pooled `Points` cloud emitted at the hero's feet
belongs in `src/world/effects.js`, which already owns a `Points` system
(`:27-51`), with the emit at `src/game/loop.js:235` beside `updateHero(dt)`.

**Cost (est.).** 30–45 lines, one file, 1 draw call, no light, no asset — the
largest diff in this list, which is why it is not a *do now*.

**Risk.** Per-frame emission must not allocate; the pattern to copy is a
fixed-size typed array written in place (`src/world/effects.js:53-65`). It reads a
`performance.now()` deadline (`src/game/game.js:447-450`), not the fixed step, so
it is cosmetic and outside the replay (`src/game/replay.js:11-14`) — and it needs
the reduce-motion gate.

**Acceptance.** With two stones, hold `ShiftLeft` + `W`: a short trail follows
for the 0.3 s the dash lasts and stops when it ends; with *Reduce motion* on, no
trail.

### 6.9 (8) The gate dissolves on the sixth stone — later

**Sees.** The gate is a 16 × 7 × 0.6 box, `emissiveIntensity: 2.4`,
`opacity: 0.7`, at `(0, 3.5, -50)` (`src/game/game.js:158-169`). On the sixth
stone it is switched off in one frame — `gate.visible = false` at `:399`
(restore) and `:424` (pickup), with `world.removeCollider(gateCollider, true)`.
The game's biggest beat, six stones and the sentinel waking at `:426-431`, has no
visual on the object that was blocking the way.

**Hook.** `src/game/game.js:423-425`, plus a timer in `updateGame` beside the
`burstT` block at `:626-632`, the existing pattern for a one-shot timed effect.

**Cost (est.).** 15–25 lines, one file, **0 draw calls** (the mesh exists), 0
lights, 0 assets. The gate is already excluded from the shadow pass
(`src/main.js:501`), so a fade leaves no shadow behind.

**Risk.** `gate.visible = false` is also the load-time restore path (`:399`) —
the fade must not run there. The collider goes immediately (`:425`), so the
player can walk through a still-visible gate; keep the fade short.

**Acceptance.** Collect the sixth stone in front of the gate: it fades out over
under a second instead of vanishing; reload and the gate is simply gone.

### 6.10 (9) A halo sprite on each planted lamp — later

**Sees.** A lamp has a pole, a bulb at `emissiveIntensity: 3` (or `2.4` for a
timed one) at `src/game/lamps.js:60-69`, a `PointLight` at `:74-76` and a flat
ground pool from `addLightPool(x, z, color, 7, 0.3)` at `:78`. There is **no glow
sprite at the bulb**: `addGlow` exists (`src/world/city.js:474-489`) and reaches
`createCamp`, `createLane` and `createShafts`, but `createLamps`'s deps
(`src/main.js:331-338`) carry `addLightPool` and not `addGlow`.

**Hook.** `src/game/lamps.js:71-78` inside `buildLamp`, the single constructor
used by a fresh planting (`:165`), a restore (`:143`) and the Wick Rule's lane
posts (`src/game/wick.js:217-224`).

**Cost (est.).** 10–14 lines, two files. **The draw-call count is the catch**:
`buildLamp` runs for up to 3 carried lamps (`MAX_LAMPS = 3`,
`src/game/lamps.js:17`) **and** up to 9 lane posts (`LANE.postCount: 9`,
`src/config.js:179`; `src/world/lane.js:253` says nine), so a sprite inside it is
up to **12 sprites**. Restricting to `opts.track !== false` (`:91-92`) holds it
to 3.

**Risk.** Each lamp already costs a `PointLight` (`:74`), and `docs/perf.md:43`'s
"up to 24" **does not include the nine lane posts**, each of which gets its own
light through the same `buildLamp` (`src/game/wick.js:217-224`, burning
`WICK.burnTime = 45` s, `src/config.js:233`) — so the worst case is up to 33
point lights, and a sprite is the cheap way to make a lamp read as brighter.

**Acceptance.** Plant a lamp in a dark corner at night: a soft halo surrounds the
bulb; the ground pool and the point light are unchanged.

### 6.11 (10–11) The car boost exhaust and the portal-hop flash — later

**Sees.** Boost is the fifth stone: `const boost = keys.has("ShiftLeft") &&
game.stones >= 5 ? 1.5 : 1` at `src/game/car.js:314`, applied to the speed cap at
`:315-318`, with `+6` on the field of view at `:343`; the underglow is a fixed
`emissiveIntensity: 3` (`:66-76`), so nothing at the rear changes when boost is
on. `portalHop` (fourth stone, `src/game/game.js:490-512`) teleports the player at
`:507-510` and plays `sfx.dash()` at `:511` — **no visual at either end**.

**Hook.** `src/game/car.js:314-343` (the boost value is in scope; the tail
positions are the `tails` array built at `:91-101`), and
`src/game/game.js:507-511`, where the origin is available as `t` (`:496`) before
the teleport.

**Cost (est.).** 12–18 lines and 2 draw calls for the boost; 10–15 lines and 1–2
draw calls for the portal. No light, no asset, one file each.

**Risk.** Low for the boost: `boost` is recomputed from key state every fixed
step, so the effect is on while the key is down and off the instant it is
released. For the portal, the departure point is behind the camera the instant the
teleport lands, and `burstRing` is the shared single mesh of §6.6.

**Acceptance.** With five stones and the car moving, hold `ShiftLeft`: two short
flame sprites appear at the tail and the underglow brightens. With four stones,
press the portal key: a ring flashes at the arrival pad and fades.

### 6.12 (N1) A jump or air trail — no

The jump (first stone, `src/game/game.js:438-443`) sets `state.vy = 12.5` and
nothing else, so a trail looks like a gap. It is not: the air phase is already
carried by the `Jump` clip (`src/game/hero.js:261-262`), the airborne lean
(`:221`) and a landing burst plus squash (`:212-215`, `:222-227`) — with the
comment at `:211` recording that the burst was deliberately narrowed to "only a
real fall kicks up dust". A trail would be the fourth cue for an impulse the
player already feels in the camera.

### 6.13 (N3) Any new full-screen pass or new dependency — no

The headroom is 39,184 bytes (`docs/perf.md:204`) and `docs/perf.md:251-252`
prices exactly this idea: "a new three.js example module (each `postprocessing/`
pass is **10–30 kB** gzipped)". A pass also costs a full-screen fill
(`docs/perf.md:44`), and `docs/perf.md:52-55` requires a frame-time measurement
before a pass merges — which cannot be taken here (`docs/perf.md:108-112`). The
ladder's answer to a slow frame is to drop passes, not add them
(`src/game/loop.js:174-184`). `package.json:15-18` ships two runtime dependencies;
a third is what `scripts/check-budget.mjs:5-9` was written to stop.

---

## 7. The accessibility rules for VFX

The rules a contributor applies when adding an effect, each tied to the line
that states it; where the repo states nothing the rule says **not stated**.

### 7.1 The reduce-motion rule, and what it covers

**R1 — one boolean, decided at startup, read per frame.**
`prefersReducedMotion(win)` reads `matchMedia("(prefers-reduced-motion: reduce)")`
(`src/ui/a11y.js:21`, `:29-37`) and answers `false` if `matchMedia` is missing or
throws (`:25-27`). `resolveReduceMotion(stored, prefersReduced)` is the rule: **an
explicit stored choice always wins; with no stored choice the OS decides**
(`src/ui/a11y.js:46-48`), applied at `src/ui/settings.js:34-38` and stated at
`docs/accessibility.md:149-155`.

**R2 — a new 3D effect reads `settings.reduceMotion` in the loop.** The settings
object is a loop dep (`src/main.js:560`) and is read in exactly **three** places
today — the intro fly-in (`src/game/loop.js:243`), the screen shake (`:273`), the
camera bob (`:419`) — and those three plus the four CSS animations in R5 are the
whole of what the setting turns off (`docs/accessibility.md:161-168`).

**R3 — motion must be gated on the same boolean.** Derived from R2 rather than
stated for effects: `docs/backlog.md:16-18` says in the repo's own words that
three ungated effects ("bloom, the lightning flash … and the weather particles")
are a defect — those three are §6.2–§6.4.

**R4 — if you gate on it, widen the label.** `index.html:197-198` reads "Reduce
motion (no camera bob or shake)"; gating bloom or lightning on that checkbox
makes the label untrue. That it must change is **not stated**, but
`docs/accessibility.md:156-157` states that "the setting is not silently on".

**R5 — CSS motion goes in the media query, JS motion in the `reduceMotion`
checks.** `src/style.css:391-408` is the CSS block, and its comment states the
split: "CSS-side motion, and only that … The 3D-side motion (camera bob, screen
shake, the intro fly-in) is handled in JS" (`:391-395`); it disables the loader
mask, its eyes, the loader bar easing and the start-screen transition
(`:396-407`). **What a WebGL effect should do when the media query is on but the
checkbox is off: not stated** — the checkbox is the resolved value
(`src/ui/settings.js:49`), so read the checkbox.

### 7.2 The flash-rate rule

**R6 — no more than three luminance flashes in any one second, from one shared
timer.** The threshold is named at `docs/accessibility.md:270-271` ("the WCAG
three-flashes-per-second threshold") and the gap at `:272-274` ("two strikes can
land close together … Nothing caps the rate"). A numeric cap **in code** is **not
stated** — there is none: `src/game/loop.js:190` and `src/world/weather.js:81` are
two independent random timers and neither reads the other. §6.4 shows the
three-in-a-second case is reachable.

**R7 — a large-area luminance change counts as a flash.**
`docs/accessibility.md:272-273` counts *area* as well as rate: the hemisphere and
moon intensities (`src/game/loop.js:195-196`), the strike light at intensity 260
(`src/world/weather.js:62-64`), the sky itself. What a fog or exposure change
should be capped at — **not stated**.

### 7.3 The budget rules an effect inherits

**R8 — a new light or a new pass needs a frame-time measurement before it
merges.** `docs/perf.md:52-55`: "a change that adds a point light, a full-screen
pass, a shadow caster or a skinned rig needs a frame-time measurement before it
merges. A change that adds geometry, a texture or a sound does not." The protocol
is `docs/perf.md:131-188` (real GPU, fixed scene, 600 frames, p99 ≤ 16.6 ms) and
cannot be taken in this sandbox (`docs/perf.md:108-112`), so a candidate that adds
a light is unmergeable on evidence alone — §8.3.

**R9 — the gzipped bundle stays under 1,000,000 bytes.**
`scripts/check-budget.mjs:28`, `docs/perf.md:201`, enforced in CI at
`docs/perf.md:240-244`; headroom 39,184 bytes (`docs/perf.md:204`).

**R10 — the quality ladder owns the runtime state of the expensive passes.** It
sets `bokehPass.enabled` (`src/game/loop.js:176`), `shadowMap.enabled` (`:179`)
and `bloom` (`:180`, `:183`), and `docs/perf.md:61-62` states it never steps back
up. A new effect must live inside that block or be independent of bloom, or it
will appear and disappear as the ladder steps.

### 7.4 The information rule

**R11 — nothing may be communicated only by an effect.** The canvas is
`aria-hidden="true"` (`index.html:98`, `docs/accessibility.md:185`) and the 3D
scene "is not, and will not be, screen-reader accessible"
(`docs/accessibility.md:16-23`); the accessible path is Read mode. So an effect
that carries information needs a twin outside the canvas, as the code does: a
stone pickup fires `burstAt` **and** `sfx.pickup()` **and** the objective line
(`src/game/game.js:418-433`); a note fires `burstAt` **and** the note panel
(`src/world/notes.js:137-139`).

**R12 — new text on screen clears 4.5:1 and joins the palette list.**
`MIN_CONTRAST = 4.5` (`src/ui/a11y.js:55`), the shipped pairs at `:88-103`;
`docs/accessibility.md:126-128` says `test/a11y.test.js` fails if a listed pair
fails. Text over the canvas is a known gap with no measurable background
(`docs/accessibility.md:238-252`), so a VFX-adjacent HUD element should sit on a
near-solid background.

**R13 — a VFX must not touch the simulation.** `src/game/replay.js:6-14` states
what is deterministic (the fixed 1/60 s step and the recorded input) and what is
not: "lightning timing, particle and dust drift, colour jitter, camera shake". An
effect that writes `state.vy`, a body translation or a game counter breaks replay
determinism and is no longer cosmetic.

**Not stated anywhere in the repo:** a particle cap, a draw-call budget, a
one-shot duration, a per-frame allocation rule, the reduced-motion treatment for
particles (hide, thin or slow), and any rule for photo mode
(`src/game/loop.js:201-205` freezes the simulation-side updaters but not the CSS
layer). The shipped counts, for comparison: 320 embers
(`src/world/effects.js:27`), 320 dust (`src/world/dust.js:43`), 900 rain segments
(`src/world/weather.js:142`), 700 snow (`:180`); the shipped one-shot lasts 0.7 s
(`src/game/game.js:359`, `:628`).

### 7.5 The checklist, in order

1. Motion, flash or large-area luminance change? Read `settings.reduceMotion`
   where the loop reads it today (`src/game/loop.js:243`, `:273`, `:419`) —
   R1, R2, R3.
2. Does it change a light, the exposure, the fog or the background above three
   per second, or fire from a second timer? Give it the shared cap — R6, R7.
3. Does it add a `PointLight`, a shadow caster or a full-screen pass? It needs a
   p99 frame-time measurement before merge — R8.
4. Does it add an import or a module? `npm run build && npm run check:budget`
   against 1,000,000 bytes — R9.
5. Does it write to the simulation? Then it is not a VFX — R13.
6. Does it carry information? Something outside the canvas must carry it too —
   R11, R12.
7. If it is gated on the setting, does `index.html:198` still tell the truth? —
   R4.

---

## 8. The order of work, and what not to do

### 8.1 The order

**Step 1 — the three reduced-motion gates, in one change** (§6.2–§6.4). One work
unit: the same boolean, the same lines of the loop, the same sentence in
`docs/backlog.md:13-18`. First because the repo asks for them in its own words,
because two of the three make the frame cheaper rather than dearer, and because
`index.html:198` is edited once for all three — so the one behaviour decision in
the set, the storm flash, is taken once in front of a reviewer.

**Step 2 — the two effects that pay for themselves** (§6.5, §6.6). The note glow
and the blast shockwave are the two places where the player is told to look at
nothing: the copy says "the glowing note" (`docs/first-minute.md:40`) and the
blast has no visual at all. Both reuse machinery that exists — `addGlow`
(`src/world/city.js:474`) and the burst-ring pattern (`src/game/game.js:337-360`)
— so neither adds a dependency or a light.

**Step 3 — the polish, fewest draw calls first** (§6.7–§6.11): the rift pulse (8
lines, no draw call), the gate dissolve (also no draw call, and it lands on the
game's biggest beat), the dash trail (the biggest diff here), the lamp halo (3
draw calls if restricted to the three carried lamps), then the boost exhaust and
the portal flash. Fewest draw calls first, because nothing in the repo budgets
them and the count is the only cost signal available.

**Step 4 — the open questions, written down, not coded.** Two need a decision a
contributor should not take alone: what reduced motion does to rain and snow
(§6.3 — hide, thin or slow is **not stated**), and whether the storm flash is
feedback worth keeping (`docs/accessibility.md:276-278`). Both belong in
`docs/backlog.md` with the numbers attached.

### 8.2 The one-line acceptance test for the top three

1. **Bloom** — tick *Reduce motion* in the help panel and the glow around the
   stone cores and the torch head disappears; untick and it returns.
2. **Weather particles** — with *Reduce motion* ticked and Storm selected with
   `G`, no rain streaks cross the frame and the HUD still reads `Storm`.
3. **Lightning** — in Storm with *Reduce motion* on, the sky never brightens and
   no bolt is drawn; with it off, no one-second window contains more than three
   flashes.

### 8.3 Explicitly rejected

- **A jump or air trail** (§6.12) — the landing burst, the squash and the `Jump`
  clip already cover it (`src/game/hero.js:212-215`, `:221-227`, `:261-262`).
- **Smoke on a lamp burning out** — the eight-second dim already is the cue
  (`src/game/lamps.js:34-36`, `:108-110`).
- **Any new postprocessing pass or dependency** (§6.13) — 10–30 kB gzipped per
  pass against 39,184 bytes of headroom (`docs/perf.md:251-252`, `:204`), plus a
  full-screen fill and a measurement that cannot be taken here.
- **A brighter or wider bloom** — the ladder and the backlog both move the other
  way (`src/game/loop.js:180`, `:183`; `docs/backlog.md:16-18`).
- **Any new `PointLight` for a VFX** — `docs/perf.md:43`, and the code already
  carries up to nine more than that table counts (`src/game/wick.js:217-224`).
- **Storm weather in the launch capture** — not a code rule, but the same budget:
  `docs/launch.md:67-69` says "Do not use storm weather in the capture".
