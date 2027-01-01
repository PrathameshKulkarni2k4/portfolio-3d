# Volume 4, Chapter 1 — The six powers

Six stones stand round the plaza, and each one hands you a verb. Every number
below is read from the code that ships: `src/config.js`, `src/game/game.js`,
`src/game/loop.js`, `src/game/car.js`, `src/ui/controls.js`,
`src/core/physics.js` and the `sfx` table in `src/audio.js`. Anything the code
does not settle is written "not stated".

## 1. The unlock ladder

`game.total` is 6 and `game.stones` counts the stones taken. Six spots are
seeded round the plaza from the world seed, at radius 13 to 25; walking within
**1.9 units** of one takes it. Every power opens the same way — read
`game.stones`, return early if the stone that grants it is not held. The order
is the `POWERS` array, and the stone count is its index plus one.

| power | unlocks at | input | HUD element | sound |
| --- | --- | --- | --- | --- |
| super jump | 1 stone | `Space`, touch `#btn-jump`, gamepad 1 | `#btn-jump` shown | `sfx.jump()` |
| dash | 2 stones | `ShiftLeft`, touch `#btn-dash`, gamepad 2 | `#btn-dash` shown | `sfx.dash()` |
| repulsor blast | 3 stones | `KeyF`, touch `#btn-blast`, gamepad 3 | `#btn-blast` shown | `sfx.blast()` |
| portal hop | 4 stones | `KeyQ` | none | `sfx.dash()` again |
| car boost | 5 stones | `ShiftLeft` while driving | none | none |
| the gate | 6 stones | automatic | `#sentinel-bar` unhidden | `sfx.sentinel()` |

`syncPowerButtons()` in `src/game/game.js` is the only place the touch buttons
are shown or hidden: `#btn-jump` at one stone or more, `#btn-dash` at two,
`#btn-blast` at three, `display` set to `""` or `"none"`. It runs at build
time, on every pickup and on restore. All three sit in the `#touch` block of
`index.html`; `#btn-plant` beside them is not gated on stones.

`#objective` reads "Collect the six stones" in the markup, then on each pickup
`Stone ${n}/6 — unlocked: ${POWERS[n - 1]}`, so "Stone 1/6 — unlocked: super
jump" and "Stone 2/6 — unlocked: dash". The sixth takes the other branch of
the same `if`, so `POWERS[5]` — "the gate" — is never printed; the pill reads
"Aegis shield armed — destroy the sentinel at the castle".

## 2. Super jump

**Rule.** `jump()` returns early unless three things hold: at least one stone,
not driving, and `computedGrounded()` true — Rapier's character controller, so
a jump is refused in mid-air and again on the landing frame. There is **no
cooldown in the code**; the grounded check is the whole rate limit. No coyote
time, no buffering.

**Numbers.** `state.vy = 12.5`, then `sfx.jump()`, a sine blip sliding 300 to
620 over 0.18 s. Gravity is 22 units a second squared, subtracted in `walk()` in
`src/game/loop.js` and matching the world gravity `{ x: 0, y: -22, z: 0 }` in
`src/core/physics.js`. At the loop's fixed 1/60 s step that is **about 3.45
units at the apex and 1.13 s in the air**.

**Feel spec.** The hero rises about three and a half units and lands where he
left off: no horizontal impulse, so whatever sideways speed you carried is all
the distance you get. The camera rides up with him, its target height
`nt.y + 1.55` plus a small bob. The field of view does not change. One short
upward blip, nothing on landing. Whether that arc feels right is **not
stated**.

**Acceptance test.**

1. **"The powers stay locked until their stone is taken."**
   `test/game.test.js`: all four power functions on a fresh game — no sound,
   `state.vy` still 0.
2. **"Jump needs the ground under your feet and no car."** Same file: airborne,
   then `driving`, then neither — `calls.jump` 0, 0, 1, `state.vy` ends at 12.5.

## 3. Dash

**Rule.** `dash()` returns early under two stones or while driving, then checks
`game.dashReady`; if `performance.now() / 1000` is still before it, it returns.
Otherwise `dashReady = now + 1.2`, `dashUntil = now + 0.3`, and `sfx.dash()`.

**Numbers.**

