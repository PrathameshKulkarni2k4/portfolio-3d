# Volume 4, Chapter 2 — The sentinel and the storm chaser

Two things in the game come for you, and both are written in a handful of lines.
The sentinel stands at the castle and wakes the moment the sixth stone is taken;
the storm chaser is a patrol car that leaves the plaza when a storm is up. This
chapter is the reference for both: the phases they run through, the numbers they
hit for and the numbers they can take, the rules that spawn them and the rules
that keep the player safe, and a tuning table for each.

Every number below is read from the code that ships at this commit:
`src/game/game.js` for the gate, the sentinel, the bolts and `hurt()`,
`src/game/car.js` for the chaser, `src/world/weather.js` for the weather and
`src/config.js` for the weather names, plus `index.html`, `src/style.css`,
`src/audio.js` and `src/ui/minimap.js` where they are named. Anything the code
does not settle is written "not stated". Line numbers were checked against the
branch `volumes/end-to-end` when this chapter was written (2 January 2027).

---

## 1. The gate and the sentinel

Read from the code at commit `fa618b6` of `volumes/end-to-end` (2 January
2027). The sentinel lives entirely in `src/game/game.js` — no `sentinel.js`, no
config entry, no data file. Line numbers without a file are that file.

**The gate it wakes behind.** `game.js:158` builds the gate as
`BoxGeometry(16, 7, 0.6)` at **(0, 3.5, −50)**, with a collider
`cuboid(8, 3.5, 0.4)` at the same point (`:171`). The sentinel's wake is the
same instant as the gate's opening.

**When it wakes.** One block, `game.js:422`–`432`, at the tail of
`collectStone()`:

```
if (game.stones >= game.total) {          // game.js:422
  game.gateOpen = true;
  gate.visible = false;
  world.removeCollider(gateCollider, true);
  sentinelActive = true;
  sentinel.visible = true;
  sentinelLight.intensity = 40;
  sfx.sentinel();
  game.shieldReadyAt = performance.now() / 1000;
  setObjective("Aegis shield armed — destroy the sentinel at the castle");
}
```

Four things are armed there: the sentinel becomes active and visible, its light
goes from 0 to 40, the objective pill changes text, and `game.shieldReadyAt` is
set to now — the Aegis shield. `game.total` is 6 (`:52`), so the trigger is the
sixth stone and nothing else. `restoreProgress()` writes the same block at
`game.js:397`–`404` for a save that already holds six stones, without
`sfx.sentinel()` and with the shorter `"Destroy the sentinel at the castle"`.
It does **not** set `shieldReadyAt`, which stays at its initial `Infinity`
(`:66`) — a restored six-stone save has no shield, and no test asserts either
way.

**The shield is not a sentinel mechanic.** It is a branch in the shared damage
function: `hurt()` (`:313`) sets the 0.9 s hit guard first (`:316`), then
absorbs one hit if `game.shieldReadyAt <= now` (`:320`), sets the recharge to
`now + 8` (`:321`), plays `sfx.dash()` and returns — so an absorbed hit also
consumes the 0.9 s window.

**Where it sits.** `game.js:175`–`212` builds a `THREE.Group`: an icosahedron
body of radius 2.2 (`:178`), a 0.6 eye at local (0, 0, 2) (`:189`, `:196`), a
3.2 ring (`:199`) and `PointLight(0xff5a3c, 0, 30, 2)` (`:208`); all three
emissives are `0xff5a3c`. Its position is set once,
`sentinel.position.set(0, 5, -56)` (`:210`), and it starts hidden (`:211`). The
group carries no collider — `game.js` creates one collider in the whole file,
the gate's at `:171` — so the player walks through it; the only contact effect
is the distance check in section 2.

**Height.** Rewritten every active frame as
`sentinel.position.y = 5 + Math.sin(t * 1.4) * 0.4` (`:565`): 4.6 to 5.4.
Nothing else touches `y`, so it never follows terrain or the player's height;
only `x` and `z` change. The castle mesh is at (0, 0, −62)
(`src/world/city.js:907`), so the sentinel's start is **6 units in front of the
castle origin**, and the gate at z −50 is 6 units further out.

**How the player meets it.** Four changes at once: the objective pill
(`index.html:113`, written by `setObjective()` at `:291`) reads "Aegis shield
armed — destroy the sentinel at the castle"; `sfx.sentinel()` plays; the
off-screen marker switches target to the sentinel (`src/ui/minimap.js:49`–`50`)
and prints its planar distance to the metre (`minimap.js:76`); and
`#sentinel-bar` is unhidden — one frame late, because `updateSentinelBar()`
(`:283`–`289`) is called from the loop every other frame
(`src/game/loop.js:305`–`309`). The minimap draws it as a red `#ef4444` dot of
radius `S * 0.03` (`minimap.js:219`–`225`), unclamped, on a player-centred map
of 42 units' radius (`minimap.js:38`) — so from the plaza spawn 68 units away
the dot is off the canvas. That the "castle" in the objective text is the mesh
at (0, 0, −62) is **not stated**; it is the only castle in the repo.

## 2. Phases

There is no phase variable. What the code implements is one boolean and one
number:

```
let sentinelActive = false;      // game.js:214
let sentinelShotTimer = 3;       // game.js:215
let sentinelChargeTimer = 9;     // game.js:216
let sentinelCharge = 0;          // game.js:217
let sentinelHp = 100;            // game.js:254
```

`sentinelActive` gates everything — read once, at `:564`, with the whole
sentinel update inside that `if`. `sentinelHp` decides the only phase the code
names: `const enraged = sentinelHp <= 50;` (`:577`), which the comment at
`:576` calls "phase two below half health".

