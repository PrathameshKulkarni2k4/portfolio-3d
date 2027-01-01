# Volume 4, Chapter 3 — The ghost and the time-trial

A run of the game is timed, and the fastest run you have ever finished is
replayed beside you the next time you start. That replay is the ghost: one
translucent capsule that walks the same ground a little ahead or behind you,
carrying no input, no damage and no weight. This chapter is the reference for
it — the module and the two `localStorage` keys it touches, the rate at which
it records, the exact bytes it saves, the rules that decide when the figure is
on screen and where it stands, the timer it is pinned to, and the numbers that
tune the whole thing.

Every number below is read from the code that ships at this commit:
`src/game/ghost.js` (106 lines, the whole ghost), `src/game/game.js` for the
timer, `win()` and the best-time rule, `src/game/loop.js` for the call site,
`src/game/save.js` for the save file the best time lives in, `src/ui/controls.js`
for what starts a run, `src/main.js` for the wiring, `src/core/physics.js` and
`src/game/hero.js` for the shapes the ghost is drawn against, `index.html` for
the HUD, and `test/ghost.test.js`, `test/game.test.js` and `test/save.test.js`
for what is asserted. Anything the code does not settle is written "not stated".
Line numbers were checked against the branch `volumes/end-to-end` at commit
`1c423f3` when this chapter was written (2 January 2027).

Two chapters sit beside this one. Volume 4, Chapter 2
(`docs/volumes/v4-2-the-sentinel-and-the-storm-chaser.md`) owns `win()`, the
sentinel and the objective pill that ends the run — the ghost is saved from
inside that same `win()`. Volume 4, Chapter 1
(`docs/volumes/v4-1-the-six-powers.md`) owns the six stones and the gate that
lead up to it. This chapter does not repeat either.

**A note on the word "replay".** The repository has two unrelated replays, and
they are easy to confuse:

| | the ghost | the run replay |
| --- | --- | --- |
| file | `src/game/ghost.js` | `src/game/replay.js` |
| what it stores | the player's **positions**, 4 numbers per frame | the **input** log, 4 numbers per keyframe |
| rate | about 10 Hz, one call per rendered frame | every fixed 1/60 s physics step, change-only |
| version constant | `GHOST_VERSION = 1` (`ghost.js:12`) | `REPLAY_VERSION = 1` (`replay.js:22`) |
| cap | none (`ghost.js` has no length check on write) | `MAX_FRAMES = 72000` (`replay.js:24`) |
| storage | `localStorage`, key `p3d-ghost` | a base64url string in the URL `#run=` fragment |
| purpose | race your best time | reproduce a run exactly |

Everything in this chapter is about the first column. `replay.js` is mentioned
only where the two touch (`src/game/loop.js:214`, `:220`), and it is not the
ghost.

---

## 1. What the ghost is and where it lives

The ghost lives entirely in `src/game/ghost.js`. There is no `ghost` entry in
`src/config.js`, no data file, no CSS, no HTML element and no audio: a grep of
the tree for `ghost` returns the module and its test, the wiring in `main.js`
(the factory call at `:271`, the three deps at `:366`, `:451`, `:557`, the
console hook at `:586`), `game.js` (`:19` the dep, `:527` the one call),
`loop.js` (`:38`, `:233`–`234`), `controls.js` (`:18`, `:92`), one line of
`save.js` (a legacy key), one comment in `src/ui/settings.js:99`, the docs, and
two hits that are not the ghost at all: `.cta.ghost` in `src/style.css:809`,
a button style on the resume link, and the same class on the link itself
(`src/config.js:112`).

**The factory.** `createGhost(scene, deps)` (`ghost.js:8`) takes the scene and
exactly two dependencies (`:9`):

| dep | what it is | where it is supplied |
| --- | --- | --- |
| `getGame` | `() => game`, the live game object | `src/main.js:271` |
| `getPlayer` | `() => playerBody`, the Rapier rigid body | `src/main.js:271` |

Only four fields of `game` are ever read: `started` (`:53`, `:70`), `finished`
(`:53`, `:70`), `startAt` (`:54`, `:75`) — and nothing else. `getPlayer()` is
used for one call, `translation()` (`:57`), which returns `{x, y, z}`. The
ghost never reads the camera, the keys, the weather, the stones or the save.

It is constructed once, at `src/main.js:271`, before the world's other modules
and immediately after the contact-shadow import block:

```
const ghost = createGhost(scene, { getGame: () => game, getPlayer: () => playerBody });
```

and the same object is then handed to `createGame` (`main.js:366`), to
`createLoop` (`main.js:451`) and to `createControls` (`main.js:557`), and
published on `window.__p3d.ghost` (`main.js:586`). It has no other owner.

**The two constants.** Both are module-private, not exported:

| name | value | line | note |
| --- | --- | --- | --- |
| `GHOST_KEY` | `"p3d-ghost"` | `ghost.js:11` | the only `localStorage` key the ghost reads or writes |
| `GHOST_VERSION` | `1` | `ghost.js:12` | written into every blob; checked on read |

Neither is in `src/config.js`, and no other module imports either.

**What a fresh ghost is.** On construction the module reads storage once
(`ghost.js:28`, `let ghostData = readGhost();`) and holds the parsed blob in a
closure variable for the life of the page. The frame buffer is a separate
array, `ghostFrames = []` (`:30`), with two scalars beside it, `ghostClock = 0`
(`:31`) and `ghostNext = 0` (`:32`). Note the shape of the file: `ghostData`,
the constants, `readGhost`, `recordGhost` and `replayGhost` are written at
column 0 inside the factory, while the mesh block (`:34`–`49`) and the returned
`reset`/`saveBest` (`:89`–`103`) are indented — cosmetic only, no behavioural
difference, but it is why the excerpted code below shows mixed indentation.

**The figure in the scene.** One `THREE.Group` (`ghost.js:34`) holding one mesh
(`:36`–`44`), added to the scene (`:48`) and hidden (`:47`):

```
const ghostGroup = new THREE.Group();
{
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.34, 1.05, 6, 12),
    new THREE.MeshBasicMaterial({
      color: 0x9fe8ff,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  body.position.y = 0.9;
  ghostGroup.add(body);
  ghostGroup.visible = false;
  scene.add(ghostGroup);
}
```

Read out of that block:

| property | value | line |
| --- | --- | --- |
| geometry | `CapsuleGeometry(0.34, 1.05, 6, 12)` | `ghost.js:37` |
| radius / cylinder length | 0.34 / 1.05 world units | `:37` |
| cap segments / radial segments | 6 / 12 | `:37` |
| total height | 1.73 world units (1.05 + 2 × 0.34) | computed from `:37` |
| material | `MeshBasicMaterial` — unlit | `:38` |
| colour | `0x9fe8ff` | `:39` |
| transparent | `true` | `:40` |
| opacity | `0.28` | `:41` |
| `depthWrite` | `false` | `:42` |
| mesh offset inside the group | `y = 0.9` | `:45` |
| initial visibility | `false` | `:47` |
| children of the group | one mesh, nothing else | `:46` |

There is no light, no `castShadow`, no `receiveShadow`, no `renderOrder`, no
name, no outline, no trail, no sound and no label. `MeshBasicMaterial` ignores
scene lighting entirely, so the figure keeps the same flat cyan in daylight,
at night and under lightning (`:38`). `depthWrite: false` means it never
occludes anything behind it; `depthTest` is left at its default, so opaque
geometry in front of it still hides it.