| quantity | value |
| --- | --- |
| cooldown | **1.2 s** |
| duration | **0.3 s** |
| speed multiplier | **×3** while `now < game.dashUntil` |
| base speeds | 5.5 walking, 9 while `ShiftLeft` is held |
| so | 16.5 walking, 27 sprinting |
| field of view | 78 dashing, 74 sprinting, 70 otherwise |
| bob | 17 rad/s dashing, 11 walking, amplitude 0.03 |

Cooldown and duration are in `dash()`; the rest is `walk()` in
`src/game/loop.js`, whose speed line is
`(keys.has("ShiftLeft") ? 9 : 5.5) * (dashing ? 3 : 1)` — the dash multiplies
whatever the base is, so dashing while sprinting is 27, not 16.5. `sfx.dash()`
is a sawtooth blip sliding 180 to 520 over 0.2 s. There is no dash impulse, no
invulnerability window and no charge state — **not in the code**.

**Feel spec.** For three tenths of a second you are three times as fast, the
frame opens from 70 to 78 degrees and the head bob quickens from 11 to 17
radians a second; then all three ease back. What the intended rhythm of a dash
is, a dodge or a sprint starter, is **not stated**.

**Acceptance test.**

1. **"Dash fires once, then waits out its 1.2 s cooldown."**
   `test/game.test.js` asserts `dashReady = now + 1.2` and `dashUntil = now +
   0.3`, refuses a second call in the window and one 1 ms early, and fires on
   the call 1 ms after.
2. **"Dash is refused while driving."** No sound, `dashUntil` still 0.
3. **"Space and Shift do nothing while you are driving."**
   `test/controls.test.js` presses both with `state.driving` true — neither
   handler runs; clearing the flag lets `Space` through.
4. **"Dashing triples the speed and widens the field of view."**
   `test/loop.test.js` holds `dashUntil` five seconds out, steps 90 frames with
   `KeyW` down, and asserts `state.heroSpeed > 9` and `fovTarget === 78`.

## 4. Repulsor blast

**Rule.** `blast()` returns early under three stones, or once the run is
finished — it does **not** check `state.driving`. It then checks
`game.blastReady`, and if the cooldown is running returns; otherwise
`blastReady = now + 0.55` and `sfx.blast()`. It is a cone, not a projectile:
everything is tested against `camera.getWorldDirection()` and
`camera.position`.

**Numbers.**

| target | range | aim | effect |
| --- | --- | --- | --- |
| the sentinel, while active | **< 45 units** | `dot > 0.82` | **25 damage** of its 100 |
| each patrol bot | **< 26 units** | `dot > 0.8` | dies, hidden, back after **9 s** |

The dot is against the normalised direction to the target. Four blasts finish
the sentinel, since `sentinelHp` starts at 100 and the damage is a flat 25. On a
hit the eye's `emissiveIntensity` goes to 9 and a 120 ms timer puts it back to
5, but the sentinel's per-frame update rewrites that value every frame (9
enraged, 5 otherwise), so the flash is overwritten by the next frame unless the
sentinel is already enraged. Bots respawn nine seconds later by a flag flip in
`updateGame`. `sfx.blast()` is a square blip sliding 140 to 60 over 0.22 s, the
lowest of the three.

**Feel spec.** A short low thump, no projectile and no travel time: whatever is
in the cone and in range is hit on the frame you press. The 0.55 s cooldown
makes the blast a slower rhythm than the dash. Bots go out silently — there is
no bot sound in `src/audio.js` — and come back nine seconds later. Whether the
cone is meant to feel generous is **not stated**.

**Acceptance test.**

1. **"Blast fires once, then waits out its 0.55 s cooldown."**
   `test/game.test.js` asserts `blastReady = now + 0.55`, refuses a second call
   in the window and one 1 ms early, and fires on the call 1 ms after.
2. **"Win() stops the clock, records the best time and shows the victory
   panel."** The harness aims the camera at (0, 5, -56) from (0, 5, -20) — 36
   units out, inside the range and dead on the axis — and the test asserts the
   run ends on the fourth blast, 600 ms apart. That is the only assertion of the
   25 damage or the range in the suite.
3. **The rest is not asserted.** No test reads the 45-unit range, the 0.82 cone,
   the 26 units, the 0.8 cone or the 9 s respawn directly; the bots have no test
   at all.

## 5. Portal hop