| state | reached by | what runs |
| --- | --- | --- |
| dormant | the default, `:214` | nothing; the group is invisible |
| active | `collectStone()` `:426`, or `restoreProgress()` `:401` | bob, spin, chase, charge, bolts |
| enraged | `sentinelHp <= 50`, after the second blast | the same code, faster timers, two bolts |
| over | `win()` `:518`–`519` | nothing; inactive and hidden |

**The timers.** `sentinelShotTimer` starts at 3 and `sentinelChargeTimer` at 9,
and neither is reset when the sentinel wakes — they are decremented only inside
the active block, so they have not run down during the stone hunt. Both read
`<= 0 && dist < 45` (`:582`, `:599`), so a timer that expires beyond 45 units
keeps going negative and fires on the first frame the player is inside 45.

**The charge cycle** (`:580`–`595`):

```
sentinelChargeTimer -= dt;
if (sentinelChargeTimer <= 0 && dist < 45) {     // game.js:582
  sentinelChargeTimer = enraged ? 5 : 9;
  sentinelCharge = 1.1;
  sfx.sentinel();
}
if (sentinelCharge > 0) sentinelCharge -= dt;
const chaseSpeed = sentinelCharge > 0 ? 13 : enraged ? 5 : 3.2;
```

A charge is 1.1 s at 13 units a second — about **14.3 units of travel** — then
back to base speed. One charge every 9 s, or every 5 s enraged.
`sfx.sentinel()` is the wind-up sound, the same one as the wake.

**The bolt cycle** (`:597`–`603`): one bolt every **2.6 s**, two every **1.7 s**
when enraged (`:600`, `:601`–`602`). Both calls happen in the same frame, so
both bolts are aimed at the same point (section 4).

**What the phase change looks like.** Nothing announces it: no sound, no
objective text, no bar colour change. The only tell is
`sentinelEye.material.emissiveIntensity = enraged ? 9 : 5` (`:578`), which also
overwrites the 120 ms hit flash set at `:470`–`473` — the flash writes 9 and
the next frame writes 5 again, so the flash is never visible.

**What ends it.** Only `sentinelHp <= 0` → `win()` (`:474`). `win()` (`:512`)
returns early if the run is already finished; otherwise it sets
`game.finished`, `game.finishAt`, `sentinelActive = false` (`:518`),
`sentinel.visible = false` (`:519`) and plays `sfx.victory()`. There is no
timeout, no leash that deactivates it when the player leaves, no retreat phase,
and no way to disable it except by blasting it. `sentinelHp` is never reset: a
reload rebuilds the module at 100, and the victory panel's one button reloads
the page (`index.html:144`–`150`).

Two ordering consequences. The bolt loop at `:607`–`624` sits **outside** the
`if (sentinelActive)` block, so bolts in flight keep flying after the win; their
`hurt(10)` at `:617` does nothing, because `hurt()` returns on `game.finished`
(`:314`). And `sentinelLight.intensity` is left at 40, never put back to 0.

## 3. Health and damage

**`sentinelHp` starts at 100** (`:254`), a plain `let` inside `createGame`. It
is **not** in the object `createGame` returns (`:653`–`673`) and **not** on the
`window.__p3d` debug surface (`src/main.js:586`, which lists `sentinel`,
`blast`, `jump`, `dash`, `portalHop` but no hp). Nothing outside `game.js` can
read it; the bar is the only readout.

A grep for the name finds exactly four lines: the declaration (`:254`), the
fill width (`:287`), the write `sentinelHp -= 25` (`:469`), and the enrage test
(`:577`). **One write path, two reads.** The ladder is 100 → 75 → 50 → 25 → 0:
four blasts, and the enrage line of 50 is crossed on the second, so half the
fight is spent in the faster state.

**The one path that changes it** is the repulsor blast, `:465`–`475`:

```
if (sentinelActive) {
  const to = sentinel.position.clone().sub(origin);
  const dist = to.length();
  if (dist < 45 && to.normalize().dot(dir) > 0.82) {
    sentinelHp -= 25;
    ...
    if (sentinelHp <= 0) win();
  }
}
```

`origin` is `camera.position` and `dir` is `camera.getWorldDirection()`
(`:462`–`463`), so the test is a 3D distance of under **45 units** from the
camera inside a cone of `dot > 0.82`. The blast is refused under three stones
or once the run is finished (`:455`), on a 0.55 s cooldown (`:458`). No other
power touches `sentinelHp`. There is no damage over time, no fall-off with
distance, no critical hit, and no way for a bolt to hurt the sentinel.

**Damage to the player.** All of it goes through `hurt(amount)` at `:313`,
which returns on `game.finished` (`:314`) and on a hit inside the last 0.9 s
(`:316`), then subtracts `amount` from `game.health`, sets `state.shake = 0.3`
and plays `sfx.hurt()`. Three sources call it, the sentinel owning two:

| source | line | damage |
| --- | --- | --- |
| a bolt reaching the player | `:617` | **10** |
| the sentinel within 3.4 units | `:595` | **14** |
| a patrol bot within 1.5 units | `:561` | 12 |

`game.health` starts at 100 (`:53`); `#health-bar` is its width in percent
(`:277`). **The player cannot die**: at zero or below, health goes back to 100
and the body is teleported to (0, 1.1, 12) — the plaza spawn, 68 planar units
from the sentinel's start — with the text "You were overwhelmed — back at the
plaza". No game over, no lives, no penalty.

**Invulnerability.** Exactly one: the **0.9 s** guard on `game.lastHurt`
(`:316`), and it is global — a bolt, a bot and the sentinel's body all share
it. Nothing in `dash()`, `jump()` or the charge grants the player any
invulnerability window; there is none in `src/`. The shield is a one-hit
absorber on an **8 s** recharge (`:321`), checked after the guard.