**No collision, and this is by construction.** `ghost.js` never touches the
physics world: it does not import Rapier, never calls `createCollider`, never
creates a rigid body, and `main.js:271` hands it only the scene, the game
getter and the player getter. The mesh is a plain scene child. Nothing reads
its position back — the only writes to `ghostGroup` are `position.set`
(`:85`) and `visible` (`:47`, `:71`, `:77`, `:86`). The ghost therefore cannot
block the player, be hit, deal damage, appear on the minimap or be affected by
the sentinel, the bots or the storm chaser. No test asserts any of this; it
follows from the file.

**The API.** Four functions, returned at `ghost.js:105`:

| name | signature | called from |
| --- | --- | --- |
| `record` | `recordGhost(dt)` | `src/game/loop.js:233`, once per rendered frame |
| `replay` | `replayGhost()` | `src/game/loop.js:234`, once per rendered frame |
| `reset` | `reset()` | `src/ui/controls.js:92` (the start button) and `ghost.js:102` (`saveBest`) |
| `saveBest` | `saveBest(ms)` | `src/game/game.js:527` (`win()`) |

---

## 2. Recording

**The claim in the header.** The file's own comment says the run is "recorded at
10 Hz" (`ghost.js:2`). The code agrees on the throttle and is a little more
generous than the comment: the sample interval is **0.1 s of wall clock, checked
once per rendered frame**, and the sample lands on the first frame at or after
the threshold, not on a fixed grid.

**The function.** `recordGhost(dt)` (`ghost.js:51`–`65`), in full:

```
function recordGhost(dt) {
  const game = getGame();
  if (!game.started || game.finished) return;
  ghostClock = (performance.now() - game.startAt) / 1000;
  if (ghostClock >= ghostNext) {
    ghostNext = ghostClock + 0.1;
    const pt = getPlayer().translation();
    ghostFrames.push({
      t: +ghostClock.toFixed(2),
      x: +pt.x.toFixed(2),
      y: +pt.y.toFixed(2),
      z: +pt.z.toFixed(2),
    });
  }
}
```

Line by line:

| line | what it does |
| --- | --- |
| `:51` | the parameter `dt` is accepted and **never read** — the whole function is on wall clock |
| `:52` | `getGame()`, the injected getter |
| `:53` | returns unless the run has started and has not finished |
| `:54` | the ghost's clock is `(performance.now() - game.startAt) / 1000`, in seconds |
| `:55` | the throttle: record only when the clock has reached `ghostNext` |
| `:56` | `ghostNext = ghostClock + 0.1` — the next threshold is 0.1 s after the sample just taken |
| `:57` | the player body's `translation()` — the Rapier capsule's centre |
| `:58`–`63` | one object pushed: `t`, `x`, `y`, `z`, each rounded to two decimals with `toFixed(2)` and unary `+` |

**What a frame holds.** An object, not an array — this is the one place where
the ghost's shape differs most from `replay.js`, whose entries are 4-element
arrays:

| field | meaning | type | precision | line |
| --- | --- | --- | --- | --- |
| `t` | seconds since `game.startAt` | number | 2 decimals | `:59` |
| `x` | player body `x` at the sample | number | 2 decimals | `:60` |
| `y` | player body `y` at the sample | number | 2 decimals | `:61` |
| `z` | player body `z` at the sample | number | 2 decimals | `:62` |

Nothing else is stored per frame: no keys, no yaw or pitch, no health, no
`driving` flag, no car position, no stone count, no weather. `ghost.js` has no
import of `state.js` and no access to `state.keys`, so the recorded run cannot
be re-simulated — it can only be drawn.

**The throttle, precisely.** `ghostNext` is advanced from the *actual* sample
time rather than from a multiple of 0.1, so rounding drift cannot accumulate,
but the sample can only happen on a rendered frame. `ghost.record(dt)` is
called once per frame at `src/game/loop.js:233`, *after* the fixed-step loop
(`loop.js:211`–`221`) — so the recording resolution is the render frame rate,
not the 60 Hz simulation rate. At 60 fps the gap is 6 or 7 frames, i.e. 0.1 s or
0.1167 s.

Simulating the exact rule of `:55`–`:56` against a constant frame rate (a
computation from the code, not a measurement in the game):

| render rate | frames per sample gap | sample gap | samples in 60 s | effective rate |
| --- | --- | --- | --- | --- |
| 30 fps | 3 or 4 | 0.1000–0.1333 s | 548 | ≈ 9.13 Hz |
| 60 fps | 6 or 7 | 0.1000–0.1167 s | 546 | ≈ 9.10 Hz |
| 120 fps | 12 or 13 | 0.1000–0.1083 s | 584 | ≈ 9.73 Hz |
| 144 fps | 15 | 0.1042 s | 576 | ≈ 9.60 Hz |

So the interval is never shorter than 0.1 s and is 0.1 s only when a frame
falls exactly on the threshold; the header's "10 Hz" is the throttle ceiling,
and the realised rate is roughly 9.1 to 9.7 Hz. The first sample lands on the
first frame after the start button, so `frames[0].t` is small but is not
guaranteed to be `0`. None of this is asserted by a test.

**No cap, no trimming.** `ghostFrames` is only ever appended to (`:58`) or
replaced wholesale by `reset()` (`:90`). There is no maximum length, no ring
buffer, no decimation and no truncation anywhere in `ghost.js` — the only length
check in the module is the **minimum** of 2 on read (`:24`). `replay.js` has
`MAX_FRAMES = 72000` (`replay.js:24`); the ghost has no equivalent. A long run
is therefore a long blob, and the write is unprotected except by the `try` at
`:95`.

**When it records.** Only while `game.started && !game.finished` (`:53`).
`game.started` is set to `true` and `game.startAt` to `performance.now()` in
the start-button handler (`src/ui/controls.js:89`–`90`), so the ghost's clock
and the HUD timer start at the same instant. Recording therefore begins on the
first frame after the click — which is also the first frame of the 3.6 s
fly-in (`INTRO_LEN` at `loop.js:12`, assigned to `state.introT` at
`controls.js:91`). No code gates the keydown handler on `introT`
(`controls.js:48`–`82`), and the fixed-step loop does not check it either
(`loop.js:211`–`221`), so the fly-in is both recorded and counted by the timer.
Whether that is intended is not stated.

Recording stops the instant `win()` sets `game.finished = true`
(`src/game/game.js:516`) — `win()` then calls `ghost.saveBest(ms)` on the very
next lines. Frames are not recorded for the victory panel, and since
`game.finished` is never set back to `false` anywhere in `src/` (only
`game.js:516` writes it), a page hosts exactly one recorded run.

**Two paths that skip the call.** In photo mode the frame returns early at
`loop.js:204`, before `ghost.record(dt)` at `:233` and `ghost.replay()` at
`:234`. Neither recording nor replay advances while photo mode is on, but the
clock behind both is `performance.now()` (`ghost.js:54`, `:75`), which does not
stop — so on leaving photo mode the ghost's timeline has moved on by however
long photo mode was held. No code compensates for it.

**Every run, or only the best?** Every run is recorded into memory; only a run
that beats the stored best is *written* to `localStorage`, and that decision is
made in `game.js`, not in `ghost.js` (see §3). `ghost.saveBest(ms)` takes the
current `ghostFrames` as it stands, writes it, then clears the buffer.

---

## 3. The save shape