The fourth entry in `POWERS`: `portalHop()` in `src/game/game.js`, on `KeyQ`
(`src/ui/controls.js`), `keydown` only.

**The rule.** Four stones. Two guards — fewer than four returns, and a press
inside the cooldown returns. A hop sets `game.portalReady = now + 3`, so **3
s** between hops. `state.driving` is not checked, so Q works from the driver's
seat; whether that is intended is not stated.

**The numbers.** `STATIONS` holds **four**:

| id | pos (x, z) |
| --- | --- |
| about | −11, −7 |
| projects | 11, −7 |
| skills | −11, 9 |
| contact | 11, 9 |

The nearest station by planar distance (height ignored) is found, and the hop
lands you on the **next one along**, `STATIONS[(nearest + 1) % STATIONS.length]`
— from Contact that wraps to About. The landing point is that station's `pos`
with **+2.6 on both x and z** and y **1.1**:
`setTranslation({ x: next.pos[0] + 2.6, y: 1.1, z: next.pos[2] + 2.6 }, true)`.
2.6 is an offset on each axis, not a radius, so the arrival sits 3.68 units
from the station centre every time, and y is set outright.

**Feel spec.** One press, one teleport: a single `setTranslation`, no portal
mesh, no fade, no charge time. The only sound is `sfx.dash()` — the dash's own
blip (`src/audio.js`: 180 Hz sawtooth, 0.2 s, sliding to 520).

**Acceptance test.** `test/game.test.js`: "the powers stay locked until their
stone is taken"; "portal hop moves you to the next station and then waits 3 s"
(player at 0, 0, where all four are equidistant so About wins; a press 1 ms
early does nothing, one at 3 s lands on the next station); "portal hop wraps
round from the last station to the first". `test/controls.test.js` maps `KeyQ`
to `portalHop`.

## 6. Car boost

The fifth power, and the only held one. `src/game/car.js`, in `driveCar()`:

```
const boost = keys.has("ShiftLeft") && game.stones >= 5 ? 1.5 : 1;
```

**The rule.** Five stones, Shift held while `state.driving`. The multiplier
goes on the clamp, not on acceleration: `Math.min(CAR.maxSpeed * boost,
carSpeed)`. `CAR.maxSpeed` is **24**, so the boosted ceiling is **36**; reverse
stays clamped at `CAR.reverseSpeed` **8**, and accel (15), brake (30) and drag
(0.45) are unchanged.

**The field of view.** The same function sets `state.fovTarget = 70 +
Math.min(Math.abs(carSpeed) / 24, 1) * 4 + (boost > 1 ? 6 : 0)` — 70 at rest,
74 at 24, up to **80** boosted.

**What Shift does on foot.** `keydown` for `ShiftLeft` while **not** driving
calls `dash()` (stone 2, its own 1.2 s cooldown, 0.3 s at ×3 speed); while
Shift is **held** on foot the walker in `src/game/loop.js` reads the same key
for a sprint, speed **5.5 → 9** and `fovTarget` **70 → 74** (78 while a dash
is live). One key is both sprint and dash on foot; in the car it is only the
boost. There is no cooldown in the code for the boost — it is held, not fired
— and it costs nothing.

**Feel spec.** A raised ceiling and a wider lens, and nothing else: below 24
the boost does not push you past 24, it only stops the clamp at 36. The phone
layout has no boost — `index.html` carries `btn-jump`, `btn-dash` and
`btn-blast` only, and the boost line reads `keys`, which the touch path never
fills.

**Acceptance test.** `test/car.test.js`: "the car starts parked on the plaza
edge with the tuned driving constants" asserts `CAR.maxSpeed` 24; "boost needs
five stones and raises the top speed" drives 400 fixed steps on `KeyW` alone
(at or under 24) then on `KeyW` and `ShiftLeft` at five stones (above 24, at
or under 36); "the field of view widens as the car gets faster" asserts 70 at
rest and 73.5 to 74 at 24 — the +6 term is asserted nowhere.
`test/controls.test.js`: "Space and Shift do nothing while you are driving".

## 7. The gate

The sixth entry in `POWERS`, and the only one that fires without an input.