**The HUD bar.** `index.html:114`–`117` holds `#sentinel-bar`, labelled
`SENTINEL` (`:115`), with `#sentinel-fill` inside `.sb-track`. Styling is
`src/style.css:979`–`1009`: absolute, `left: 50%`, `top: 74px`, centred,
`JetBrains Mono` 9 px, `#ffb347`; the track 180 × 5 px, the fill a gradient
`#ef4444 → #ffb347` with `transition: width 0.2s ease`. The width is written at
`:287` as `Math.max(0, Math.min(100, sentinelHp))` percent — 100, 75, 50, 25, 0
— and the CSS transition animates each step. No number, no phase label, no
colour change at 50; the only other behaviour is the `hidden` toggle on
`!sentinelActive` (`:285`). At zero, `win()` flips `sentinelActive` and the bar
hides on the next even frame — `win()` never calls `updateSentinelBar()`, so it
is one frame late going away.

## 4. Spawn and safe zones

**Where a bolt comes from.** `fireSentinelShot()` at `:240`:

```
function fireSentinelShot() {                      // game.js:240
const shot = sentinelShots.find((x) => !x.active);
if (!shot) return;
const pt = getPlayer().translation();
shot.active = true;
shot.life = 3;
shot.mesh.visible = true;
shot.mesh.position.copy(sentinel.position);
shot.vel
  .set(pt.x - sentinel.position.x, pt.y + 0.6 - sentinel.position.y, pt.z - sentinel.position.z)
  .normalize()
  .multiplyScalar(18);
blip(180, 0.18, "square", 0.14, 80);
}
```

The muzzle is the sentinel's current position, which bobs and chases, so the
muzzle moves with it. The bolt meshes are added to the scene at `:231`, not to
the group, so they inherit neither its rotation nor its bob. The aim is a
straight line from the sentinel to the player plus 0.6 in y: **no lead, no
prediction, no spread, no gravity**.

| quantity | value | line |
| --- | --- | --- |
| pool size | **6** | `:228` |
| bolt mesh | `SphereGeometry(0.32, 10, 8)`, emissive `0xff5a3c` at 4 | `:222`–`226` |
| speed / life | **18 units/s**, **3 s** | `:251`, `:245` |
| maximum path | 54 units | 18 × 3 |
| hit radius | **1.2 units** around (pt.x, pt.y + 0.6, pt.z) | `:613`–`616` |
| hit damage | **10** | `:617` |

The pool is a `find` on `!active` (`:241`); with no free slot the shot is
dropped silently (`:242`). At the enraged cadence — two bolts every 1.7 s, 3 s
life — at most four are alive at once, so the pool does not run dry in normal
play. A bolt is retired by the 1.2-unit hit test or by `shot.life <= 0` (`:620`);
at 18 units a second a bolt fired at the 45-unit limit reaches the player's
position in 2.5 s, so the life only matters if the player runs away from it.

**Range gates.** The sentinel's own tests use planar distance (`toP` has y
zeroed at `:569`–`573`); the player's blast uses 3D distance from the camera.

| test | value | line |
| --- | --- | --- |
| fire a bolt | planar **< 45** | `:599` |
| start a charge | planar **< 45** | `:582` |
| chase | planar **< 70** and **> 3.4** | `:590` |
| contact damage | planar **< 3.4** | `:595` |
| the player's blast lands | 3D **< 45** from the camera, `dot > 0.82` | `:468` |

Between 45 and 70 the sentinel still walks toward the player, at 3.2 (or 5)
units a second, but fires nothing and charges nothing. Beyond 70 it stops
moving entirely.

**What a safe spot is, in code terms.** The code defines none: no radius check
that names a safe zone, no height check, no line-of-sight test, no cover. What
it does settle:

- **Distance.** More than 45 planar units away and the sentinel fires nothing
  and charges nothing, because both triggers are gated on `dist < 45`. The
  plaza spawn (0, 1.1, 12) is **68 units** from the sentinel's start (0, −56):
  inside the chase band, outside firing range. The sentinel walks toward you
  across the plaza; the first bolt can only come once it is within 45.
- **Height.** Nothing. Its y is pinned to the bob band, the range tests ignore
  y, and the bolt aims with a `+0.6` offset on the player's y.
- **Cover.** None. The bolt update (`:607`–`624`) moves the mesh by
  `addScaledVector(shot.vel, dt)` and tests only the distance to the player and
  the life — no raycast, no collider query, no terrain height call. A bolt
  passes through the castle, the towers, the gate and the ground.
- **The body.** No collider, so you can stand inside it; the only consequence
  is `hurt(14)` per 0.9 s inside 3.4 units.

**Distance from the castle.** The sentinel starts 6 units in front of the
castle origin and nothing keeps it there. The chase at `:590`–`593` moves it
toward the player on both axes whenever the planar distance is between 3.4 and
70, with no leash, no bounds test and no return path — so "at the castle" is a
starting position, not a constraint. The gate collider at z −50 is removed on
the sixth stone (`:425`), so nothing blocks its path either.

**Where the player is when it wakes.** The six stone spots are seeded from the
world seed at radius 13 to 25 from the origin (`:82`–`83`), so the last stone
picked up can be anywhere from **31 to 81 units** from the sentinel's start.
Whether it opens fire at the instant of the sixth stone is therefore not fixed
by the code.

**The only safe zone in the codebase belongs to the storm chaser.**
`src/game/car.js:179`–`180` — "the plaza is the safe zone" — turns the chaser
off inside 28 units of the origin and lets it spawn again only beyond 34
(`car.js:167`). The sentinel reads none of that; the two systems share only
`sfx.sentinel()`. Whether the plaza is meant to be safe from the sentinel too is
**not stated**, and the code says no.

