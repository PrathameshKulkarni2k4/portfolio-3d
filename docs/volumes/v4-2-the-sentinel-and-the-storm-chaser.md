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
