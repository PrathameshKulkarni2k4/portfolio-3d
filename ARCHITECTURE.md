# Architecture

A Vite + three.js 3D portfolio game. 39 source modules under `src/`, 42 test
files under `test/`, one browser smoke test under `scripts/`.

```
src/
  main.js              660 lines — the only wiring file
  config.js            content, constants, the seeded RNG
  audio.js             WebAudio: synthesised sfx + the sampled beds
  core/engine.js       renderer, scene, camera, post-processing stack
  core/stage.js        the accent lights + the one-off shadow pass
  core/physics.js      the Rapier world: colliders, bodies, character controller
  core/quality.js      the Low / Medium / High tier table (the mobile tier)
  game/                state, hero, car, loop, replay, ghost, game, lamps,
                       wick, save
  world/               city, props, sky, terrain, camp, notes, weather,
                       plaza, effects, shafts, secret, guides, dust
  ui/                  controls, interaction, overlays, readMode,
                       minimap, settings
test/                  42 files, 484 node:test cases
scripts/
  smoke.browser.test.js  headless Chromium smoke test of the built bundle
```

The shape of the thing: `main.js` calls one factory per block — `createStage`,
`createPlaza`, `createCity`, `createEffects`, `createPhysics`, `createMinimap`,
`createSettings`, … — hands each module the pieces it needs as deps, and then
runs `createLoop(...)`'s tick. The modules know
nothing about each other — they know about the `state` object and the `deps`
object they were given.

---

## Boundary rules

Each rule below is real in the code today, and the reason is the reason it
exists — not style preference.

### 1. `src/main.js` is the only wiring file

`main.js` is the only file that imports `three`'s loaders, `EffectComposer`,
`Rapier`, and the sibling modules that make up the game. Every other module is
a factory called from there:

```js
const car  = createCar(state,  { loader: carLoader, assetBase: ASSET_BASE, getWeather, … });
const hero = createHero(state, { loader: carLoader, assetBase: ASSET_BASE, contactShadow, … });
const loop = createLoop(state, { updateHero: hero.update, driveCar: car.driveCar, … });
```

**Why:** one place decides how the game is assembled, so the assembly order
(load models → build city → init Rapier → start the loop) is readable top to
bottom in one file instead of being spread across module side effects.

### 2. Modules receive dependencies as a `deps` object, they do not import them

`createLoop(state, deps)`, `createCar(state, deps)`, `createHero(state, deps)`,
`createLamps(scene, deps)`, `createWeather(scene, deps)`, `createGame(scene, deps)`,
`createControls(deps)` — each destructures what it needs from `deps`.

**Why:** a test can hand in `{ sfx: { thunder: () => calls.thunder++ } }` and
run the module in plain Node with no browser, no WebGL, no audio device. That
is exactly what `test/weather.test.js` does.

### 3. No module under `src/` imports another, except `config.js` and `audio.js`

The real import graph: `config.js` and `audio.js` are the only cross-module
imports (`audio.js` imports `config.js`; several `world/` and `game/` modules
import `config.js`). Nothing else imports a sibling.

**Why:** the graph stays acyclic and flat. `config.js` is a leaf — its own
header says so: *"Nothing here touches the DOM or three.js, so it is safe to
import anywhere."*

### 4. Shared mutable values live in one `state` object, created by `createState()`

`src/game/state.js` is 61 lines. It creates the fields `main.js` fills in as
the engine and physics come up (`scene`, `camera`, `world`, `playerBody`, …,
all starting `null`), the scratch `THREE.Vector3`s and the clock, and the
per-frame values the modules write and read (`heroSpeed`, `driving`, `carSpeed`,
`fovTarget`, `nearStation`, `vy`, `shake`, `introT`, …).

**Why:** the loop writes `state.nearStation`, the prompt reads it; the driver
writes `state.driving`, the minimap reads it. Passing those through function
arguments would be a dozen extra parameters per module. `createState()` returns
a *fresh* object, so two tests cannot bleed into each other — and
`test/state.test.js` asserts exactly that.

### 5. DOM lookups happen at module scope; tests stub `document` before importing

`src/ui/overlays.js` calls `document.getElementById("help")` at the top of the
file. It imports only `config.js` — no three.js, no physics (its header says
"Only the DOM").

**Why:** the UI files stay cheap to load. The consequence is a rule for tests:
install the stub `globalThis.document` **first**, then `await import(...)`
dynamically. Both `test/interaction.test.js` and `test/weather.test.js` follow
this order.

### 6. Physics bodies are created in `core/physics.js`, instantiated from `main.js`; game modules only drive them