**What the code does not define**: a safe zone for the sentinel, a minimum
range at which it stops firing, cover or line of sight, a leash back to the
castle, a spawn rule (it is placed once and never re-placed), any difficulty
scaling, and whether the bolt's 1.2-unit hit sphere stands for a body or for a
forgiving aim assist.

## 5. Sentinel tuning table

Every literal that tunes the sentinel, with the line it is written on.

| tunable | file:line | value | unit | note |
| --- | --- | --- | --- | --- |
| start position / visibility | `src/game/game.js:210`–`211` | (0, 5, −56), false | world units | 6 in front of the castle origin |
| body / eye / ring | `:178`, `:189`, `:196`, `:199` | 2.2; 0.6 at (0, 0, 2); 3.2 / 0.1 | units | icosahedron detail 1 |
| spin / bob | `:565`–`567` | 0.5, 0.8, 0.4 at 1.4 | rad/s, units | body `y`, ring `z`, y = 5 ± 0.4 |
| light on wake | `:403`, `:428` | 40 | three.js intensity | from 0; distance 30, decay 2 (`:208`) |
| emissive / hit flash | `:184`, `:193`, `:203`, `:470`–`473`, `:578` | 0.7, 5, 2.2, 9 enraged; flash 9 for 120 | —, ms | all `0xff5a3c`; flash overwritten |
| `sentinelHp` start | `:254` | 100 | hp | not exported |
| blast damage | `:469` | 25 | hp | the only write |
| enrage threshold | `:577` | ≤ 50 | hp | after the second blast |
| blast range / cone | `:468` | 45, dot > 0.82 | units, — | 3D, from the camera |
| blast cooldown | `:458` | 0.55 | s | three stones required |
| charge timer | `:216`, `:583` | 9 first, then 9 or 5 enraged | s | reset on fire |
| charge duration / speed | `:584`, `:589` | 1.1, 13 | s, units/s | about 14.3 units of travel |
| chase speed | `:589` | 3.2, 5 enraged | units/s | base |
| chase band | `:590` | 3.4 to 70 | units, planar | no movement outside it |
| contact damage / radius | `:595` | 14 at 3.4 | health, units | planar |
| shot timer | `:215`, `:600` | 3 first, then 2.6 or 1.7 enraged | s | reset on fire |
| bolts per volley | `:601`–`602` | 1, 2 enraged | bolts | two calls, one frame |
| fire range | `:599` | 45 | units, planar | also gates the charge |
| bolt pool | `:228` | 6 | bolts | 4 alive at most |
| bolt radius / emissive | `:222`, `:226` | 0.32, 4 | units, — | `SphereGeometry(0.32, 10, 8)` |
| bolt speed / life | `:251`, `:245` | 18, 3 | units/s, s | 54 units of path |
| bolt aim offset | `:249` | +0.6 | units on y | the player's chest |
| bolt hit radius / damage | `:616`–`617` | 1.2, 10 | units, health | sphere test |
| hit guard | `:316` | 0.9 | s | shared by all sources |
| shield recharge / armed | `:321`, `:430` | 8, at the sixth stone | s, — | not set on restore |
| player health / respawn | `:53`, `:332` | 100, (0, 1.1, 12) | health, units | reset at zero |
| bar refresh | `src/game/loop.js:305` | every 2nd frame | frames | `frameCount % 2 === 0` |
| bar track / fill | `src/style.css:995`–`997` | 180 × 5, 0.2 s | px, s | gradient `#ef4444 → #ffb347` |
| minimap dot | `src/ui/minimap.js:224` | `S * 0.03` | px of canvas | `#ef4444`, no rim clamp |

Every `:`-only line in the table is `src/game/game.js`.

**The sounds.** `sfx.sentinel()` is `src/audio.js:220`–`222`:

```
sentinel() {
  blip(70, 1.2, "sawtooth", 0.28, 35);
},
```

A 70 Hz sawtooth, 1.2 s, volume 0.28, sliding down to 35 Hz (`blip()` is
`src/audio.js:84`). It plays in three places, only two of them the sentinel's:
`game.js:429` on the sixth stone, `game.js:585` on every charge wind-up, and
`src/game/car.js:174` when the storm chaser spawns — the chaser reuses the
sentinel's sound, the one audio tie between the two halves of this chapter.

The bolt's sound is not in the `sfx` table: `fireSentinelShot()` calls
`blip(180, 0.18, "square", 0.14, 80)` directly (`game.js:252`), on the `blip`
import at `game.js:10` — 180 Hz square, 0.18 s, volume 0.14, sliding to 80 Hz,
once per bolt, so an enraged volley plays it twice in one frame. A bolt that
hits plays `sfx.hurt()` (`:329`), an absorbed hit plays `sfx.dash()` (`:322`),
the wake plays `sfx.sentinel()`, the kill plays `sfx.victory()`. Four tones,
all synthesized, no files.

**The tests.** `npm test` is `node --test test/` (`package.json:10`); the
browser smoke at `scripts/smoke.browser.test.js` was not run here.