**The blob.** `saveBest(ms)` (`ghost.js:94`–`103`) builds and writes one object:

```
function saveBest(ms) {
  try {
    const blob = { version: GHOST_VERSION, time: ms, frames: ghostFrames };
    localStorage.setItem(GHOST_KEY, JSON.stringify(blob));
    ghostData = blob;
  } catch {
    /* storage full or blocked */
  }
  reset();
}
```

Serialised, it is a single JSON object under the key `p3d-ghost` with three
fields. A real blob for a 12-second run, with the rounding the code applies,
looks like this:

```json
{
  "version": 1,
  "time": 12345,
  "frames": [
    { "t": 0.02, "x": 0, "y": 1.1, "z": 12 },
    { "t": 0.12, "x": 0.03, "y": 1.1, "z": 11.87 },
    { "t": 0.22, "x": 0.09, "y": 1.1, "z": 11.61 }
  ]
}
```

(Whitespace added here for reading; `JSON.stringify` at `:97` writes it with
none.)

| path | type | written at | read at | notes |
| --- | --- | --- | --- | --- |
| `version` | number, always `1` | `:96` | `:23` | checked with `!==`, so a missing or other-version field rejects the whole blob |
| `time` | number, milliseconds | `:96` | **nowhere** | the winning run's `finishAt - startAt`; written and never read by any code in `src/` or `test/` |
| `frames` | array of objects | `:96` | `:24`, `:68`, `:74` | must be an array of at least 2 for the blob to be used |
| `frames[i].t` | number, seconds, 2 dp | `:59` | `:76`, `:81`, `:84` | the ghost's timeline |
| `frames[i].x` | number, world units, 2 dp | `:60` | `:85` | |
| `frames[i].y` | number, world units, 2 dp | `:61` | `:85` | |
| `frames[i].z` | number, world units, 2 dp | `:62` | `:85` | |

`time` is the one field that is dead weight: the replay never consults it — the
ghost's end is `frames[frames.length - 1].t` (`:76`) — and the HUD's best time
comes from the save file instead (`game.js:59`, `:276`). It is still useful
evidence: it is the only record, in storage, of what the ghost's run cost.
Whether it was written for a future UI is not stated.

**Corrupt and stale blobs.** `readGhost()` (`ghost.js:15`–`26`) is a chain of
four rejections, each returning `null`, and `null` means "no ghost" everywhere
downstream:

| rejection | condition | line |
| --- | --- | --- |
| unparseable JSON | `JSON.parse` throws, caught | `:17`–`21` |
| absent or wrong type | `!data || typeof data !== "object"` | `:22` |
| wrong version | `data.version !== GHOST_VERSION` | `:23` |
| too short | `!Array.isArray(data.frames) || data.frames.length < 2` | `:24` |

The getter is called inside the `try` (`localStorage.getItem(GHOST_KEY) ||
"null"`, `:18`), so a storage getter that throws is caught by the same handler
as bad JSON — the module can never throw at construction. A blob with a
non-numeric `t`, `x`, `y` or `z` is **not** rejected: `readGhost` checks only
that `frames` is an array of at least two entries, and `replayGhost` does no
type check either, so a hand-edited blob with strings or missing coordinates
would produce `NaN` positions rather than an error. Nothing in the suite
covers that case.

`readGhost` runs once per `createGhost` call (`:28`), and `createGhost` is
called once (`main.js:271`), so the blob is parsed once per page load.

**Two keys, not one.** The best time and the ghost's frames live in different
places, written by different modules:

| key | owner | contents | cleared by |
| --- | --- | --- | --- |
| `p3d-save` | `src/game/save.js:15` | `{version, stones, notes, lamps, best}` (`save.js:27`–`29`) | `save.clear()` (`save.js:139`) |
| `p3d-ghost` | `src/game/ghost.js:11` | `{version, time, frames}` | `save.clear()` via `LEGACY_KEYS` (`save.js:20`, `:140`) |

So the ghost blob is **not** part of the save file and is **not** versioned with
it: `SAVE_VERSION` is 2 (`save.js:16`) and `GHOST_VERSION` is 1 (`ghost.js:12`),
and neither module reads the other's constant. `save.js` mentions the ghost in
exactly one place, as a name on the legacy wipe list:

```
// keys older builds wrote. A reset clears them too, so "reset progress" really
// is a wipe — the old v1 blob, the standalone best time and the ghost run.
const LEGACY_KEYS = ["p3d-save-v1", "p3d-best", "p3d-ghost"];
```

(`save.js:18`–`20`.) `clear()` (`save.js:134`–`146`) removes the save key and
then every name in that list (`:140`). The comment calls these "keys older
builds wrote", but the ghost still writes `p3d-ghost` today — so on this branch
the list does double duty: two genuinely retired keys (`p3d-save-v1`, `p3d-best`)
and one live key that a wipe must remove. `save.js` has no idea what the ghost
blob contains and never parses it; `ghost.js` never reads `p3d-save` at all, and
does not import `save.js`.

**The reset path.** The "reset progress" button (`src/ui/settings.js:95`–`103`)
calls the injected `clearSave`, which is `() => save.clear()` (`main.js:517`),
and then reloads the page (`settings.js:101`). The reload is what makes the
wipe take effect on the ghost: `ghostData` is parsed once at construction
(`ghost.js:28`), so a cleared key would otherwise leave the old run replaying
from memory for the rest of the session. No code calls `ghost.reset()` from the
reset button, and there is no other clear path.

**Size.** `JSON.stringify` of one frame is 38 characters at two-decimal
coordinates (`{"t":12.34,"x":-3.21,"y":1.1,"z":5.67}`). Sizes computed from the
frame shape at the nominal 10 Hz and at the 60 fps realised rate of §2:

| run length | frames at 10 Hz | blob at 10 Hz | frames at 60 fps | blob at 60 fps |
| --- | --- | --- | --- | --- |
| 30 s | 301 | ≈ 11.2 kB | 285 | ≈ 10.6 kB |
| 60 s | 601 | ≈ 22.5 kB | 546 | ≈ 20.4 kB |
| 120 s | 1 201 | ≈ 45.1 kB | 1 139 | ≈ 42.8 kB |
| 300 s | 3 001 | ≈ 114 kB | 2 752 | ≈ 105 kB |

That is a little under 20 kB per minute of run, growing linearly with no cap.
Against the usual 5 MB `localStorage` quota, a ghost would have to be roughly
4.5 hours long to matter — but nothing in the code enforces a limit, and the
write failure path is silent (§ below). No size budget test covers it: a grep of
`test/budget.test.js` for `ghost` returns nothing.

**A write that fails.** `setItem` and the in-memory assignment are both inside
the same `try` (`:96`–`:98`), with an empty `catch` (`:99`–`:101`). A quota
error or a blocked storage therefore skips **both**: the blob is not persisted
*and* `ghostData` keeps the previous best, so the session carries on racing the
older ghost. `reset()` sits outside the `try` at `:102`, so the frame buffer is
cleared either way. Nothing is logged; nothing is surfaced to the player.

---

## 4. Replay rules

**When the ghost is on screen.** `replayGhost()` (`ghost.js:67`–`87`), in full:

```
function replayGhost() {
  if (!ghostData || !ghostData.frames || ghostData.frames.length < 2) return;
  const game = getGame();
  if (!game.started || game.finished) {
    ghostGroup.visible = false;
    return;
  }
  const frames = ghostData.frames;
  const now = (performance.now() - game.startAt) / 1000;
  if (now > frames[frames.length - 1].t) {
    ghostGroup.visible = false;
    return;
  }
  let i = 0;
  while (i < frames.length - 2 && frames[i + 1].t <= now) i += 1;
  const a = frames[i];
  const b = frames[i + 1];
  const k = Math.max(0, Math.min(1, (now - a.t) / Math.max(0.001, b.t - a.t)));
  ghostGroup.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
  ghostGroup.visible = true;
}
```

There are five rules in that block, and every one of them can hide the figure:

| # | condition | result | line |
| --- | --- | --- | --- |
| 1 | no blob, no `frames`, or fewer than 2 frames | return, **visibility untouched** | `:68` |
| 2 | the run has not started | `visible = false` | `:70`–`72` |
| 3 | the run has finished | `visible = false` | `:70`–`72` |
| 4 | the ghost's own run is over (`now > last frame's t`) | `visible = false` | `:76`–`79` |
| 5 | otherwise | position set, `visible = true` | `:80`–`86` |

Rule 1 is the odd one: it returns without hiding. It does not matter in
practice, because the group starts hidden (`:47`) and rule 5 at `:86` is the
only place that ever sets it to `true` — so with no ghost data the figure is
simply never shown. Rule 4 uses a strict `>`, so at exactly `now === last.t`
the ghost is still visible and sits on the last frame.

**Its clock.** `now = (performance.now() - game.startAt) / 1000` (`:75`) — the
same expression as the recording clock at `:54`, and the same one `updateHud`
uses for the timer (`game.js:268`–`270`). The ghost is therefore tied to the
HUD clock, not to the physics clock (`state.clock`, `state.js:31`) and not to
the fixed 1/60 s step. Consequences the code makes unavoidable:

- Time spent in photo mode advances the ghost's clock but not the ghost
  (`loop.js:204` returns before `:234`), so it jumps forward on return.
- The ghost's clock starts at the start-button click, together with the timer
  (`controls.js:89`–`90`), so the 3.6 s fly-in is on the ghost's timeline too.
- A frame drop does not slow the ghost; it interpolates over a wider gap.

**Snapping or interpolating.** It interpolates, linearly, over the segment that
contains `now`:

- the scan at `:81` walks forward from index 0 while the next frame's `t` is at
  or before `now`, stopping at `frames.length - 2` so that `frames[i + 1]`
  always exists;
- `a` is `frames[i]`, `b` is `frames[i + 1]` (`:82`–`83`);
- `k` is the fraction across the segment, clamped to `[0, 1]` (`:84`), with the
  denominator floored at 0.001 s so two frames stamped with the same `t` cannot
  divide by zero;
- the position is `a + (b - a) * k` on all three axes (`:85`).

Because the scan is a linear walk from index 0, the cost is O(n) per frame; with
a 10-minute run at 10 Hz that is a scan of up to ~6 000 entries sixty times a
second. `replay.js` uses a binary search for its input lookups (`replay.js:203`–
`222`); the ghost does not. No test measures it, and there is no comment about
it in the file.

`y` is interpolated along with `x` and `z`, so a jump in the recorded run is
reproduced as a rise and fall in the ghost's height rather than as a flat
ground track.

**What happens at the end of the ghost's run.** Rule 4: the moment `now` passes
the last frame's `t`, the figure is hidden and stays hidden for the rest of the
player's run. There is no fade, no linger, no "ghost finished" message and no
sound. If the player is slower than the ghost, the ghost disappears first and
the player is left alone with the timer; if the player is faster, the player's
own `win()` sets `finished` and rule 3 hides the ghost at the moment of victory.

**Reset between runs.** `reset()` (`ghost.js:89`–`92`) clears `ghostFrames` and
sets `ghostNext` back to 0, and nothing else:

```
function reset() {
  ghostFrames = [];
  ghostNext = 0;
}
```

It does **not** touch `ghostData` (the saved best), `ghostClock` (recomputed
every call anyway, `:54`), or `ghostGroup.visible`. It is called from two
places: the start button (`controls.js:92`, before `startRun()` at `:95`), and
the tail of `saveBest` (`ghost.js:102`). Because `ghostNext` goes to 0 and the
clock is always ≥ 0, the first `record()` after a reset always takes a sample.

One subtlety follows from the order inside `saveBest`: `ghostData` is assigned
the new blob at `:98` and the buffer is emptied at `:102`. On the winning run,
`win()` has already set `finished = true`, so rule 3 hides the ghost from that
point on and the freshly stored run cannot be raced in the same session. The
new best only becomes a visible ghost after a reload. Whether that was intended
is not stated — `game.finished` is never reset (`game.js:516` is its only write).

A run opened from a `#run=` link takes the other start path (`controls.js:107`–
`112`), which sets `game.started` and `game.startAt` but does **not** call
`ghost.reset()`. That branch runs at construction time, before anything has
been recorded, so the buffer is already empty and the omission has no effect
today. It is still a second start path that the ghost is not wired into.

**Where it stands.** The group's position is the recorded player position,
copied across (`:85`), and the mesh inside it is offset by `y = 0.9` (`:45`).
Read against the shapes the rest of the game uses:

| body | capsule | half height | placed at | line |
| --- | --- | --- | --- | --- |
| the player | Rapier `capsule(0.6, 0.35)` | 0.95 | rigid body translation, spawned at `(0, 1.1, 12)` | `src/core/physics.js:76`, `:79` |
| the hero model | — | — | `hero.position.set(t.x, t.y - 0.95, t.z)`, i.e. its feet at the capsule's bottom | `src/game/hero.js:205` |
| the ghost | three.js `CapsuleGeometry(0.34, 1.05, 6, 12)` | 0.865 | mesh at `group.position.y + 0.9`, group at the recorded `t` | `ghost.js:37`, `:45`, `:85` |

Arithmetic from those lines: the ghost's capsule centre sits 0.9 units above
the player's capsule centre, so its bottom edge is 0.9 − 0.865 = 0.035 units
above the recorded body centre, while the hero's feet are 0.95 units below it —
a gap of about **0.98 units** between the hero's feet and the bottom of the
ghost at the same spot. The ghost is therefore drawn floating roughly a metre
above the ground the hero walks on. Whether that is deliberate (a figure that
hovers) is not stated, and no test asserts the offset. `EYE = 0.9`
(`physics.js:88`) is the same number as the mesh offset; no code links them.

**Appearance and visibility, in one place.** The material constants are
`ghost.js:36`–`44`; there is no other material in the module and no way to
change them at runtime — no exported setter, no config entry, no CSS. Nothing
in `src/ui/` reads or writes the ghost except the one `reset()` call in
`controls.js:92`.

---

## 5. The time-trial

**A run starts** on the start button (`index.html`'s `#start-btn`, handled at
`src/ui/controls.js:86`–`99`). Inside the handler, guarded by `if (!game.started)`:

| step | line | effect |
| --- | --- | --- |
| `initAudio()` | `controls.js:87` | the audio context, unrelated to the timer |
| `game.started = true` | `:89` | opens the recording gate (`ghost.js:53`) |
| `game.startAt = performance.now()` | `:90` | the timer's zero, and the ghost's zero |
| `state.introT = INTRO_LEN` | `:91` | the 3.6 s camera fly-in (`loop.js:12`) |
| `ghost.reset()` | `:92` | empties the frame buffer |
| `startRun()` | `:95` | the `replay.js` input log (`controls.js:39`, `:95`) |