`src/game/car.js` header: *"The rigid body itself is created with the rest of
the physics world; this module only drives it."* `createPhysics(deps)` in
`src/core/physics.js` builds the ground slab, the `terrainHeight()`
heightfield, the building and monument colliders, the player capsule and the
car body, and returns them; `main.js` awaits `RAPIER.init()`, calls it once and
assigns the handles onto `state`.

**Why:** the Rapier world is created after `await RAPIER.init()` — an async
step that happens once, in one place. `RAPIER` is handed in as a dep rather
than imported, so a module never needs the physics world at import time (rule
2), and `test/physics.test.js` can run the whole world build against a fake
that just records the colliders.

### 7. `terrainHeight()` in `src/world/terrain.js` is the single source of truth for ground height

Its header states it: *"the physics heightfield collider is built from the same
function."*

**Why:** the collider and the visual terrain must agree, or the player floats
and falls through the world. One function, two consumers.

### 8. Only `scripts/smoke.browser.test.js` runs the real bundle, and it is not in `npm test`

`npm test` is `node --test test/`. `npm run test:browser` is
`node --test scripts/smoke.browser.test.js`.

**Why:** the smoke test needs a build, a server and a headless Chromium — about
a minute. Keeping it out of `npm test` keeps the unit suite at ~2 seconds, so
it actually gets run on every edit. CI runs both (`test.yml`).

---

## Where does new code go?

| You are adding… | Put it in… | Because |
| --- | --- | --- |
| A new project / stat / skill chip on a station | `src/config.js`, the `STATIONS` array's `html` | Station copy is content, not code. No rebuild of logic needed. |
| A new constant, tuning value or seeded random | `src/config.js` (`mulberry32`, `worldRng`, `worldSeed`, `POWERS`, `WEATHERS`) | Leaf module, importable anywhere. |
| Something that should survive a reload (a pickup, a score, a placed thing) | a field in the save blob in `src/game/save.js`, written through the `save` store handed in as a dep | One versioned key, one safe parse, one write path; `main.js` hands the same store to `createGame` and `createLamps`. |
| A new animated thing in the world (a prop, a ruin, a sky effect) | a new `src/world/*.js` exporting `createX(scene, deps)`, instantiated from `main.js` | World modules take a scene and return handles; `main.js` decides where they go. |
| Something the player can do (a power, a pickup, a score, a timer) | `src/game/game.js` | That module already owns stones, powers, patrols, the sentinel and the timer. |
| A new per-frame update (camera, drift, an animation tick) | the `update*` function in `src/game/loop.js`, wired in through `deps` from `main.js` | The loop is the only frame tick; the tick is not duplicated elsewhere. |
| Player movement, hero animation, the cape | `src/game/hero.js` | Writes pose and clip from `state.heroSpeed` / `state.heroDirX|Z`. |
| Driving, the storm chaser, getting in and out | `src/game/car.js` | Owns the car body's behaviour (rule 6: `main.js` owns the body). |
| A DOM panel, an overlay, a button, a HUD element | `src/ui/overlays.js` or `index.html` + `src/style.css` | UI is DOM-only (rule 5); it reaches the game through hooks handed in by `main.js`. |
| A keyboard/mouse/touch/gamepad binding | `src/ui/controls.js` | All input sources live together; it hands `state` and `deps` callbacks on. |
| Station proximity / the interact key / the prompt | `src/ui/interaction.js` | Owns the panels, the prompt element and what `E` does. |
| A sound — synthesised or a sample | `src/audio.js`, and the `.wav` under `public/audio/` | One WebAudio context, one `sfx` object handed to everyone as a dep. |
| A new 3D model | `public/models/`, loaded through the shared `GLTFLoader` in `main.js` — **and add a row to `ATTRIBUTION.md`** | `public/` is the asset root; licences are tracked in one file. |
| Renderer, camera, bloom, the grade pass | `src/core/engine.js` | It is the only file that owns the post-processing stack. |
| A scene-wide light, or a pass over every mesh | `src/core/stage.js` | The stage sits between the engine and the world: `createStage` and `createShadowPass`. |
| A collider or a rigid body | `src/core/physics.js` | One place builds the Rapier world; game modules only drive the bodies (rule 6). |
| The minimap or the settings panel | `src/ui/minimap.js`, `src/ui/settings.js` | UI is DOM-only (rule 5); both take the game state as getters. |
| A new test | `test/<module>.test.js` | One test file per module; see the pattern below. |
| A guard for one of the rules above | `test/wiring.test.js` | It reads the source tree and asserts the boundary rules, so a regression fails `npm test`. |
| A guard on the content or the licence trail | `test/content.test.js` | Every file under `public/` needs a row in `ATTRIBUTION.md`; the 8 notes and 4 stations need real copy, not placeholders. |
| A guard on the DOM the game looks up | `test/console-errors.test.js` | Every `getElementById` id must exist in `index.html` — a null lookup is a console error at boot. |
| A browser-only check | `scripts/smoke.browser.test.js` | The only place a real browser is allowed. |