| test | line | what it asserts |
| --- | --- | --- |
| the sixth stone opens the gate and wakes the sentinel | `test/game.test.js:356` | `gateOpen`, gate hidden, one collider removed, active, visible, `calls.sentinel` 1, objective text |
| the Aegis shield eats one hit and then recharges for 8 s | `:374` | `hurt(20)` leaves health alone, `shieldReadyAt` becomes `now + 8`, /Aegis shield absorbed/; a second hit a second later lands |
| damage is throttled and the health bar follows it | `:391` | the 0.9 s guard and `#health-bar`'s width, via `hurt(12)` called directly |
| losing all health sends you back to the plaza with a full bar | `:408` | nine hits, then health 100 and the player at (0, 1.1, 12) |
| win() stops the clock, records the best time and shows the victory panel | `:425` | camera at (0, 5, −20) looking at (0, 5, −56) (`:84`–`85`), 36 units out, dead on the axis; four blasts 600 ms apart end the run at 4800 ms — the only exercise of the sentinel's death, asserting none of the four numbers behind it |
| restoring a finished run re-opens the gate and wakes the sentinel | `:550` | the restore path, shorter objective text, no sound |
| the sentinel stays hidden until the sixth stone | `:643` | one frame of `updateGame`, then `visible` false, `isSentinelActive()` false |
| the minimap and the sentinel bar update every other frame | `test/loop.test.js:238` | `calls.sentinelBar` 0 after one frame, 1 after two |
| the sentinel is drawn in red when it is active | `test/minimap.test.js:160` | one extra arc over the stations |
| the marker prefers the sentinel while the sentinel is active | `test/minimap.test.js:189` | the marker distance is the sentinel's |

`test/car.test.js:141` and `:149` count `calls.sentinel` 0 and 1 around the
chaser's spawn — the chaser's use of the same sound, not the sentinel's.
`scripts/smoke.browser.test.js:200` lists `sentinel` among the `window.__p3d`
hooks the browser smoke expects.

**What is not asserted.** No test reads `sentinelHp` (it cannot — it is not
exported), the 25 damage, the 45-unit range, the 0.82 cone, the 50 hp enrage
threshold, the 9 s or 5 s charge timers, the 2.6 s or 1.7 s shot timers, the
1.1 s charge, the 13 / 5 / 3.2 speeds, the 3.4 contact radius or its 14 damage,
the 70-unit chase cap, the 6-bolt pool, the 18 speed, the 3 s life, the 1.2 hit
radius, the 10 damage, the light's 40, or the 120 ms flash. A grep of `test/`
for `sentinelHp`, `enraged`, `sentinelShotTimer`, `sentinelCharge`,
`sentinelShots` and `0.82` returns nothing.

**What is not stated.** Why 100 hp and 25 a blast; why the enrage line sits at
exactly half health; why the sentinel charges on a 9 s clock and fires on a
2.6 s one, and why both speed up by roughly a third when enraged rather than by
one multiplier; whether the 45-unit gate on the sentinel and the 45-unit range
on the player's blast are the same number by design; whether the sentinel is
meant to be killable before the sixth stone; whether the plaza is meant to be
out of its reach; and any playtest value behind the charge speed of 13 or the
two-bolt volley. It has no name in the code beyond the string `SENTINEL` on its
bar (`index.html:115`) and the `0xff5a3c` its three emissives share.

---

## 6. The storm chaser

The second car in the game is the one that comes for you: the comment at
`src/game/car.js:140` calls it "a patrol car that hunts you out on the hills". It
is driven by one function, `updateChase(dt)`, called once per frame from
`src/game/loop.js:232` with the frame delta the loop clamps to 0.05 s
(`src/game/loop.js:165`). Every number below is read from that function and from
the three files it leans on: `src/game/game.js` for `hurt()`,
`src/world/weather.js` for the weather and `src/config.js` for the weather names.

**The mesh.** `const chaser = buildCarMesh();` (`src/game/car.js:143`) — the same
builder the player's car uses, so the chaser is the placeholder car, never the
Ferrari glb: a `1.9 × 0.5 × 4.2` body box (`:47`), a cabin (`:53`), a cyan
underglow (`:67`–`:75`), two headlights and two tail lights at emissive 4 and 3
(`:80`–`:101`), four `CylinderGeometry(0.42, 0.42, 0.3, 16)` wheels at `±0.98` and
`±1.35` (`:105`–`:123`), and a `SpotLight(0xfff6c8, 40, 26, 0.5, 0.6, 1.4)` on the
nose (`:126`–`:130`).

The glb never reaches it: the loader at `:213`–`:251` runs once for the player's
car, pushing the wheels named `wheel_fl|fr|rl|rr` into `carMesh.wheels` (`:240`)
and hiding `userData.placeholder` only inside `carMesh.group` (`:243`–`:245`).
Tail-light brightness is written only for `carMesh.tails` (`:345`–`:350`), so the
chaser's stay at 3 forever, and nothing marks its meshes `castShadow` — the glb's
meshes get that at `:234`, the chaser's boxes do not.

**Visibility.** `chaser.group.visible = false` at `:144`; the group is added to
the scene unconditionally at `:145`, so the chaser exists from boot, hidden, and
only the branches below flip it on and off. It is exposed on `window.__p3d.chaser`
(`src/main.js:586`), which is how the tests reach it.

**The spawn rule.** Three conditions, all read at the top of `updateChase`:

1. `getWeather() !== 2` returns (`:152`). Index 2 is `"Storm"` in `WEATHERS`
   (`src/config.js:132`). Clear, rain, fog and snow all abort — and that abort is
   also the despawn branch.
2. `game.finished` returns (`:152`) — the chase ends with the run.
3. `fromCentre > 34 && chaseCooldown <= 0` (`:167`), where
   `fromCentre = Math.hypot(pt.x, pt.z)` (`:162`): the player's planar radius from
   the world origin, the plaza centre.

There is **no height test** — `pt.y` is never read — and **no driving test**:
`state.driving` does not appear anywhere in `updateChase`, so a player in the car
is hunted exactly like a player on foot. Nothing tests what the player stands on
either; "on the hills" is only ever a radius.

**Where it appears.** Uniform bearing, fixed radius 42, dropped onto the terrain:

```js
const a = Math.random() * Math.PI * 2;
const x = pt.x + Math.cos(a) * 42;
const z = pt.z + Math.sin(a) * 42;
chaser.group.position.set(x, terrainHeight(x, z), z);
```