The guard means the second click on the start button (after pointer lock is
released with Escape, `controls.js:100`–`103`) cannot restart the timer.

**The timer** is derived, never accumulated. `updateHud()` computes it fresh
from the wall clock each time it runs (`game.js:267`–`278`):

```
const ms = game.started
  ? (game.finished ? game.finishAt : performance.now()) - game.startAt
  : 0;
```

(`game.js:268`–`270`.) It stops at `game.finishAt` once the run is over, so the
display freezes at the finishing time rather than running on. The readout is
`fmtTime(ms)` (`game.js:258`–`263`): whole seconds, floored, as `m:ss` with the
seconds zero-padded — `0:03`, `1:07`, `12:00`. The HUD is only rewritten when a
cheap key changes (`game.js:271`–`273`: stones, whole seconds, rounded health),
so the timer ticks once a second and nothing else about it is repainted.

**Where the time is shown.**

| element | markup | written at | content |
| --- | --- | --- | --- |
| `#stat-time` | `index.html:104`, label `TIME` | `game.js:275` | the current run, `m:ss`, or `0:00` before the start |
| `#stat-best` | `index.html:105`, label `BEST` | `game.js:276` | the stored best as `m:ss`, or an em dash `—` when there is none |
| `#victory-stats` | `index.html:145` | `game.js:529` | `Time m:ss · best m:ss` |

Both HUD figures are read by the same `updateHud()` call, which runs inside
`updateGame` (`game.js:653`) once per frame unless the HUD key is unchanged
(`:272`). Nothing else in the UI shows a time: a grep of `src/ui/` for `best`
returns one hit, the comment in the reset handler (`src/ui/settings.js:98`), and
the minimap, the objective pill and the help panel do not mention the time-trial
at all.

**Where the best time is stored.** In the save file, not in the ghost blob:
`game.best` is seeded from `save.data.best` at construction (`game.js:59`,
with the comment at `:58`), and written back by `save.patch({ best: ms })` at
`game.js:525`. `saveProgress()` (`game.js:362`–`370`) also carries `best`
(`:368`) whenever progress is saved, and `parseSave` keeps only a finite
positive number (`save.js:70`–`71`) — a `0`, a negative or a `NaN` becomes `0`,
which is the "no best" value and the reason `#stat-best` shows `—`.

**A run ends** when `win()` fires (`game.js:514`–`531`) — the sentinel's death,
covered in Volume 4, Chapter 2. `win()` is guarded by `if (game.finished)
return` (`:515`), so it runs once. The time-trial part of it is:

```
const ms = game.finishAt - game.startAt;
if (!game.best || ms < game.best) {
  game.best = ms;
  if (save) save.patch({ best: ms });
  // keep this run as the ghost to race next time
  ghost.saveBest(ms);
}
hud.victoryStats.textContent = `Time ${fmtTime(ms)} · best ${fmtTime(game.best)}`;
hud.victory.classList.remove("hidden");
```

(`game.js:522`–`530`.)

**The new-best rule**, exactly as written: `!game.best || ms < game.best`
(`game.js:523`). It is a strict comparison, so a run that ties the best is not a
new best. `!game.best` treats `0` as "no best yet", which matches
`save.js`'s use of `0` for an unset best (`save.js:29`, `:71`). `ms` is
`finishAt - startAt`, both `performance.now()` milliseconds (`game.js:517`,
`controls.js:90`), so it includes the 3.6 s fly-in and any time spent in a
panel, in photo mode or with the tab in the background.

Three things happen together and only when the run is a new best: `game.best`
is updated in memory (`:524`), the save is patched (`:525`), and the ghost is
written (`:527`). A slower run leaves all three alone — the save keeps the old
best and no ghost is written, which is asserted at `test/game.test.js:467`
(`calls.ghostBest` is `null`, `:484`).

**How the ghost ties into the time-trial.** Only through that one line. There
is no shared clock object, no comparison, no delta. The ghost's timeline and
the timer's both start at `game.startAt` and both read `performance.now()`
(`ghost.js:75`, `game.js:269`), so the figure is in step with the clock on the
HUD without either module knowing about the other. The consequences that fall
out of the code:

| situation | timer | ghost |
| --- | --- | --- |
| before the start button | `0:00` (`game.js:270`) | hidden (`ghost.js:70`–`72`) |
| during the run, inside the ghost's span | counting | visible, interpolating |
| player passes the ghost's last frame | counting | hidden for good (`:76`–`79`) |
| player wins before the ghost's last frame | frozen at `finishAt` | hidden by `finished` (`:70`–`72`) |
| photo mode | keeps counting on the wall clock, display not repainted | frozen on screen (`loop.js:204`) |
| after a new best, same session | frozen | the newly stored run is not raced (`finished` stays true) |
| after a reload | `0:00` until the next start | the stored run replays from the next start |

**No HUD text is about the ghost.** Every string the objective pill can carry
is set through `setObjective` (`game.js:291`–`293`) and none of them mentions
it: `"Aegis shield absorbed the hit — recharging"` (`:323`), `"You were
overwhelmed — back at the plaza"` (`:333`), `"Destroy the sentinel at the
castle"` (`:404`), `Stone n/6 — unlocked: …` (`:406`, `:433`), `"Aegis shield
armed — destroy the sentinel at the castle"` (`:431`), plus the markup's own
`"Collect the six stones"` (`index.html:113`). There is no "beat your ghost"
pill, no split time, no delta against the ghost, no ghost timer and no
announcement when the ghost finishes. The victory panel's only time text is
`Time … · best …` (`game.js:529`). A grep of `index.html` for `ghost` returns
nothing; the word appears in the markup only as a CSS class on the resume link
(`.cta.ghost`, `src/style.css:809`).

**"Play again"** is `location.reload()` (`main.js:497`) — the only way to get a
second run, since nothing resets `game.finished`. After the reload the stored
ghost is read at construction (`ghost.js:28`) and will replay from the next
start button.

**Accessibility.** `docs/accessibility.md:55` records the time-trial under the
"reading is not time-limited" criterion: the timer is optional, and nothing in
the reading surface is on a deadline. The ghost is not in the accessibility
tree at all — it is a three.js mesh with no DOM node, no ARIA and no sound, so
a player who cannot see it loses no information that the HUD does not already
carry (the best time is text in `#stat-best`).

---

## 6. The ghost-as-guide — a proposal, not built

> **Nothing in this section is in the code.** Every capability below is a
> proposal for a later change. The only thing that exists today is what §1–§5
> describe: a translucent capsule that replays your best run's positions beside
> your timer. Where a proposal needs data the blob does not currently hold, that
> is stated with the field it would need.

The recorded blob is already a path — a sequence of `(t, x, y, z)` points
sampled at about 10 Hz — and the game already keeps it in `localStorage` across
reloads. Three of the four things a "guide" would need are therefore already on
disk; the fourth is the one that would have to be added.

**6.1 Lead, don't follow.** Today the ghost is only ever drawn at the position
the best run had at *your* elapsed time (`ghost.js:75`–`85`). It could instead
be run a fixed distance ahead on the recorded path, as a carrot: pick the frame
whose `t` is your current time plus an offset, and draw there. *What it needs:*
nothing new in the blob — the frames carry both position and time. *What it
would change:* a second offset constant, and a rule for what the ghost does
once the offset pushes it past the last frame.

