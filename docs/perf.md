# Performance

Milestone M3 of the project plan: **an enforced performance budget**.

Two halves, and only one of them needs a browser:

| Half | Where it is measured | Enforced by |
| --- | --- | --- |
| **Frame time** — what a frame costs on the GPU | a real browser on real hardware | the protocol in [§5](#5-measurement-protocol) — by hand, not by CI |
| **Download size** — what the bundle costs on the wire | `dist/`, no browser needed | `npm run check:budget`, wired into `.github/workflows/test.yml` |

The second half is the one that can fail a pull request, so it is the one that
is automated. The first half is written down as a protocol so the numbers can
be compared between runs.

---

## 1. The frame budget

**16.6 ms** per frame — one frame at 60 Hz.

That is the number every decision below is measured against. It is a wall-clock
budget for the whole frame: the `requestAnimationFrame` callback in
`src/game/loop.js` (`animate()`) does the simulation *and* issues the draw, so
everything in this document competes for the same 16.6 ms.

A frame is over budget if **any** of these is true:

- the 99th-percentile frame time is above 16.6 ms (not the average — see §5),
- a single frame takes more than 33 ms (a visible hitch at 30 Hz),
- the physics step runs more than 5 times in one frame — it is capped at 5 in
  `loop.js`, and hitting the cap means the simulation is already behind.

### What the 16.6 ms is spent on

Read off the code, not off a profiler. The right-hand column is the file the
cost comes from.

| Where the frame goes | What it is | Scales with |
| --- | --- | --- |
| **Rapier step** | `state.world.step()` at a fixed `1/60 s`, with the character-controller move for the hero (or the car) run before each step. Up to 5 sub-steps per frame, accumulated time capped at `0.1 s`. | sub-steps per frame; the number of rigid bodies and colliders in the world |
| **Skinned meshes** | the hero rig, and the four station guardians — `cloneSkinned()` of the RobotExpressive rig, each with its own `AnimationMixer` and its own cloned material. Each skinned mesh is re-skinned on the CPU-bound side of the vertex path every frame its mixer ticks. | rig count × bones × vertices; the guardian rig is the expensive one because it is cloned four times |
| **Point lights** | **up to 24** `PointLight`s exist: 4 station lights, 4 guardian lights, 6 stone lights, 2 lamp-post lights, the plaza fill, the city glow, the camp fire, the sentinel light, the lightning strike light and up to 3 player-planted lamps. Plus 2 `SpotLight`s (hero torch, car headlight), 2 `DirectionalLight`s (moon with the shadow, a green rim) and 1 `HemisphereLight`. | **every additional point light is added to the shader loop of every lit material** — this is the single biggest per-pixel cost in the scene, and the reason a new light is not free |
| **The composer passes** | `RenderPass` → `UnrealBloomPass` (half-resolution, 5 mip levels of blur) → the vignette/grain `ShaderPass` → the grade `ShaderPass` (6-tap anamorphic streak, 12 extra texture reads per pixel) → `BokehPass` when it is enabled. The bloom pyramid and the two `ShaderPass`es each cost a full-screen fill. | screen pixels × pixel ratio; the number of enabled passes |
| **The shadow map** | one shadow-casting light: the moon, a `DirectionalLight` with a 1024×1024 `PCFSoftShadowMap`, in a tight ±35 box that follows the hero. Every shadow-casting mesh is drawn once more into it, and the soft PCF kernel is evaluated per lit pixel. | shadow-casting mesh count × 1024², plus the PCF taps per pixel |
| everything else | terrain, city geometry, props, weather particles, the minimap (redrawn every second frame), the HUD | — |

The renderer is capped at `devicePixelRatio ≤ 1.5` in `src/core/engine.js`, so
a 4K display does not quadruple the fill cost. The composer is sized to the
window, not to the pixel ratio, so a resize re-sizes the whole chain.

**The rule that follows from the table:** a change that adds a point light, a
full-screen pass, a shadow caster or a skinned rig needs a frame-time
measurement before it merges. A change that adds geometry, a texture or a
sound does not — those are bounded by the download budget in §6.

---

## 2. Quality tiers

Quality is not a menu. The loop watches the frame rate over 2-second windows
and steps down when it lags; it never steps back up, so a device that dropped a
tier stays there for the session.

| Tier | Reached when | What changes | File |
| --- | --- | --- | --- |
| **0 — full** | start | everything on. Depth of field is *off while walking* and on only while a station panel is open (`bokehPass.enabled = !!activeGuide && qualityStep === 0`) | `src/game/loop.js` |
| **1 — no depth of field** | fps < 34 | `bokehPass.enabled = false` | `src/game/loop.js` |
| **2 — no shadows** | fps < 26 (from tier 1) | `renderer.shadowMap.enabled = false`, `bloom.strength = 0.4` | `src/game/loop.js` |
| **3 — no bloom** | fps < 20 (from tier 2) | `bloom.enabled = false` | `src/game/loop.js` |

Tiers 0–3 are the *runtime* ladder. There is a second, **startup** ladder that
never changes at runtime, decided once in `src/core/engine.js` from what the
device reports:

| Startup tier | Detected by | Effect |
| --- | --- | --- |
| **coarse pointer** | `matchMedia("(pointer: coarse)")` | no `BokehPass` is created at all; touch controls and tap-to-move come on |
| **software GL** | `WEBGL_debug_renderer_info` renderer string matches `swiftshader\|llvmpipe\|software` | no `BokehPass`, and `renderer.shadowMap.enabled = false` from the first frame |

The startup tier and the runtime tier compose: on software GL the shadow map is
already off, so tier 2 only lowers the bloom strength.

The two 2-second windows are why the fps thresholds are not 60/50/40 — a
2-second window at 34 fps still contains 68 frames, which is enough to tell a
slow device from a single bad frame.

---

## 3. The software-GL fallback

Software WebGL (SwiftShader in headless Chromium, llvmpipe in Mesa) has no
GPU rasteriser. The 1024² shadow map alone costs more than the whole 16.6 ms
budget there, so the game checks the renderer string at startup and turns
shadows and depth of field off before the first frame is drawn:

```js
const glCtx = renderer.getContext();
const dbgInfo = glCtx.getExtension("WEBGL_debug_renderer_info");
const glRenderer = dbgInfo ? String(glCtx.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL)) : "";
const isSoftwareGL = /swiftshader|llvmpipe|software/i.test(glRenderer);
if (isSoftwareGL) renderer.shadowMap.enabled = false;
```

`isSoftwareGL` and `isCoarse` are returned from `createEngine()` and are on the
engine object the rest of the game reads.

**This is also why the browser smoke test is not a performance test.**
`scripts/smoke.browser.test.js` runs in headless Chromium on software GL, so it
measures the fallback path at roughly 0.4 fps in this sandbox — it asserts the
game *boots*, nothing about frame time. Any frame-time number taken headless is
meaningless; see §5.

---

## 4. What is deliberately not optimised

Recorded so the next person does not re-open them:

- **No frustum culling work beyond three.js's own.** The plaza is a single
  scene; the camera is third-person and sees most of it most of the time.
- **No instancing pass over the city.** The city geometry is merged into a
  handful of materials rather than individual meshes, which is where the
  draw-call win came from.
- **No LOD on the guardian rig.** There are four of them, in fixed places.
- **No dynamic resolution.** The pixel ratio is capped at 1.5 and left alone;
  the quality ladder drops *passes*, which is a bigger win for less code.

---

## 5. Measurement protocol

Frame time is only comparable between runs if the method is the same. This is
the method.

### Taking the sample

1. **Real hardware, real GPU.** Not headless, not software GL. Record the
   `UNMASKED_RENDERER_WEBGL` string and the viewport size with the result — a
   frame-time number without them is not a number.
2. **Warm up first.** Load, click *Click to enter*, then let the intro fly-in
   finish (3.6 s) and skip the first ~200 frames. Shader compilation and the
   first bloom mip allocation happen there and would poison the tail.
3. **Fix the scene.** Stand at the same station, weather Clear (`G` cycles
   weather), no stone collected, no player lamps planted, car not being driven.
   Storm weather adds rain, lightning and the chaser and is a different scene.
4. **Sample 600 frames** (10 s at 60 Hz) by recording the `requestAnimationFrame`
   timestamp delta. The loop already measures fps over 2-second windows for the
   quality ladder; this is the same quantity at a finer grain.
5. **Record which quality tier the sample was taken in.** If the ladder stepped
   down during the sample, discard it and re-run — you measured two tiers.

### The histogram

Bin the frame times so the tail is visible rather than averaged away:

| bin | meaning |
| --- | --- |
| ≤ 16.6 ms | inside the budget |
| 16.6–20 ms | a dropped frame at 60 Hz |
| 20–33.3 ms | half a 30 Hz frame lost |
| 33.3–50 ms | a visible hitch |
| > 50 ms | a stall |

Report the bin counts, not just a mean. A mean of 14 ms with 4% of frames over
33 ms is worse than a flat 16 ms.

### The percentiles

From the sorted sample, report:

- **p50** — the median frame, the normal case,
- **p95** — where the slow frames start,
- **p99** — **the number the budget is judged on**,

computed as `sorted[Math.min(n - 1, Math.ceil(0.99 * n) - 1)]` (nearest-rank,
not interpolated). p99 is the budget metric because a game that averages 16 ms
but hitches once a second feels broken, and the mean cannot see that.

**Pass condition:** p99 ≤ 16.6 ms and no bin above 33.3 ms with more than 1% of
the sample.

### Where to hook it

`window.__p3d` is the test hook the browser smoke test uses; `state()`,
`skipIntro()` and `setWeather(n)` are enough to reach a repeatable scene from
the console before sampling.

---

## 6. The enforced budget: download size

A frame budget that only exists in a document is not a budget. The part that
can be checked without a browser is the **download size**, and it is checked in
CI.

### The numbers

| | |
| --- | --- |
| **Budget** | **1,000,000 bytes** of gzip output for all `.js` under `dist/assets` |
| Measured today (2027-01-02, Node 20, Vite 5.4.21) | **966,944 bytes = 966.94 kB** for `dist/assets/index-*.js` |
| Raw (uncompressed) | 2,809,780 bytes = 2,809.78 kB |
| Headroom | 33,056 bytes — about 3% |

The number before this change was 960,816 bytes (960.82 kB) for the same
single chunk: Volume 2's first district — Lamplighter's Lane, its geometry and
the Wick Rule — added 6,128 bytes of gzip (0.64%). That is the kind of change
the 33 kB of headroom exists to absorb; nine more districts of this size would
not fit, which is the reason the budget is stated at all.

The budget is a round 1,000,000 bytes rather than today's number exactly, so an
ordinary change passes and a new dependency does not. Measured with zlib's
default level 6, which is the level Vite prints in its build report, so the
number the script prints is the number `npm run build` shows.

### The script

`scripts/check-budget.mjs` — no dependencies, no browser:

```bash
npm run build && npm run check:budget
```

It gzips every `.js` asset under `dist/assets`, sums them, and fails if the sum
is over the budget. It also fails if `dist/` is missing or contains no `.js`
asset, so a broken build cannot pass by having nothing to measure.

```
Performance budget — JS download size (gzip)
  index-*.js  2809.78 kB raw → 966.94 kB gzip
  total gzip: 966.94 kB of 1000.00 kB budget (33.06 kB headroom)

OK  the bundle is inside the budget (see docs/perf.md)
```

`JS_GZIP_BUDGET_BYTES` at the top of the script is the budget; `test/budget.test.js`
asserts it equals the number in this document, so the doc and the check cannot
drift apart.

### Where it runs

`.github/workflows/test.yml`, in the `unit` job, after `npm run build` and
before the browser smoke test — so a pull request that doubles the bundle fails
in seconds instead of after the slow Chromium step.

### When it fails

The budget is on the total, not on one chunk, so code-splitting alone does not
help — but it does tell you what to split. The usual culprits, in order:

1. a new three.js example module (each `postprocessing/` pass is 10–30 kB
   gzipped),
2. a second physics or animation library,
3. a dependency pulled in for one function.

Raising the budget is a decision to write down: change
`JS_GZIP_BUDGET_BYTES`, change the table above, and say why in the PR.