(`:169`–`:172`.) The bearing is unconstrained, so from a player just past `r = 34`
the chaser can spawn inside the `r < 28` safe zone or on the far side of the
plaza — the code tests the player's radius, never the chaser's. `sfx.sentinel()`
plays on the spawn frame (`:174`). At 13 units a second across 42 units that is
**3.23 s** to reach a player who stands still.

**When it leaves.** Either the weather stops being storm or the run finishes —
`:152`–`:157` clears `chaseOn`, hides the group and returns without touching
`chaseCooldown` — or the player comes back inside the safe zone: `fromCentre <
28` sets `chaseOn = false`, hides the group and sets `chaseCooldown = 4`
(`:180`–`:185`). Spawn above 34, despawn below 28: a **six-unit dead band** in
which the state simply does not change.

**Speed, turning and wheels.** `const speed = 13` (`:190`) is a constant — no
acceleration ramp, no sprint, no distance-dependent pace. Each frame it steps
straight along the unit vector to the player (`:192`–`:194`) and snaps its
heading, `chaser.group.rotation.y = Math.atan2(dx, dz)` (`:195`). There is **no
turn rate at all**: the heading is set to the exact bearing every frame, so it can
reverse between two frames. The player's car, by contrast, steers at 1.9 rad/s
scaled by speed (`:322`). The chaser's `y` is re-read from `terrainHeight` every
frame (`:197`–`:200`), so it follows the slope without pitch or roll —
`rotation.x` and `rotation.z` are never written.

The wheels spin at `speed * dt * 1.6` (`:201`): 20.8 rad/s at speed 13, about 3.31
revolutions a second. With the wheel radius 0.42 that implies 8.74 units/s of
ground travel against the 13 it covers — the wheels turn at about two-thirds of
the true rate. The player's car spins at `carSpeed * dt * 2.4` (`:340`), which
implies 24.2 at its 24 top speed, near enough exact.

**No body.** The chaser is a `THREE.Group`, not a rigid body: `main.js` creates
`state.carBody` for the player's car only, and the chaser never touches
`state.world`. It has no collider, collides with nothing — buildings, terrain and
the player included — and is not drawn on the minimap. Whether it was meant to be
solid, or visible there, is **not stated**.

## 7. Chasing, contact and damage

**Per frame**, in order: the weather and `finished` guard (`:152`); if the chase
is off, the cooldown tick and the 34-unit gate (`:165`–`:167`); if it is on, the
28-unit safe zone (`:180`); the distance, the 13-unit step and the heading
(`:187`–`:196`); the terrain height (`:197`–`:200`); the wheel spin (`:201`); then
the contact test (`:203`). `dist` is computed **before** the move, so the contact
test reads the distance the chaser had at the start of the frame.

**Contact.** At under 3 units:

```js
if (dist < 3) {
  hurt(16);
  chaseCooldown = 6;
  const a = Math.random() * Math.PI * 2;
  chaser.group.position.x = pt.x + Math.cos(a) * 30;
  chaser.group.position.z = pt.z + Math.sin(a) * 30;
}
```

(`:203`–`:209`.) What that does:

- **16 damage** of the 100 `game.health` starts at (`src/game/game.js:53`); seven
  contacts from full empty the bar.
- The damage goes through `hurt()` (`src/game/game.js:313`), which has its own
  gate, `if (now - game.lastHurt < 0.9) return;` (`:315`–`:316`). That 0.9 s lock
  is global — the sentinel's bolts and the patrol bots use the same `hurt()` — so a
  contact inside the window deals nothing. The chaser still teleports and still
  sets its cooldown.
- The Aegis shield, if armed and off cooldown, eats the hit, plays `sfx.dash()`,
  sets `shieldReadyAt = now + 8` and writes the objective line (`:320`–`:325`).
- Otherwise `game.health -= amount`, `state.shake = 0.3`, `sfx.hurt()`
  (`:327`–`:329`). The shake is the whole reaction — there is **no knock-back**:
  `updateChase` never writes the player's translation or velocity, and the player
  body is only read (`src/game/car.js:160`–`:161`).
- At zero health `hurt()` refills to 100 and puts the player back at `(0, 1.1, 12)`
  with "You were overwhelmed — back at the plaza" (`:330`–`:333`). `r = 12` is
  inside the safe zone, so the 28-unit rule ends the chase next frame. The chaser
  code itself never respawns or teleports the player.
- The chaser is then moved to **30 units** from the player at a random bearing
  (`src/game/car.js:206`–`:208`) — 2.31 s at 13 units a second. Its `y` is not set
  there, so it keeps its old height for the rest of that frame and is corrected on
  the next one.

**The 6 s cooldown is inert while the chase continues.** `chaseCooldown` is only
ever read inside the `if (!chaseOn)` block (`:165`), and a contact does not clear
`chaseOn` — the chaser is moved 30 units out and keeps coming. The 6 is consulted
only if the chase is broken by something that does not write the cooldown, which
is the weather branch (`:152`–`:157`): if the storm ends after a hit and a later
press of `G` brings it back, the 6 s is still ticking. Returning to the plaza
overwrites it with 4 anyway (`:183`).

**What the code does not implement.** No acceleration, braking, path finding or
obstacle avoidance — a straight line on the XZ plane. No collider, so it cannot hit
anything or be hit, and no way to fight back: nothing in `src/` reduces the chaser
or hides it. No health bar, HUD element, minimap marker or name, and no give-up
timer or leash. No sound but the spawn blip. No immunity for a player in the car,
and none for a player under cover: the only safe condition is the radius. No pitch
or roll on a slope, no headlight or tail-light change while chasing. No
persistence: `chaseOn` and `chaseCooldown` are module-level `let`s
(`src/game/car.js:147`–`:148`), not fields of `state`, so a reload clears them and
the ghost/replay never sees the chase. And 13 units a second is slower than the
car's 24 top speed (`:28`), so a driving player can simply pull away — whether
that is intended is **not stated**.

