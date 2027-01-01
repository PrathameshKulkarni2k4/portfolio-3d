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