---

## The fake-deps test pattern

Every test in `test/` follows the same three moves:

1. **Stub the browser globals** the module needs (`document`, a 2D canvas
   context) on `globalThis` — *before* importing the module, because the module
   may read the DOM at load time.
2. **`await import(...)`** the module dynamically, after the stub is in place.
3. **Build the module with a fake `deps`** object: plain functions and counters
   that record what the module did, so the assertion can check the call, not
   just the state.

`test/weather.test.js` is a complete example of all three:

```js
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

// 1. stub the two things the weather module touches: a 2D canvas context and
//    the #stat-weather label. Nothing here touches WebGL.
const ctx = {
  fillStyle: null,
  createRadialGradient: () => ({ addColorStop: () => {} }),
  fillRect: () => {}, beginPath: () => {}, arc: () => {}, fill: () => {},
};

const elements = new Map();
function element(id) {
  if (!elements.has(id)) {
    const classes = new Set();
    elements.set(id, {
      id, textContent: "",
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
    });
  }
  return elements.get(id);
}

const idsAsked = [];
globalThis.document = {
  getElementById: (id) => { idsAsked.push(id); return element(id); },
  createElement: (tag) => ({ tag, width: 0, height: 0, getContext: () => ctx }),
};

// 2. import AFTER the stub, so the module sees it
const { createWeather } = await import("../src/world/weather.js");
const { createState } = await import("../src/game/state.js");

const { WEATHERS } = await import("../src/config.js");

// 3. fake deps: a fixed player, a sky state, a thunder counter
function makeWeather() {
  const scene = new THREE.Scene();
  const state = createState();
  const calls = { thunder: 0 };
  const player = { x: 4, y: 1.6, z: -3 };

  const fx = createWeather(scene, {
    getPlayer: () => ({ translation: () => player }),
    sfx: { thunder: () => void calls.thunder++ },
    state,
    skyState: { nightFactor: 0 },
  });
  return { scene, state, calls, player, fx };
}

// the assertion reads the module's own return value and the counter — nothing
// reaches into the module's internals
test("the weather starts clear", () => {
  const { fx } = makeWeather();
  assert.equal(fx.getWeather(), 0);
  assert.equal(WEATHERS[0], "Clear");
  assert.equal(fx.snow.visible, false);
  fx.setWeather(0);
  assert.equal(fx.rain.visible, false);
});
```

Two rules that keep this honest:

- **Fake only the edge, never the logic.** Stub `document`, `sfx`, the loader
  and the player position — the module's own logic runs for real.
- **Count, don't inspect.** `{ thunder: () => void calls.thunder++ }` is enough
  to assert "this happened once"; it does not care how.

`test/state.test.js` shows the same pattern without any DOM at all: it imports
`createState()` and asserts that two calls return independent objects.

---

## Review checklist

Run through this on every pull request.

**Boundaries**
- [ ] No new cross-module import under `src/` — a module that needs something
      from a sibling takes it as a `deps` entry instead.
- [ ] `config.js` still imports nothing but itself (no three.js, no DOM).
- [ ] The new module is a `createX(...)` factory, instantiated from `main.js`.
- [ ] New shared mutable values go on the `state` object, not in module-level
      `let`.
- [ ] Any new physics body is created in `main.js`; the module only drives it.
- [ ] Ground height still comes from `terrainHeight()` — no second copy.

**Tests**
- [ ] New behaviour has a case in `test/<module>.test.js`, in the fake-deps
      pattern (stub → dynamic import → fake `deps`).
- [ ] `npm test` passes and the count went **up**, not down. (Today: 421.)
- [ ] No test in `test/` needs a browser, WebGL or the network.
- [ ] `npm run build` succeeds.
- [ ] If the change touches loading, the loader text or hero clips:
      `npm run test:browser` passes locally.

**Assets**
- [ ] A new file under `public/` has a row in `ATTRIBUTION.md` with its
      licence.
- [ ] Nothing under `public/` is larger than it needs to be.

**Pipeline**
- [ ] `package.json` scripts are still `dev`, `build`, `preview`, `test`,
      `test:watch`, `test:browser` — CI calls them by name.
- [ ] No new secret is referenced in a workflow without being added to the
      repo's Actions secrets (`VERCEL_TOKEN`, `VERCEL_ORG_ID`,
      `VERCEL_PROJECT_ID` are the three in use).
- [ ] Docs updated: `README.md`, this file, or `docs/backlog.md` if the change
      closes or opens a backlog item.