## 8. Safe zones and weather

**The one safe rule.** The only thing that stops the chaser is `fromCentre < 28`
(`src/game/car.js:180`), plus the weather and `finished` check before it. There is
no second rule in the code:

| candidate rule | in the code? |
| --- | --- |
| inside the plaza radius `r < 28` | yes, `src/game/car.js:180` |
| spawn gate `r > 34` | yes, `src/game/car.js:167` |
| weather is not Storm (index 2) | yes, `src/game/car.js:152` |
| the run is finished | yes, `src/game/car.js:152` |
| indoors, or under a roof | no — there are no interiors in the code |
| in the car (`state.driving`) | no — never read in `updateChase` |
| above or below a height | no — `pt.y` is never read |
| on the plaza paving | no — a radius from the origin, not geometry |
| being in a district, or past a gate | no |

The radius is measured from the world origin. In the terrain's own terms the ground
is flat — `terrainHeight` returns 0 — for `r ≤ 30` (`src/world/terrain.js:12`) and
only rises beyond that, so the "hills" of the comment at `src/game/car.js:166` are
the slope that begins at `r = 30`, and both thresholds sit either side of it: the
chaser spawns past 34, the player is safe below 28.

**Weather.** `WEATHERS` is five strings, `["Clear", "Rain", "Storm", "Fog", "Snow"]`
(`src/config.js:132`), indexed 0 to 4. `weather` starts at 0 — Clear — at
`src/world/weather.js:170`. `setWeather(i)` (`:173`–`:178`) wraps the index at both
ends with `((i % WEATHERS.length) + WEATHERS.length) % WEATHERS.length` (`:174`),
writes `WEATHERS[weather]` into `#stat-weather` (`:175`), shows the rain for 1 or 2
and the snow for 4 (`:176`–`:177`).

**How weather is chosen, and how long it lasts.** There is no cycle. The only
caller of `setWeather` in `src/` is the `G` key — `if (e.code === "KeyG")
setWeather(getWeather() + 1);` (`src/ui/controls.js:67`). One press steps Clear →
Rain → Storm → Fog → Snow → Clear, and the weather then holds until the next press.
There is **no timer, no automatic rotation and no scheduled storm** anywhere in the
code, so how long each weather lasts is **not stated** — it lasts until `G` is
pressed again. `weather` is a closure variable inside `createWeather`, not a field
of `state` or of the save, so a reload always comes back to Clear.

**What the storm also does**, from `src/world/weather.js` and `src/game/game.js`:

| effect | value | where |
| --- | --- | --- |
| lightning | only while `weather === 2` | `src/world/weather.js:78` |
| strike interval | 2 s first, then `1.1 + random × 1.8` s | `src/world/weather.js:35`, `:81` |
| bolt life | 0.3 s | `src/world/weather.js:64` |
| strike distance from player | `8 + random × 18` (8–26) units | `src/world/weather.js:40` |
| thunder | `sfx.thunder()` on every strike | `src/world/weather.js:66` |
| rain drawn | 900 storm, 520 rain, 160 fog, 0 otherwise | `src/game/game.js:634`–`:635` |
| fog density | ×1.3 rain or storm, ×2.8 fog | `src/game/game.js:639`–`:641` |

Storm is the loudest of the five and the only one that puts a car on the hill.

**What resets the chaser.**

| trigger | effect | where |
| --- | --- | --- |
| weather leaves Storm (index ≠ 2) | `chaseOn = false`, hidden, cooldown untouched | `src/game/car.js:152`–`:157` |
| `game.finished` | same branch | `src/game/car.js:152` |
| player back inside `r < 28` | `chaseOn = false`, hidden, cooldown 4 s | `src/game/car.js:180`–`:185` |
| contact at `dist < 3` | chaser moved 30 units out, cooldown 6 s | `src/game/car.js:203`–`:209` |
| health hits 0 | player sent to `(0, 1.1, 12)`, inside the safe radius, so the 28-unit rule ends the chase next frame | `src/game/game.js:330`–`:333` |
| page reload | both module `let`s return to `false` / `0` | `src/game/car.js:147`–`:148` |

## 9. Storm chaser tuning table and tests

Every tunable number the chaser and its weather depend on, read from the code at
this commit:

| quantity | file:line | value | unit | note |
| --- | --- | --- | --- | --- |
| spawn gate radius | `src/game/car.js:167` | 34 | world units | player must be past it |
| despawn radius | `src/game/car.js:180` | 28 | world units | player inside it ends the chase |
| hysteresis band | the two rows above | 28–34 | world units | 6 units wide; state does not change inside it |
| spawn radius | `src/game/car.js:170`–`:171` | 42 | world units | fixed, uniform random bearing from the player |
| spawn bearing | `src/game/car.js:169` | `random × 2π` | radians | unconstrained |
| chase speed | `src/game/car.js:190` | 13 | units/s | constant, no acceleration |
| contact radius | `src/game/car.js:203` | 3 | world units | planar, measured before the frame's move |
| contact damage | `src/game/car.js:204` | 16 | health points | of 100 |
| post-contact distance | `src/game/car.js:207`–`:208` | 30 | world units | random bearing, `y` stale for one frame |
| post-contact cooldown | `src/game/car.js:205` | 6 | s | read only after the chase is broken by weather |
| return-to-plaza cooldown | `src/game/car.js:183` | 4 | s | before it can spawn again |
| initial cooldown | `src/game/car.js:148` | 0 | s | spawns on the first frame the gate is met |
| wheel spin factor | `src/game/car.js:201` | 1.6 | rad per unit of travel | implies 8.74 units/s against 13 actual |
| storm index | `src/game/car.js:152`, `src/config.js:132` | 2 | index into `WEATHERS` | `"Storm"` |
| weather count | `src/config.js:132` | 5 | entries | Clear, Rain, Storm, Fog, Snow |
| start weather | `src/world/weather.js:170` | 0 | index | Clear |
| weather step | `src/ui/controls.js:67` | +1 | index per `G` press | wraps mod 5 |
| first lightning delay | `src/world/weather.js:35` | 2 | s | |
| lightning interval | `src/world/weather.js:81` | 1.1–2.9 | s | `1.1 + random × 1.8` |
| bolt life | `src/world/weather.js:64` | 0.3 | s | |
| strike distance | `src/world/weather.js:40` | 8–26 | world units | `8 + random × 18` |
| damage lock | `src/game/game.js:316` | 0.9 | s | global across every damage source |
| starting health | `src/game/game.js:53` | 100 | health points | |
| shield recharge | `src/game/game.js:322` | 8 | s | absorbs one hit |
| respawn point | `src/game/game.js:332` | (0, 1.1, 12) | world position | inside the safe radius |
| hit shake | `src/game/game.js:328` | 0.3 | `state.shake` units | the whole reaction to a hit |
| spawn sound | `src/audio.js:221` | 70 → 35 Hz sawtooth | Hz | 1.2 s, volume 0.28 |
| hurt sound | `src/audio.js:198` | 120 → 60 Hz sawtooth | Hz | 0.25 s, volume 0.2 |

**Sounds.** Two, both from the `sfx` table in `src/audio.js`. `sfx.sentinel()` fires
once, on the spawn frame (`src/game/car.js:174`): `blip(70, 1.2, "sawtooth", 0.28,
35)` (`src/audio.js:221`) — a sawtooth sliding exponentially from 70 Hz to 35 Hz
over 1.2 s (`blip()` at `src/audio.js:84`–`:97`). The same `sentinel()` is what the
gate plays on the sixth stone (`src/game/game.js:429`) and what the sentinel plays
winding up a charge (`src/game/game.js:585`), so a storm spawn and the gate opening
are one and the same sound; no code links the two. `sfx.hurt()` (`src/audio.js:198`)
is the only sound a contact makes, and it comes from `hurt()`, not the chaser. There
is no engine loop, tyre or impact sound for the chaser — `updateEngine`
(`src/audio.js:244`) is called for the player's car only.

**Tests that cover it.** `test/car.test.js` has six:

1. **"the storm chaser is a second car parked out of sight"** (`:121`) — a
   different group from the player car, `visible === false`, 4 wheels, 2 tails.
2. **"the chaser ignores you in clear weather"** (`:129`) — weather 0, player at
   `r = 80`: still hidden. Only Clear is checked; rain, fog and snow are not.
3. **"the chaser stays away while you are inside the plaza"** (`:136`) — weather 2,
   player at `r = 10`: hidden, and `sfx.sentinel` never called.
4. **"in a storm the chaser comes for you once you are out on the hills"**
   (`:144`) — weather 2, player at `r = 40`: visible, one sentinel sound, and
   `position.y` equals `terrainHeight(x, z)`.
5. **"the chaser runs you down and hurts you when it catches up"** (`:154`) — the
   chaser forced to `(41, 0, 0)` with the player at `(40, 1, 0)`, one step:
   `assert.deepEqual(calls.hurt, [16])`, the only assertion of the damage number
   in the suite.
6. **"the chaser gives up once you are back inside the plaza safe zone"** (`:164`)
   — `r = 40` spawns it, `r = 20` hides it again.

`test/weather.test.js` does not touch the chaser but pins the weather it keys on:
starts Clear (`:79`); `setWeather` cycles the five names (`:90`) and wraps past
both ends (`:113`); `getWeather()` reports what was set (`:131`); only rain and
storm show the rain, only snow the snow (`:151`); the cloud sheet thickens and
thins (`:171`) and follows the night factor (`:202`); the rain falls and wraps
(`:223`); the snow drifts only while snowing (`:260`); lightning only strikes in a
storm (`:287` — the other four weathers run 50 steps of 0.5 s each with no bolt,
light, thunder or flash); the bolt fades in 0.3 s (`:307`) and lands 8 to 26 units
from the player (`:320`); the module asks for `#stat-weather` (`:330`).
`test/loop.test.js` "a frame calls every updater once and renders once" (`:209`)
counts `updateChase` among the six per-frame updaters (stub at `:122`, assertion at
`:212`) — the call site is covered, nothing about the chase.
`test/controls.test.js` "G steps the weather on from the current one" (`:205`)
presses `KeyG` at weather 2 and asserts `setWeather` was asked for 3.
`test/replay-wiring.test.js` stubs `updateChase` as a no-op (`:92`, `:360`).

**What the tests do not assert.** No test reads the 42-unit spawn radius, the
34-unit gate, the 28-unit safe zone, the 4 s or 6 s cooldown, the 13-unit speed,
the 3-unit contact radius, the 30-unit teleport, the wheel spin factor or the
`atan2(dx, dz)` heading. Nothing asserts that the chaser's mesh is the placeholder,
that it has no collider, that it ignores `state.driving`, or that its `y` is re-set
after a contact. Only weather 0 and 2 are tested against it, and no test runs the
storm long enough for a second contact.

**What is not stated.** Why the thresholds fall at 34, 28, 42, 30 and 3; why the
speed is 13 against a car that does 24; why the damage is 16 of 100; why the
post-contact cooldown is 6 and the plaza cooldown 4 when the 6 is never read in an
unbroken chase; why the chaser is a car at all; whether it shares anything with the
sentinel beyond the one `sfx.sentinel()` sound; whether the player was meant to be
able to fight it; and whether a storm is meant to start on its own.
