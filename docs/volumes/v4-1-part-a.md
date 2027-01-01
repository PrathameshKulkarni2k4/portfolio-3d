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