**6.2 Splits.** The blob's `t` field is exactly the timestamp a split needs:
the time the best run reached any point. Comparing the frame nearest the
player's current position against the player's own elapsed time would give a
signed delta in seconds. *What it needs:* a way to find the nearest frame to
the player, which is a search over the same array the replay already walks
(`ghost.js:81`) — or a coarse index built when the blob is read. *What is
missing:* the blob records **positions only**, so a split on "stones taken",
"note read" or "gate opened" cannot be recovered from it; those events are not
stamped into the frame list (`ghost.js:58`–`63`). A splits table would need
either a new field per frame or a separate list of event times in the blob —
which is a `GHOST_VERSION` bump, since `readGhost` rejects any other version
(`ghost.js:23`).

**6.3 A hint trail.** The frames are dense enough (about one every 0.1 s of the
run) to draw a thin ribbon or a row of dim markers along the recorded path,
turned on from the help panel. *What it needs:* a second mesh per ghost, built
once when the blob is read; a toggle. *What it costs:* the path is drawn from a
recording that may run through walls if the best run used the portal hop
(`game.js:490`–`512`), so the trail would need the same discontinuity handling
the replay gets for free by only ever showing one position.

**6.4 A face for the ghost.** The mesh has no rotation set anywhere
(`ghost.js:85` writes position only) and the blob stores no yaw, so the ghost
cannot currently face the direction it is travelling. A capsule is rotationally
symmetric about `y`, so the omission is invisible today. *What it needs:* a
`yaw` field per frame — again a version bump (`ghost.js:12`, `:23`).

**6.5 The ghost of someone else.** The blob is a plain JSON object under one
key; nothing in it is tied to a player. Loading a friend's run would be a matter
of writing their blob into `p3d-ghost`, and `readGhost` would accept it if the
version matched (`:23`). *What it needs:* a way in and out of the page — a
download, a share link, an import box — and, because the blob is up to ~20 kB
per minute (§3), a size limit that does not exist today. `replay.js` already
solves the analogous problem for input logs with a base64url `#run=` fragment and
a `MAX_URL_CHARS` cap (`replay.js:26`, `:285`–`288`); the ghost has neither.

**6.6 What a guide would still not fix.** The ghost never collides, never takes
damage and never interacts — those are properties of the module, not
limitations of the data. A guide built on the same frames inherits all of them.
And the one piece of the time-trial a player most often wants — "was that a good
run for me" — is already answered by `#stat-best` (`index.html:105`) and the
victory line (`game.js:529`); a guide adds a target on the route, not a verdict.

**Priority, if this is ever picked up.** 6.2 first (the data is already there and
a split is the cheapest thing a timer can show), then 6.1, then 6.3, then 6.5.
6.4 is cosmetic. Every one of them is a separate change from this chapter, which
documents only what ships.

---

## 7. Acceptance test

Steps a tester can run by hand in a browser, in order, with no test runner and
no screenshots. Each step names what to look for; a failure of any check means
the ghost or the time-trial has changed and this chapter needs re-reading.

**Setup.** `npm ci && npm run build && npm run preview`, or `npm run dev`, and
open the page in a desktop browser with the console available. Start from a
clean profile: DevTools → Application → Local Storage → delete every `p3d-*`
key, then reload. Confirm the console shows no errors on load.

1. **The HUD has the two fields.** Before pressing start, `TIME` reads `0:00`
   and `BEST` reads `—` (`index.html:104`–`105`, `game.js:276`).
2. **Nothing is recorded before the start.** In the console,
   `localStorage.getItem("p3d-ghost")` returns `null`, and
   `window.__p3d.ghost` is an object with the four keys `record`, `replay`,
   `reset`, `saveBest` (`ghost.js:105`, `main.js:586`).
3. **A run records.** Press start (`#start-btn`), take all six stones, then
   destroy the sentinel so the victory panel appears. `TIME` in the HUD must
   freeze at the same value the victory line shows as `Time m:ss`
   (`game.js:529`), and `BEST` must now read that value too — a first run is
   always a new best, because `game.best` starts at `0` and the rule is
   `!game.best || ms < game.best` (`game.js:523`).
4. **The blob has the documented shape.** In the console:
   ```js
   const b = JSON.parse(localStorage.getItem("p3d-ghost"));
   console.log(b.version, b.time, b.frames.length, b.frames[0], b.frames.at(-1));
   ```
   Expect `version === 1`, `time` a number of milliseconds close to the
   victory time, `frames.length` at least 2 and roughly one frame per 0.1 s of
   the run (a 60 s run gives about 550), each frame an object with exactly the
   keys `t`, `x`, `y`, `z`, all numbers with at most two decimals, and `t`
   increasing from about 0 to about the run length.
5. **The best time lives in the save too.** `JSON.parse(localStorage.getItem("p3d-save")).best`
   equals the same number, and the save's `version` is `2` (`save.js:16`).
6. **The ghost replays on the next load.** Reload the page. `BEST` reads the
   stored time as `m:ss`; `TIME` is `0:00`; there is no figure on screen yet.
   Press start. Within the first seconds a pale cyan capsule
   (`0x9fe8ff`, opacity 0.28) should be visible in the world, moving along the
   route the previous run took, roughly a metre above the ground the hero walks
   on (§4). It must not block you, hurt you, push you or appear on the minimap.
7. **It follows the recorded path, not yours.** Walk the opposite way from the
   ghost: it must keep to the old route. Stand still: the ghost must keep
   moving (its position comes only from the blob, `ghost.js:85`).
8. **It disappears at the end of its run.** Leave the run unfinished until the
   stored `time` has elapsed. The ghost must vanish — `now >
   frames[frames.length - 1].t` (`ghost.js:76`) — and not come back. The timer
   keeps running.
9. **It hides when the run ends.** Start another run, and this time finish it
   (six stones, sentinel down). At the instant the victory panel appears the
   ghost must be gone even if its own run was not over (`ghost.js:70`–`72`).
10. **A slower run changes nothing.** Note `BEST`, then play a run that takes
    longer. `BEST` must not change, `#victory-stats` must read
    `Time <slower> · best <old>` (`game.js:529`), and the blob's `time` and
    `frames.length` must be identical to step 4 — a slower run does not write
    a ghost (`game.js:523`–`527`).
11. **A corrupt blob is simply no ghost.** In the console:
    `localStorage.setItem("p3d-ghost", "{not json")`, reload, start a run. The
    console must stay clean and no ghost may appear (`ghost.js:17`–`21`).
12. **A blob from another version is ignored.**
    `localStorage.setItem("p3d-ghost", JSON.stringify({version: 0, time: 1000, frames: [{t:0,x:0,y:1,z:12},{t:1,x:0,y:1,z:11}]}))`,
    reload, start: no ghost (`ghost.js:23`).
13. **A one-frame blob is ignored.** Same as step 12 with
    `{version: 1, time: 1000, frames: [{t:0,x:0,y:1,z:12}]}`: no ghost
    (`ghost.js:24`).
14. **A good hand-written blob does replay.** Write
    `{version: 1, time: 1000, frames: [{t:0,x:0,y:1.1,z:12},{t:5,x:0,y:1.1,z:0}]}`,
    reload, press start: the figure must travel from the plaza towards the
    middle of the map over about five seconds, then hide. This is the quickest
    way to see the interpolation (§4) without playing a full run.