**The rule.** `game.total` is **6**. In `collectStone()`, the moment
`game.stones >= game.total`, one block runs: `game.gateOpen = true`,
`gate.visible = false`, `world.removeCollider(gateCollider, true)`,
`sentinelActive = true`, `sentinel.visible = true`,
`sentinelLight.intensity = 40`, `sfx.sentinel()`, `game.shieldReadyAt = now`,
and the objective becomes "Aegis shield armed — destroy the sentinel at the
castle". `restoreProgress()` writes the same block for a save that already has
six stones, without the sound and with the shorter line "Destroy the sentinel
at the castle". Nothing else in `src/` reads `gateOpen`: the opening is the
hidden mesh and the removed collider.

**The numbers.** The gate is `BoxGeometry(16, 7, 0.6)` at **(0, 3.5, -50)** —
16 wide, 7 tall, 0.6 thick, black with an amber emissive (`0xffb347`,
intensity 2.4) at opacity 0.7. Its collider is `cuboid(8, 3.5, 0.4)` at the
same point (half extents). The sentinel stands at (0, 5, -56).

**win().** The gate opens on the sixth stone; the run ends when the sentinel
falls. `blast()` (stone 3, 0.55 s cooldown) takes **25** off `sentinelHp`,
which starts at **100**, so four hits, each needing the sentinel within **45
units** and inside a cone of dot > 0.82. At zero `win()` runs: an early return
if `game.finished`; otherwise `finished = true`, `finishAt =
performance.now()`, the sentinel inactive and hidden, `sfx.victory()`, and
`ms = finishAt - startAt` compared with `game.best`. Only a faster run writes:
`game.best = ms`, `save.patch({ best: ms })`, `ghost.saveBest(ms)`. Then the victory panel is
unhidden, `#victory-stats` reading `Time m:ss · best m:ss`; the title is "The
sentinel falls." and the one button, "Play again", reloads the page. The HUD
clock freezes at `finishAt`.

**Feel spec.** The gate stands 16 wide and 7 tall on the plaza's north axis at
z −50, and it opens at the instant of the sixth pickup — no walk to it, no key
to turn. After that the win is a fight: four blasts on a 0.55 s clock while
the sentinel fires bolts and, at or under 50 hp, runs enraged.

**Acceptance test.** `test/game.test.js`: "the sixth stone opens the gate and
wakes the sentinel" (`gateOpen` true, `gate.visible` false, one collider
removed, the sentinel visible, its sound played, that objective text); "the
sentinel stays hidden until the sixth stone"; "restoring a finished run
re-opens the gate and wakes the sentinel"; "win() stops the clock, records the
best time and shows the victory panel" (`finishAt` 4800, `best` 3800, the save
blob, the ghost call, the panel, no second win); "a slower run leaves the best
time alone".

## 8. The six in one table

| power | stones needed | input | cooldown | what it changes |
| --- | --- | --- | --- | --- |
| super jump | 1 | Space, on foot and grounded | no cooldown in the code | vertical velocity set to 12.5 |
| dash | 2 | Shift, on foot | 1.2 s | walk speed ×3 for 0.3 s, fov 78 |
| repulsor blast | 3 | F | 0.55 s | a cone of 45 units, dot > 0.82: −25 sentinel hp, bots within 26 down for 9 s |
| portal hop | 4 | Q | 3 s | move to the next station, +2.6 on x and z, y 1.1 |
| car boost | 5 | Shift while driving | no cooldown in the code, it is held | top speed 24 → 36, fov +6 |
| the gate | 6 | none, it fires on the sixth stone | not applicable | gate hidden, collider removed, sentinel wakes, shield armed |

Stones are counted from `game.stones`, and the unlock line on the objective
pill is `Stone n/6 — unlocked: POWERS[n - 1]` — the order of the `POWERS`
array is the order of the stones. Touch buttons exist for the first three only.

**What is not stated.** Why the thresholds fall at 1 to 6 in that order; why
the portal lands at +2.6 on both axes rather than at a radius; why the hop's
cooldown is 3 s and the dash's 1.2 s; why Q is allowed from the driver's seat;
whether the boost costs anything or lasts a set time; and any playtest value
behind the 1.5 multiplier or the +6 on the field of view. The powers carry no
names beyond the six strings in `POWERS`, and a portal destination is a
station label, not a place name. Whether the gate and the sentinel are the
"castle" the objective names is not stated.