15. **Reset wipes the ghost.** Open the settings panel and press "reset
    progress" (`src/ui/settings.js:95`–`103`). The page reloads; both
    `p3d-save` and `p3d-ghost` are gone from Local Storage, `BEST` is `—`, and
    no ghost appears on the next start (`save.js:140`).
16. **Photo mode freezes the ghost.** With a ghost visible, press `P` to enter
    photo mode. The figure must stop in place; on leaving photo mode it must
    jump to where its clock has got to, not resume from where it stopped
    (`loop.js:204` returns before the ghost calls at `:233`–`234`).

**What this test cannot check by hand.** The exact sample interval: it is
`performance.now()`-based (`ghost.js:54`–`56`), so the frame count in step 4 is
the only evidence, and it should land near 10 per second of run, never above it.

---

## 8. Tuning tables

**8.1 The recording.**

| tunable | file:line | value | unit | note |
| --- | --- | --- | --- | --- |
| sample interval | `src/game/ghost.js:56` | 0.1 | s | `ghostNext = ghostClock + 0.1`, from the sample taken, not from a grid |
| header's claim | `src/game/ghost.js:2` | "10 Hz" | — | a comment; the realised rate is ≈ 9.1–9.7 Hz (§2) |
| sampling trigger | `src/game/ghost.js:55` | `ghostClock >= ghostNext` | — | first rendered frame at or after the threshold |
| where it is called | `src/game/loop.js:233` | once per rendered frame | — | after the fixed-step loop (`:211`–`221`) |
| the `dt` argument | `src/game/ghost.js:51` | unused | — | the function is entirely on wall clock |
| clock source | `src/game/ghost.js:54` | `(performance.now() - game.startAt) / 1000` | s | the same expression as the timer (`game.js:269`) |
| recording gate | `src/game/ghost.js:53` | `game.started && !game.finished` | — | |
| maximum frames | — | **none** | — | no length check on write anywhere in the module; the only length check is the minimum of 2 on read (`:24`) |
| trimming / decimation | — | none | — | the array is only appended to (`:58`) or replaced (`:90`) |
| frame `t` precision | `src/game/ghost.js:59` | 2 decimals | s | `toFixed(2)` then unary `+` |
| frame `x`/`y`/`z` precision | `src/game/ghost.js:60`–`62` | 2 decimals | world units | |
| frame shape | `src/game/ghost.js:58`–`63` | `{t, x, y, z}` | — | an object, not an array |

**8.2 The best-time rules.**

| rule | file:line | value | note |
| --- | --- | --- | --- |
| run starts | `src/ui/controls.js:89`–`90` | `started = true`, `startAt = performance.now()` | only if `!game.started` (`:88`) |
| timer value | `src/game/game.js:268`–`270` | `(finished ? finishAt : now) - startAt` | derived, not accumulated |
| timer format | `src/game/game.js:258`–`263` | `m:ss`, seconds floored | `Math.floor(ms / 1000)` |
| HUD repaint key | `src/game/game.js:271` | stones \| whole seconds \| health | so the clock ticks once a second |
| run ends | `src/game/game.js:516`–`517` | `finished = true`, `finishAt = performance.now()` | `win()`; guarded at `:515` |
| new-best test | `src/game/game.js:523` | `!game.best \|\| ms < game.best` | strict; a tie is not a new best |
| `0` means no best | `src/game/save.js:29`, `:71` | `best: 0` | `parseSave` keeps only finite positives |
| best written to the save | `src/game/game.js:525` | `save.patch({ best: ms })` | key `p3d-save`, `SAVE_VERSION` 2 (`save.js:15`–`16`) |
| best written with progress | `src/game/game.js:368` | `best: game.best` | in `saveProgress()` |
| best read at boot | `src/game/game.js:59` | `save ? save.data.best : 0` | |
| the ghost is written on the same test | `src/game/game.js:527` | `ghost.saveBest(ms)` | the only call |
| ghost blob's own time | `src/game/ghost.js:96` | `time: ms` | written, never read |
| HUD best | `src/game/game.js:276` | `fmtTime(game.best)` or `—` | element `#stat-best` (`index.html:105`) |
| victory line | `src/game/game.js:529` | `Time m:ss · best m:ss` | element `#victory-stats` (`index.html:145`) |
| second run | `src/main.js:497` | `location.reload()` | `game.finished` is never cleared |
| intro counted by the timer | `src/game/loop.js:12`, `src/ui/controls.js:91` | 3.6 | s; `INTRO_LEN` |

**8.3 The ghost's appearance and storage.**

| tunable | file:line | value | unit | note |
| --- | --- | --- | --- | --- |
| geometry | `src/game/ghost.js:37` | `CapsuleGeometry(0.34, 1.05, 6, 12)` | world units | radius 0.34, cylinder 1.05, 6 cap, 12 radial |
| total height | computed from `:37` | 1.73 | world units | 1.05 + 2 × 0.34; half height 0.865 |
| material | `src/game/ghost.js:38` | `MeshBasicMaterial` | — | unlit; ignores every light in the scene |
| colour | `src/game/ghost.js:39` | `0x9fe8ff` | hex | pale cyan |
| transparent | `src/game/ghost.js:40` | `true` | — | |
| opacity | `src/game/ghost.js:41` | 0.28 | 0–1 | |
| `depthWrite` | `src/game/ghost.js:42` | `false` | — | never occludes; `depthTest` left at default |
| mesh offset | `src/game/ghost.js:45` | `y = 0.9` | world units | inside the group, added to the recorded `y` |
| initial visibility | `src/game/ghost.js:47` | `false` | — | |
| shadow / light / name | — | none | — | no `castShadow`, no light, no `name`, no `renderOrder` |
| collider / rigid body | — | none | — | the module never imports Rapier and never touches the world |
| rotation | — | never set | — | the group is only ever translated (`:85`) |
| `localStorage` key | `src/game/ghost.js:11` | `"p3d-ghost"` | — | not exported, not in `config.js` |
| blob version | `src/game/ghost.js:12` | `1` | — | `!==` comparison on read (`:23`) |
| minimum frames to replay | `src/game/ghost.js:24`, `:68` | 2 | frames | |
| blob fields | `src/game/ghost.js:96` | `version`, `time`, `frames` | — | `time` is never read |
| end-of-run test | `src/game/ghost.js:76` | `now > frames.at(-1).t` | — | strict `>` |
| interpolation | `src/game/ghost.js:84`–`85` | linear, `k` clamped 0–1 | — | denominator floored at 0.001 s |
| segment search | `src/game/ghost.js:81` | linear scan from index 0 | — | O(n) per frame |
| replayed for | `src/game/ghost.js:75` | `(performance.now() - game.startAt) / 1000` | s | the same clock as the timer |
| cleared by | `src/game/save.js:20`, `:140` | `save.clear()` | — | on the "reset progress" button (`settings.js:100`–`101`) |

**8.4 The tests.**

`npm test` is `node --test test/` (`package.json:10`). The ghost's own suite is
`test/ghost.test.js`, 154 lines, eight cases, each with a hand-rolled
`localStorage` map (`:7`–`15`) and a scene whose only `Group` is the ghost's
(`:25`).

| test | line | what it asserts |
| --- | --- | --- |
| the ghost adds a hidden figure to the scene | `test/ghost.test.js:29` | a `Group` exists in the scene and `visible === false` |
| nothing is recorded before the run starts | `:35` | with `started` false, one `record()` then `saveBest(1000)` stores `frames: []` |
| a run is recorded at about 10 Hz and saved with the best time | `:42` | 40 calls to `record()` with `startAt` walked back 100 ms each: `time` is 12345, more than 3 frames, and the first frame has `t`, `x`, `z` |
| the saved run replays: the figure shows while the ghost is in range | `:67` | 6 recorded frames saved, `startAt` reset to now, `replay()` → `visible === true` |
| the figure hides once the ghost run is over | `:79` | `startAt` 60 s back → `visible === false` |
| reset clears the recording so the next run starts empty | `:91` | one frame, `reset()`, `saveBest(1)` → `frames: []` |
| a ghost blob without the current version is ignored | `:102` | an unversioned blob does not replay; the same frames with `version: 1` do |
| a corrupt ghost blob is no ghost, and never throws | `:140` | `"{not json"` — construction does not throw, `visible === false` |

Around it:

| test | line | what it pins |
| --- | --- | --- |
| `win() stops the clock, records the best time and shows the victory panel` | `test/game.test.js:425` | `game.best` 3800, the save's `best` 3800, `calls.ghostBest` 3800 (`:449`) — the only assertion that the ghost is written on a win — and `#victory-stats` = `Time 0:03 · best 0:03` (`:454`) |
| `a slower run leaves the best time alone` | `test/game.test.js:467` | a 5000 ms best survives an 8 s run; `calls.ghostBest` stays `null` (`:484`) |
| `clear wipes the save and the keys older builds left behind` | `test/save.test.js:158` | `p3d-ghost` is gone after `save.clear()` (`:175`), while `p3d-settings` survives (`:176`) |
| `a frame calls every updater once and renders once` | `test/loop.test.js:209` | the six updaters it counts (`:117`–`122`) do not include the ghost; the ghost is only stubbed as `{record, replay}` no-ops (`:133`), so the loop is proven to run with a ghost present, and nothing about the ghost's calls is asserted. The photo-mode test (`:230`) checks `world.steps === 0`, not the ghost's visibility |
| the replay-wiring harness | `test/replay-wiring.test.js:103`, `:371` | `ghost` is stubbed as `{record, replay}` no-ops — the loop builds without a real ghost |

`scripts/smoke.browser.test.js` expects `window.__p3d.ghost` to exist
(`:147`, `:168`) and lists `ghost` among the hooks (`:187`). That is the
browser smoke, which was not run for this chapter.

**What the tests do not assert.** No test reads the 0.1 s interval, the 0.9
mesh offset, the capsule's dimensions, the colour, the opacity or `depthWrite`.
No test asserts that the ghost has no collider, that it is never rotated, or
that it is hidden in photo mode. No test covers a frame with non-numeric
coordinates, a blob with `version: 1` but `frames` not an array, the write
failure path at `ghost.js:99`, or the size of the blob. No test checks that
`time` is unused. A grep of `test/` for `0.9`, `CapsuleGeometry`, `0x9fe8ff`,
`0.28` and `depthWrite` returns nothing in `test/ghost.test.js`.

---

## 9. What is not stated

- **Why the ghost exists at all**, beyond the header's "the best one is replayed
  as a translucent figure next time" (`ghost.js:2`–`3`) and the comment at
  `game.js:526`. There is no design note in the tree and no playtest value.
- **Why the interval is 0.1 s.** The header calls it 10 Hz; nothing records why
  10 and not 5 or 20, and no test pins it.
- **Why there is no cap on frames.** `replay.js` has `MAX_FRAMES = 72000`
  (`replay.js:24`); the ghost has nothing, and no comment explains the
  difference.
- **Why `time` is stored in the blob** and never read.
- **Why the mesh sits at `y = 0.9`** (`ghost.js:45`), which draws the figure
  about a unit above the hero's feet (§4), and whether the coincidence with
  `EYE = 0.9` (`src/core/physics.js:88`) means anything.
- **Why the capsule is 0.34 × 1.05** against the player's Rapier capsule
  `(0.6, 0.35)` (`src/core/physics.js:79`), and why the material is unlit
  rather than a standard material.
- **Why the colour is `0x9fe8ff` and the opacity 0.28.** No palette entry for
  either; `src/style.css` does not carry the value.
- **Whether the ghost is meant to be beatable in the same session.** A new best
  is stored at `win()`, but `game.finished` is never cleared, so the freshly
  stored run cannot be raced until a reload.
- **Whether the fly-in's 3.6 s is meant to count** in the time-trial and in the
  recorded ghost (`loop.js:12`, `controls.js:91`).
- **Whether photo-mode time is meant to count** against the ghost — it does,
  because the clock is `performance.now()` while the ghost's updates stop
  (`loop.js:204`).
- **Whether the linear scan at `ghost.js:81` is known to be O(n) per frame**
  and whether it was ever measured. Nothing in the suite or the perf notes
  mentions the ghost; a grep of `docs/perf.md` for `ghost` returns nothing.
- **Whether a tie should count as a new best.** The rule is strict (`<`); no
  comment says so on purpose.
- **Whether the ghost was ever meant to be visible to the player as anything
  other than a capsule** — no name, no label, no legend and no HUD element
  refers to it, and `index.html` does not contain the word.
- **Whether the `p3d-ghost` entry in `LEGACY_KEYS`** (`save.js:20`) is meant as
  a live clear or as a leftover: the comment calls it a key "older builds
  wrote", but the current build still writes it.
- **What a corrupt-but-parseable blob does.** A `frames` array of objects
  missing `x`, `y`, `z` or `t` passes `readGhost` (`ghost.js:22`–`24`) and is
  not validated anywhere; the behaviour is not stated and not tested.
- **What the ghost-as-guide should actually be.** §6 is a proposal; no code,
  no issue and no plan-queue entry in the tree describes it beyond the one line
  "the ghost-as-guide idea" (`docs/plan-queue.md:68`–`69`).

---

## 10. The chapter in one table

| question | answer | where |
| --- | --- | --- |
| what is the ghost? | a translucent capsule replaying your best run's positions | `ghost.js:34`–`49` |
| where does it live? | `src/game/ghost.js`, 106 lines, one factory | `ghost.js:8` |
| how often does it record? | every ≥ 0.1 s of wall clock, checked once per rendered frame | `ghost.js:55`–`56` |
| what is a frame? | `{t, x, y, z}`, each rounded to 2 decimals | `ghost.js:58`–`63` |
| how big is a blob? | 38 chars per frame, ≈ 20 kB per minute of run | computed |
| where is it saved? | `localStorage`, key `p3d-ghost`, version 1 | `ghost.js:11`–`12` |
| when is it saved? | only when a run beats the stored best, inside `win()` | `game.js:523`–`527` |
| what does the best time live in? | the save file, `p3d-save`, `best` in ms | `save.js:15`, `game.js:525` |
| when is the ghost drawn? | after the start button, until its own last frame or the player's win | `ghost.js:68`–`86` |
| how does it move? | linear interpolation between the two frames around `now` | `ghost.js:80`–`85` |
| does it collide? | no — it never touches the physics world | `ghost.js` (whole file) |
| what clears it? | "reset progress", through `save.clear()` and a page reload | `save.js:140`, `settings.js:100`–`101` |
| what does the player see of it in the UI? | nothing — no HUD text, no pill, no sound | `game.js:291`–`293`, `index.html` |
| what is the ghost-as-guide? | a proposal, not built | §6 |

Line numbers above were read at commit `1c423f3` of `volumes/end-to-end` on
2 January 2027.
