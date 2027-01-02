# Volume 5, Chapter 3 — The VFX priority list

This chapter is the visual effects of the game in two halves. Sections 1 to 4
are the inventory: every effect that exists today, read off the code — the four
modules that own them (`src/world/effects.js`, `dust.js`, `shafts.js`,
`weather.js`), the objects and exact values inside each, the frame-loop order
that drives them, the effects that live outside those files, and the gaps the
repo's own documents already record. Sections 5 to 8 are the list that follows
from it: what to add, ranked by value against cost, the rules a new effect must
obey, and the order to build them in.

The two halves answer different questions. "What exists" is a fact about the
code and every line of it carries a `file:line`. "What to add" is a judgement,
and the cost figures in it are estimates from reading the code, marked as
estimates wherever they appear — the repo states no measured cost for any
effect. Where neither the code nor a document settles a point, this chapter
writes **not stated**.

Sections 1–4 were written from the source and the documents listed below;
sections 5–8 read the same files plus `src/ui/a11y.js`, `src/ui/settings.js`,
`src/game/wick.js`, `src/game/car.js`, `scripts/check-budget.mjs`,
`docs/launch.md`, `docs/first-minute.md` and
`docs/volumes/v5-2-the-asset-pipeline.md` for the budget arithmetic. Volume 5
Chapter 1 is the palette and the material theory this chapter assumes; Chapter 2
is the asset pipeline and the budget it enforces.

---

Sources read for §1–§4: `src/world/effects.js` (111 lines), `dust.js` (88), `shafts.js` (52), `weather.js` (239), `src/main.js` (616), `src/game/loop.js`, `game.js`, `hero.js`, `lamps.js`, `car.js`, `wick.js`, `src/world/city.js`, `camp.js`, `sky.js`, `notes.js`, `secret.js`, `props.js`, `src/core/engine.js`, `stage.js`, `src/style.css`, `index.html`, `package.json`, `docs/perf.md`, `docs/backlog.md`, `docs/accessibility.md`. Anything the code does not settle is written **not stated**. Line numbers are from `volumes/end-to-end`. Material theory (what `emissiveIntensity`, additive blending, `depthWrite` and the shadow technique mean) is Volume 5 Chapter 1 §6–§12 and is not repeated here; only the values a VFX object sets are recorded. "Count" is what the code creates at startup, not a runtime measurement.

---

## 1. The four VFX modules — what each one builds

All four are plain factory functions: `createX(scene, deps)` builds its objects straight into the scene and returns references plus the update functions the loop calls. None has a class, a dispose path, or an `update()` method on the objects. In the tables `line` is a line in the module named in the subsection heading, and a material or geometry is written as the constructor the code calls.

### 1.1 `src/world/effects.js` — the rift, the embers, the birds

`createEffects(scene, deps = {})` (`9`). One dependency with one default: `const { doomGold = 0xffb347 } = deps` (`10`). `main.js:193` passes `{ doomGold: DOOM_GOLD }`, and `DOOM_GOLD` is `0xffb347` (`props.js:10`) — default and passed value are the same colour. Returns (`110`) `{ rift, embers, birds, driftEmbers, updateBirds, EMBER_COUNT }`; `main.js:194` destructures only `{ rift, embers, driftEmbers, updateBirds }`.

| object | geometry | material, exact values | count | line |
| --- | --- | --- | --- | --- |
| `rift` — the glowing ring over the plaza | `TorusGeometry(26, 0.45, 16, 96)` | `MeshStandardMaterial({ color: 0x000000, emissive: 0xffb347, emissiveIntensity: **2.4** })`; no `transparent`, no `depthWrite` override | **1** mesh, at `(0, 44, -30)`, `rotation.x = Math.PI * 0.12` (`21`–`22`) | built `13`–`20`, added `23` |
| `embers` | `BufferGeometry` + `BufferAttribute(Float32Array(320 * 3), 3)`; seeded `(rand-0.5)*130` x, `rand*42` y, `(rand-0.5)*130` z (`33`–`35`), speed `0.6 + rand*1.6` (`36`) | `PointsMaterial({ color: 0xffc38a, size: **0.3**, transparent: true, opacity: **0.5**, depthWrite: **false**, blending: **AdditiveBlending** })`; `sizeAttenuation` default (true) | **1** `Points`, **320** particles (`EMBER_COUNT`, `27`) | `40`–`50`, added `51` |
| `birds` | `PlaneGeometry(0.9, 0.22)` (`72`), one shared geometry for both wings of all 14 birds | one shared `MeshBasicMaterial({ color: 0x1b1b1b, side: **DoubleSide** })` (`71`) — unlit, not transparent | **14** `Group`s × **2** `Mesh`es = **28** meshes; per bird `radius: 26 + rand*34`, `height: 22 + rand*16`, `angle: rand*2π`, `speed: 0.12 + rand*0.1`, `flap: rand*2π` (`86`–`90`) | group `75`–`80`, added `92` |

`driftEmbers(dt)` (`53`–`65`) rises each ember by `emberSpeed[i] * dt` with a `sin(y * 0.4 + i) * 0.15` sideways term, resets it to `y = -1` above `y = 44` (`58`–`62`), then sets `emberGeo.attributes.position.needsUpdate = true` (`64`) — the whole attribute, every frame, visible or not. `updateBirds(dt, t)` (`96`–`108`) advances each bird's `angle`, writes `g.position` and `g.rotation.y`, and sets both wing `rotation.z` from `sin(t * 9 + flap) * 0.7`; it sets **no `needsUpdate`** — transform-only motion. The iteration counts are in §2.3.

### 1.2 `src/world/dust.js` — the contact shadow, the torch pool, the dust motes

`createDust(scene, deps = {})` (`9`); `const { getPlayer, addLightPool } = deps` (`10`), both passed at `main.js:275`. Returns (`87`) `{ blobTex, torchPool, contactShadow, dust, driftDust, DUST_COUNT }`; `main.js:279` destructures `{ contactShadow, torchPool, driftDust }`.

| object | geometry | material, exact values | count | line |
| --- | --- | --- | --- | --- |
| `blobTex` | 64 × 64 canvas `CanvasTexture`, radial gradient `rgba(0,0,0,0.6)` at 0, `rgba(0,0,0,0.28)` at 0.55, `rgba(0,0,0,0)` at 1 (`16`–`19`) | — | 1 texture | `12`–`23` |
| `torchPool` | from `addLightPool(0, 0, 0xffd9a0, **8**, **0**)` (`26`) → `PlaneGeometry(1, 1)` scaled to 8 × 8 | `MeshBasicMaterial({ map: glowTexture, color: 0xffd9a0, transparent: true, opacity: **0**, AdditiveBlending, depthWrite: false })` (`city.js:456`–`466`) | **1** mesh, `visible = false` until the torch is lit (`27`) | `26` |
| `contactShadow` | `PlaneGeometry(1.7, 1.7)` | `MeshBasicMaterial({ map: blobTex, transparent: true, opacity: **0.75**, depthWrite: false })` | **1** mesh, `rotation.x = -π/2`, `position.y = **0.06**`, `renderOrder = **1**` (`38`–`40`) | `29`–`41` |
| `dust` | `BufferGeometry` + `BufferAttribute(Float32Array(320 * 3), 3)`; seeded `(rand-0.5)*60` x/z, `rand*14` y (`47`–`49`) | `PointsMaterial({ color: 0xffe6c0, size: **0.09**, transparent: true, opacity: **0.32**, depthWrite: **false**, blending: **AdditiveBlending**, sizeAttenuation: **true** })` | **1** `Points`, **320** particles (`DUST_COUNT`, `43`) | `52`–`63`, added `64` |

`driftDust(dt, t)` (`66`–`85`) reads the player position once (`68`), rises each mote `0.12 * dt`, wraps `y` to 0 above 14, re-centres on the player by ±**60** whenever a particle is more than 30 units away (`75`–`79`), then sets `dustGeo.attributes.position.needsUpdate = true` (`84`). Neither mesh is animated here: `hero.js:196`–`201` moves the contact shadow onto the player's x/z, sets `opacity = max(0, 0.75 - lift * 0.5)` (`lift = max(0, playerY - 0.95)`), scales it by `1 + lift * 0.35` and hides it while driving; `hero.js:236`–`241` offsets the torch pool 2.2 units ahead of the hero, its opacity oscillating **0.27–0.33**.

### 1.3 `src/world/shafts.js` — the light shafts and the monument beam

`createShafts(scene, deps = {})` (`9`); `const { addGlow, addLightPool } = deps` (`10`), both called under `if (...)` guards (`48`–`49`). Returns (`51`) `{ shafts, beam }` — and `main.js:507` calls it as a bare statement, discarding the return, so nothing outside the module holds a reference to any shaft.

| object | geometry | material, exact values | count | line |
| --- | --- | --- | --- | --- |
| `shafts` | `ConeGeometry(sr, 46, 20, 1, true)` with `sr` **7 / 9 / 8**, the `[sx, sz, sr]` triples `[-14, -6, 7]`, `[12, 4, 9]`, `[0, 16, 8]` (`23`–`25`) | one shared `MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: **0.04**, blending: **AdditiveBlending**, depthWrite: **false**, side: **DoubleSide** })` (`12`–`19`) | **3** meshes at `y = 24` (`28`) | `27`, added `29` |
| `beam` | `CylinderGeometry(1.4, 4.2, 60, 24, 1, true)` | a **second, separate** `MeshBasicMaterial`, identical values: `color: 0xffd9a0`, `transparent: true`, `opacity: **0.04**`, `AdditiveBlending`, `depthWrite: false`, `DoubleSide` (`36`–`43`) | **1** mesh at `(0, 32, -2)` (`45`) | `34`–`46` |
| glow sprite | `addGlow(0, 9.5, -2, 0xffd9a0, **12**, **0.25**)` | `SpriteMaterial`, same map, `opacity: **0.25**`, scale 12 × 12 | **1** sprite | `48` |
| light pool | `addLightPool(0, -2, 0xffd9a0, **15**, **0.16**)` | `MeshBasicMaterial`, `opacity: **0.16**`, plane scaled 15 × 15 | **1** mesh | `49` |

There is **no update function at all**. The header says the shafts are "Added after the shadow pass, because these meshes are additive and must not pick up shadows" (`2`–`4`), and `main.js` does exactly that: `createShadowPass(...)` at `main.js:500`–`504`, `createShafts(...)` at `507`.

### 1.4 `src/world/weather.js` — lightning, the cloud sheet, rain, snow

`createWeather(scene, deps)` (`11`) — **no `= {}` default** on `deps`, unlike the other three. Dependencies: `const { getPlayer, sfx, state, skyState } = deps` (`12`), all four supplied at `main.js:200`–`205`. Returns (`228`–`238`) `{ setWeather, getWeather, rain, snow, rainGeo, driftRain, driftSnow, updateLightning, updateClouds }`.

| object | geometry | material, exact values | count | line |
| --- | --- | --- | --- | --- |
| `bolt` | `BufferGeometry` rebuilt per strike from **10** points (`segs = 9`, `46`) | `LineBasicMaterial({ color: 0xdfefff, transparent: true, opacity: **0**, blending: **AdditiveBlending**, depthWrite: false })` | **1** `Line`, `visible = false`, `frustumCulled = false` (`27`–`28`) | `26`, added `29` |
| `strikeLight` | — | `PointLight(0xcfe4ff, **0**, **70**, 2)` | **1** point light | `31`–`32` |
| `clouds` | `PlaneGeometry(700, 700)` | `MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: **0.28**, depthWrite: false, side: **DoubleSide** })`; `rotation.x = -π/2`, `position.y = **95**` (`120`–`121`) | **1** mesh | `110`–`122` |
| `cloudTex` | 512 × 512 canvas, **110** radial-gradient blobs of radius `30 + rand*110`, `rgba(255,255,255,0.16)` → `rgba(255,255,255,0)`, `RepeatWrapping`, `repeat.set(3, 3)` (`105`–`106`) | — | 1 texture | `88`–`108` |
| `rain` | `BufferGeometry` + `BufferAttribute(Float32Array(900 * 6), 3)` — **900** segments, each a **1.1**-unit vertical streak (`153`), seeded in a 90 × 40 × 90 box | `LineBasicMaterial({ color: 0xffd9b0, transparent: true, opacity: **0.22**, depthWrite: false })` — **not** additive | **1** `LineSegments`, **900** segments (`RAIN_COUNT`, `142`) | `157`–`166` |
| `snow` | `BufferGeometry` + `BufferAttribute(Float32Array(700 * 3), 3)`, seeded in a 70 × 30 × 70 box | `PointsMaterial({ color: 0xffffff, size: **0.16**, transparent: true, opacity: **0.75**, depthWrite: false })`; `sizeAttenuation` default (true), **no** additive blending | **1** `Points`, **700** particles (`SNOW_COUNT`, `180`), `visible = false` (`199`) | `189`–`200` |

`updateLightning(dt)` (`69`–`85`) decays `strikeT` and sets `boltMat.opacity = k`, `strikeLight.intensity = 260 * k` (`k = strikeT / 0.3`), hiding the bolt at the end; in storm weather only (`weather === 2`, `78`) it counts `strikeTimer` down and re-arms at `1.1 + rand*1.8` s (`81`) — **1.1–2.9 s per strike**. `lightningStrike()` (`37`–`67`) picks a point **8–26** units from the player, builds a 10-point bolt from `y = 60` to the ground, sets `boltMat.opacity = 1`, `strikeLight` at `(x, 5, z)` with `intensity = **260**`, `strikeT = **0.3**`, `state.flashLevel = **1**` (`65`) and calls `sfx.thunder()`. `updateClouds(dt)` (`124`–`138`) advances the texture offset by `dt * 0.004` / `dt * 0.0015`, eases `material.opacity` toward **0.9** storm / **0.62** rain / **0.55** fog / **0.6** snow / **0.28** clear, and writes `color.setRGB(0.55 - night*0.25, 0.6 - night*0.28, 0.7 - night*0.3)`. `driftRain(dt)` (`213`–`226`) falls each segment `30 * dt` and wraps it to `y = 40`; `driftSnow(dt, t)` (`202`–`211`) **early-returns unless `snow.visible`** (`203`), then falls `dt * 1.6` with a sideways `sin(t * 0.8 + i) * dt * 0.4` and wraps to `y = 30`. Both set `needsUpdate = true`. Iteration counts are in §2.3.

`setWeather(i)` (`173`–`178`) wraps the index over `WEATHERS` (`["Clear", "Rain", "Storm", "Fog", "Snow"]`, `config.js:132`), writes the name into `#stat-weather`, and toggles `rain.visible = weather === 1 || weather === 2` and `snow.visible = weather === 4`. It does **not** touch `bolt`, `strikeLight` or `clouds`.

---

## 2. Where the effects are wired in and what they cost per frame

### 2.1 The import lines and the create call sites

`src/main.js:50` imports `createEffects`, `51` `createShafts`, `54` `createDust` (all from `./world/`), `69` `createWeather` from `./world/weather.js`.

| line | call | arguments | what `main.js` keeps |
| --- | --- | --- | --- |
| `193` | `createEffects(scene, { doomGold: DOOM_GOLD })` | the monument gold, `0xffb347` | `194` destructures `{ rift, embers, driftEmbers, updateBirds }`; `rift` and `embers` are then **never read again** in `main.js` |
| `200` | `createWeather(scene, { getPlayer: () => playerBody, sfx, state, skyState })` | player getter, the audio sfx bag, the shared state object, the live sky state | `206`–`208` destructures `{ setWeather, rainGeo, driftSnow, driftRain, updateLightning, updateClouds }`, wraps `getWeather = () => weatherFx.getWeather()` |
| `275` | `createDust(scene, { getPlayer: () => playerBody, addLightPool })` | player getter and the city's pool helper | `279` destructures `{ contactShadow, torchPool, driftDust }`; `contactShadow` and `torchPool` go into `createHero` at `290`–`291` |
| `507` | `createShafts(scene, { addGlow, addLightPool })` | the city's two glow helpers | nothing — the return value is discarded |

Two orderings are deliberate in the code's comments: `createEffects` (`193`) runs **before** `createShadowPass` (`500`), so the rift and the birds are traversed by the shadow pass; `createShafts` (`507`) runs **after** it. The weather updaters do not go to the loop directly — they are handed to `createGame` (`360`–`381`: `rainGeo` `372`, `driftSnow` `373`, `driftRain` `374`, `updateLightning` `375`, `updateClouds` `376`), and `game.js` calls them from inside `updateGame()`.

### 2.2 The frame-loop call block and its order

The block is the `createLoop(state, { ... })` dependency bag at `main.js:534`–`584`. Its VFX entries: `driftEmbers` (`537`), `driftDebris` (`538`), `driftDust` (`539`), `updateGame` (`540`), `updateGuides` (`541`), `updateBirds` (`542`), `updateSecret` (`543`), `updateNotes` (`544`), `updateWick` (`545`), `updateChase` (`546`), `updateDayNight` (`550`), `updateHero` (`555`), `capeUniforms` (`556`), `bokehPass` (`565`), `bloom` (`566`).

The order actually run is `animate()` in `src/game/loop.js`. After the auto-quality check (`168`–`185`), the ambient lightning flash (`187`–`197`), the gamepad poll and the photo-mode early return (`201`–`205`) and the fixed physics substep loop (`209`–`221`), the visual updates run in this order: **(1)** `driftEmbers(dt)` `223`; **(2)** `driftDebris(dt, t)` `224`; **(3)** `driftDust(dt, t)` `225`; **(4)** `updateGame(dt)` `226` — inside which `driftSnow`, `updateLightning`, `updateClouds`, `driftRain` run, in that order, at `game.js:649`–`652`; **(5)** `updateGuides` `227`; **(6)** `updateBirds` `228`; **(7)** `updateSecret` `229`; **(8)** `updateNotes` `230`; **(9)** `updateWick` `231`; **(10)** `updateChase` `232`; **(11)** `ghost.record` / `ghost.replay` `233`–`234`; **(12)** `updateHero` `235` — which moves the contact shadow and the torch pool; **(13)** `capeUniforms` written `236`–`237`; **(14)** `cinematicCamera` `238`; **(15)** the intro fly-in, the bokeh toggle, the FOV ease and the screen shake `243`–`278`; **(16)** `updateDayNight(dt * 6, ...)` every 6th frame `280`–`283`; **(17)** `composer.render()` `303`.

The weather block sits inside step 4, so rain and lightning update **before** the birds and the hero, and the whole VFX pass precedes the single `composer.render()` at `loop.js:303` (and the photo-mode one at `203`).

### 2.3 The per-frame arithmetic the code supports

| updater | iterations per frame | floats re-uploaded | flag | per iteration |
| --- | --- | --- | --- | --- |
| `driftEmbers` (`effects.js:55`) | **320** | **960** | `position.needsUpdate = true` (`64`), every frame | 2 reads, 2 writes, 1 `Math.sin`, 1 compare; a wrap adds 2 `Math.random()` |
| `driftDust` (`dust.js:69`) | **320** | **960** | `needsUpdate = true` (`84`), every frame | 1 `Math.sin`, 4 compares, up to 3 writes; plus one `getPlayer().translation()` per call (`68`) |
| `driftDebris` (`city.js:984`) | **26** (`city.js:968`) | 78 | none — transforms only | 2 rotation writes, 1 `Math.sin` |
| `driftRain` (`weather.js:216`) | **900** | **5,400** | `needsUpdate = true` (`225`), every frame, in **every** weather | 2 subtractions, 1 compare |
| `driftSnow` (`weather.js:205`) | **700**, only in snow (`203` returns early) | **2,100** when it runs | `needsUpdate = true` (`210`) | 1 `Math.sin`, 2 writes, 1 compare |
| `updateBirds` (`effects.js:97`) | **14** birds | 0 | none | 2 `Math.sin`, 4 transform writes, 2 wing rotations |
| `updateLightning` (`weather.js:69`) | O(1); a strike rebuilds **10** points via `setFromPoints` (`58`) | 30 per strike | none | `k = strikeT / 0.3`, 2 material writes |
| `updateClouds` (`weather.js:124`) | O(1) | 0 | — | 2 offset writes, 1 opacity write, 1 `setRGB` |

Worst case per frame — snow weather, so `driftSnow` runs alongside the unconditional three — is **2,266 loop iterations** and **9,498 floats** (37,992 bytes) of `BufferAttribute` upload: 320 + 320 + 26 + 900 + 700 iterations, 960 + 960 + 78 + 5,400 + 2,100 floats. In clear weather it is **1,566 iterations and 7,398 floats**, because the 700 snow particles skip and the 900 rain segments still do not. That is the sharpest number here: **the rain loop runs 900 iterations per frame in Clear weather**, because `driftRain` has no visibility guard — only `rain.visible` (`176`) and the `drawRange` at `game.js:636` are gated. That `drawRange` is `rainGeo.setDrawRange(0, rainCount * 2)` with `rainCount` = **520** rain, **900** storm, **160** fog, **0** otherwise (`game.js:634`–`636`), so 1,040 / 1,800 / 320 / 0 of the 900 segments' vertices are drawn. Whether a `drawRange` of 0 still issues a WebGL draw call is **not stated**.

### 2.4 The object and draw-call counts the code implies

| module | `scene.add` calls | drawable objects | lights |
| --- | --- | --- | --- |
| `effects.js` | **16** (`23`, `51`, 14 × `92`) | 1 rift + 1 `Points` + **28** bird meshes = **30** | 0 |
| `dust.js` | **3** (pool via `city.js:470`, `dust.js:41`, `64`) | **3** | 0 |
| `shafts.js` | **6** (3 cones `29`, beam `46`, sprite `city.js:487`, pool `city.js:470`) | **6** | 0 |
| `weather.js` | **5** (`29`, `32`, `122`, `166`, `200`) | 4 (bolt, clouds, rain, snow) | **1** point light (`strikeLight`) |
| **total** | **30** | **43** | **1** |

So the four modules imply **43 draw calls per frame** with everything visible, of which **28 are the birds** — 65% of the four modules' draw calls are 28 two-triangle planes. `bolt.visible` is false outside a strike (`27`, `75`), `rain.visible` false outside rain and storm, `snow.visible` false outside snow, so the clear-weather steady state is **42** drawables and the storm figure the full 43. Frustum culling will drop some birds behind the camera; the exact number is **not stated** — it is a runtime measurement, and this sandbox renders at about 0.4 fps (`docs/perf.md:108`–`112`), so none was taken here. One further draw is implied: `createShadowPass` (`main.js:500`) sets `castShadow` on any non-transparent mesh whose bounding-sphere radius exceeds **1.6** (`stage.js:35`–`42`), and the rift's `MeshStandardMaterial` is not transparent with a radius of 26.45 — so the code sets `castShadow = true` on the **rift**, and the ring is drawn a second time into the 1024² shadow map. The additive materials are `transparent: true` and are skipped by the same test; the bird planes are non-transparent but their radius is about 0.46, under 1.6, so they receive shadows and do not cast them. Bird geometry and material are shared (`71`–`72`), as are the three shafts' (`12`), so 28 bird meshes are not 28 geometry uploads.

### 2.5 What `docs/perf.md` says about this

`docs/perf.md` never names the four modules and gives no particle count for any of them. It records the **16.6 ms** budget for the whole `requestAnimationFrame` callback in `src/game/loop.js` (`perf.md:20`–`25`); a cost table whose "everything else" row names "**weather particles**" alongside terrain, city geometry, props, the minimap and the HUD, with no figure and no scaling entry (`perf.md:46`) — the only VFX it mentions anywhere; and the composer chain, `RenderPass` → `UnrealBloomPass` (half-resolution, 5 mip levels) → vignette/grain `ShaderPass` → grade `ShaderPass` (6-tap anamorphic streak, 12 extra texture reads per pixel) → `BokehPass` when enabled (`perf.md:44`).

It also counts the lights: **up to 24 `PointLight`s**, enumerated at `perf.md:43`, including "the sentinel light, the lightning strike light and up to 3 player-planted lamps". Every additional point light "is added to the shader loop of every lit material" — "the single biggest per-pixel cost in the scene". `strikeLight` is one of those 24. The quality ladder drops the bokeh pass at `fps < 34`, the shadow map and half the bloom strength at `fps < 26`, and bloom itself at `fps < 20` (`perf.md:65`–`70`); nothing in it touches particle counts.

The rule that follows: a change that adds "a point light, a full-screen pass, a shadow caster or a skinned rig needs a frame-time measurement before it merges. A change that adds geometry, a texture or a sound does not" (`perf.md:52`–`55`). By that rule, adding geometry to these four modules needs no measurement; adding a `PointLight` does. The measurement protocol fixes the scene at "weather Clear, no stone collected, no player lamps planted, car not being driven" and notes "Storm weather adds rain, lightning and the chaser and is a different scene" (`perf.md:144`–`146`), so the published protocol measures neither the 900-segment rain loop's CPU cost nor the storm lightning. The enforced numbers are download-side only: **960,816 bytes** of gzipped JS against a 1,000,000-byte budget, 39,184 bytes of headroom (`perf.md:202`–`204`), with a new `postprocessing/` pass costing 10–30 kB gzipped (`perf.md:251`). None of the four modules adds a dependency — all four import only `three` (`effects.js:7`, `dust.js:7`, `shafts.js:7`, `weather.js:8`).

---

## 3. The effects that are NOT in those four files

Everything below was found in the code; nothing is listed that was not read. The numbers are as the code writes them.

| effect | file:line | what it is | what triggers it |
| --- | --- | --- | --- |
| `addLightPool` helper | defined `city.js:455`–`472` | flat `PlaneGeometry(1, 1)` at `y = 0.05`, `MeshBasicMaterial({ map: glowTexture, color, transparent, opacity, AdditiveBlending, depthWrite: false })`, scaled `size × size` | 6 station pads (`city.js:556`, **10** / **0.28**), 8 plaza lamp posts (`942`, **11** / **0.34**), the camp (`camp.js:107`, **12** / **0.32**), the shafts (`shafts.js:49`), the hero torch (`dust.js:26`), every planted lamp (`lamps.js:78`, **7** / **0.3**) |
| `addGlow` helper | defined `city.js:474`–`489` | a `Sprite`, same map and five fields, default `opacity = 0.8`, scale `size × size` | station pads (`555`, **7** / **0.5**), plaza posts (`941`, **4.2** / **0.75**), camp (`camp.js:108`, **5** / **0.5**), shafts (`shafts.js:48`); the guardian aura is a hand-built sprite of the same shape (`props.js:53`–`65`, **0.07**, scale **3.4**) |
| planted lamps | `lamps.js:45`–`94` (bulb `60`, light `74`, pool `78`) | per lamp: pole, `SphereGeometry(0.22, 10, 8)` bulb at `emissiveIntensity` **3** (**2.4** if timed), `PointLight(color, **24**, **20**, 2)`, pool **7** / **0.3**; the last **8 s** of a timed lamp's burn dim the bulb from **2.4** to **0.3** and the light to 0 (`97`–`112`) | `placeLamp()` (`150`) on the E key, up to **3** carried (`MAX_LAMPS`, `17`), restored from the save at `138`–`148`; `updateLamps(dt)`; `extinguishAll()` (`115`) |
| hero landing | `hero.js:209`–`227` | `burstAt(t.x, **0.12**, t.z, 0xffd9a0)` plus `landSquash = 0.26` driving `hero.scale.y = 1 - sin(landSquash * 12) * 0.12` | landing after being airborne **> 0.25 s** (`212`); the comment at `211` says "walking over the plaza used to trigger it" |
| the shared burst ring (`burstAt`) | built `game.js:337`–`351`, fired `353`–`360`, animated `626`–`632` | one `RingGeometry(**0.6**, **0.85**, 32)`, `MeshBasicMaterial({ color: 0xffd166, transparent, opacity: 0, AdditiveBlending, depthWrite: false, DoubleSide })` laid flat; scales 1 → **3.4**, fades **0.55** → 0 over **0.7 s** | four callers: stone pickup (`game.js:420`, `0xffd166`), landing (`hero.js:213`, `0xffd9a0`), note pickup (`notes.js:137`, `0x7dd3fc`), secret relic (`secret.js:59`, `0x9fe8ff`). **One** mesh, reused — a second burst restarts it |
| hero jump | `game.js:439`–`443` | `state.vy = **12.5**` and `sfx.jump()` — **no visual effect at all** | the jump key, on the ground (`440`) |
| hero dash | `game.js:445`–`452`; visuals `loop.js:333`–`334`, `418`, `433` | `game.dashUntil = now + **0.3**`; visuals are **3×** walk speed (`334`), a faster camera bob (`17` vs `11`, `418`) and `state.fovTarget = **78**` against a walking 70 (`433`, eased `267`–`270`). No particle, no mesh | Shift-left (`controls.js:81`), the touch button (`246`–`250`), the gamepad (`282`); **1.2 s** cooldown, 2 stones (`446`–`449`) |
| the repulsor blast | `game.js:454`–`488` | **no visual of its own**: `sfx.blast()`, **0.55 s** cooldown, a 45-unit / `dot > 0.82` cone check on the sentinel and a 26-unit / `dot > 0.8` check on the patrol bots. The only pixel it changes is the sentinel eye, at `emissiveIntensity` **9** for **120 ms** then back to 5 (`470`–`473`) | the blast key (`btn-blast`, `298`), with 3 stones and not finished (`455`) |
| the sentinel — body, eye, ring, light, bolts | `game.js:175`–`212`, `564`–`604`, bolts `219`–`252`, `606`–`624` | a `Group` at `(0, 5, -56)` holding a body, `sentinelEye` (`188`), `sentinelRing` (`198`) and `PointLight(0xff5a3c, **0**, **30**, 2)` (`208`), hidden until armed. It bobs at `5 + sin(t * 1.4) * 0.4`, spins at `0.5 rad/s`, ring `0.8 rad/s`; the eye is **5**, or **9** at `sentinelHp <= 50` (`577`–`578`); chase speed `3.2 → 5 → **13**` while charging. A pool of bolt meshes (`sentinelShots`, `220`–`232`) fires every **2.6 s**, or **1.7 s** and **two at once** enraged (`600`–`602`) | armed on the fourth stone or the gate (`401`–`404`, `426`–`431`), light intensity **40**; `updateGame` runs the rest; bolts fire within 45 units |
| the storm chaser | `car.js:140`–`210`, mesh `143` | a second `buildCarMesh()` (`35`–`133`): underglow **3**, two headlight quads **4**, two tail-light quads **3**, four wheels, a `SpotLight(0xfff6c8, **40**, **26**, 0.5, 0.6, 1.4)`; **13 u/s**, wheels at `13 * dt * 1.6` | `updateChase(dt)` (`loop.js:232`), only when `getWeather() === **2**` (Storm) and the player is **> 34** units from the centre (`167`); gives up inside 28 (`180`), hits for 16 inside 3 (`203`) |
| the car's lighting and boost | `car.js:66`–`130`, `314`, `343`, `348` | underglow, headlights, tail lights and headlight `SpotLight`; the **boost** is arithmetic only — `boost = **1.5**` with Shift-left and **5** stones (`314`), raising `maxSpeed` and adding **+6** to `state.fovTarget` (`343`); tail lights step **3** → **8** while braking (`348`) | driving; boost on Shift-left with 5 stones |
| the green ambient lightning flash | `loop.js:187`–`197` | **not** the weather module's lightning: `flashTimer` expires, sets `state.flashLevel = getWeather() === 0 ? **0.5** : **1**`, re-arms at **0.7 + rand*2 s** in a storm and **4 + rand*8 s** otherwise (`190`); while `flashLevel > 0` it decays at **3.5/s** and writes `hemi.intensity = skyState.hemiBase + flashLevel * **2.6**`, `moon.intensity = skyState.moonBase + flashLevel * **2.2**` | a random timer in **every** weather, not just storms |
| weather → fog, wet tiles, wind, rain level | `game.js:639`–`648` | `scene.fog.density = skyState.fogBase * (**2.8** fog, **1.3** rain/storm, else 1)`; the plaza's `roughness` eases to **0.16** in rain/storm and **0.45** otherwise (`642`–`646`); `setWindLevel` **0.14** / **0.09** / **0.045** and `setRainLevel` **1** / **0.55** / **0** for storm / rain / else | `updateGame`, every frame, from `getWeather()` |
| the sky: dome, moon, stars, environment map, day–night blend | `sky.js:20`–`64`, `67`–`85`, `114`–`140`, `88`–`111`, `186`–`229` | `SphereGeometry(**300**, 32, 24)` with a `ShaderMaterial`, `BackSide`, `depthWrite: false`, `renderOrder = **-1**`; its fragment shader mixes three uniforms and adds aurora bands from `sin(d.x * 6.0 + d.z * 4.5 + d.y * 3.0)` at **0.55** and a horizon haze `pow(1.0 - abs(h), 7.0) * **0.9**`. Moon disc `SphereGeometry(**9**, 24, 18)` at `0xdfe9ff` with a `SphereGeometry(**22**, 24, 18)` halo at `opacity: **0.07**`; **700** star `Points` on a radius-**280** cap at `size: **1.4**`, `opacity: **0.75**`; a `PMREMGenerator` environment at `scene.environmentIntensity = **0.55**`. `updateDayNight` blends seven colours and three scalars between the day / dusk / night palettes (`170`–`174`) over a **300 s** day (`168`) and caches `fogBase` / `hemiBase` / `moonBase` for the flash (`225`–`228`) | built once; the uniforms are rewritten every 6th frame (`loop.js:280`–`283`); the moon *light* moves with the day cycle (`199`), the disc does not |
| the note pickup flash | `notes.js:137` | `burstAt(n.pos.x, **0.4**, n.pos.z, **0x7dd3fc**)` — the shared ring in the note's cyan — plus `sfx.pickup()` and the note panel (`113`–`119`, hidden after **8 s**) | walking within **2.2** units of a note (`133`) |
| CSS: the loader mask "breathes" | `style.css:335`–`340`, keyframes `371`–`379` | `animation: mask-breathe **2.8 s** ease-in-out infinite` — `translateY(0) scale(1)` → `translateY(-4px) scale(1.01)` → back, on the loader's inline SVG (`index.html:223`); plus a static `filter: drop-shadow(0 0 28px rgba(34, 197, 94, 0.35))` (`338`) | the loading screen, from page load until the loader is removed |
| CSS: the loader's eyes pulse | `style.css:342`–`344`, keyframes `381`–`389` | `animation: eye-glow **1.8 s** ease-in-out infinite` — `opacity: **0.7**` ↔ `**1**` on the two eye paths (`index.html:250`–`251`) | the loading screen |
| CSS: the loader bar, the loader fade-out, the reduced-motion overrides | `style.css:355`–`369`, `317`, `320`–`323`, `396`–`408` | a 4 px bar, fill `linear-gradient(90deg, #c2410c, #fbbf24)`, `transition: width **0.35 s** ease`; `.loader { transition: opacity **0.6 s** ease }`, `.loader.done { opacity: 0 }` (class added `main.js:597`, element removed 700 ms later, `main.js:598`); `@media (prefers-reduced-motion: reduce)` sets `animation: none` on `.loader-mask` / `.loader-eye` and `transition: none` on `.loader-bar span` / `.start` | each loading step; the end of loading; the OS preference — the comment at `style.css:391`–`395` says the 3D-side motion is handled in JS instead |
| CSS: the start screen fade and scale-out | `style.css:196`, `200`–`207` | `transition: opacity **1.1 s** ease, transform **1.1 s** ease`; `.start.hidden` goes to `opacity: 0` and `transform: scale(**1.06**)` | clicking Play — it fades over the camera fly-in, per the comment at `style.css:199` |

There is no CSS screen-flash rule in the repo: the only `@keyframes` in `src/style.css` are `mask-breathe` (`371`) and `eye-glow` (`381`), and the only two `animation:` declarations are `339` and `343`. The screen-level flashes the game has are **light** flashes — the hemisphere and moon intensity at `loop.js:193`–`197`, and `state.flashLevel` set by the weather strike at `weather.js:65` — not DOM ones.

---

## 4. What is missing, stated plainly

### 4.1 The gaps the repo already records

`docs/backlog.md:13`–`18`, the entry **"Prefers-reduced-motion"** — the only backlog item that touches VFX:

> **Prefers-reduced-motion.** Done at startup: the game reads `matchMedia("(prefers-reduced-motion: reduce)")` and uses it as the default for the reduce-motion setting; the intro fly-in, the camera bob, the screen shake and the CSS animations now respect it. **Still open:** bloom, the lightning flash (no flash-rate cap) and the weather particles ignore it. See `docs/accessibility.md`. (`docs/backlog.md:13`–`18`)

Three named gaps, each about a different effect:

| gap, as recorded | the effect it is about | the code that proves it |
| --- | --- | --- |
| "bloom … ignore[s] it" | the `UnrealBloomPass` in the composer chain | `loop.js:180` and `183` are the only places bloom is touched and both are driven by the fps ladder, not `settings.reduceMotion`. A grep for `reduceMotion` across `src/` returns exactly three reads in the loop — `loop.js:243` (intro), `273` (shake), `419` (bob) — plus the two in `src/ui/settings.js` that own the value. Nothing in `src/core/engine.js` reads it |
| "the lightning flash (no flash-rate cap)" | the ambient hemisphere/moon flash at `loop.js:187`–`197` and the weather module's strike at `weather.js:37`–`67` | `loop.js:190` re-arms on `0.7 + Math.random() * 2` in a storm — a **0.7–2.7 s** interval with no minimum-gap check, no per-second counter and no `reduceMotion` test; `weather.js:81` independently re-arms on **1.1–2.9 s** and neither reads the other's timer |
| "the weather particles ignore it" | the **900** rain segments (`weather.js:142`–`166`) and the **700** snow particles (`weather.js:180`–`200`), plus the 320 dust motes and 320 embers, which are the same kind of object | `driftRain` (`weather.js:213`), `driftSnow` (`202`), `driftDust` (`dust.js:66`) and `driftEmbers` (`effects.js:53`) take no settings argument, and none of the four modules is passed `settings` at `main.js:193`, `200`, `275` |

`docs/accessibility.md` records the same three in its own words. **§1.24 of the checklist** is the only **fail** in that table about a visual effect:

> | 1.24 | Flashing content is rate-limited | **fail** | lightning is a random flash with no 3-flashes-per-second cap. See §3.7 | (`docs/accessibility.md:56`)

By contrast **§1.18** is recorded as a pass, pointing at §2.3:

> | 1.18 | `prefers-reduced-motion` is respected | **pass — fixed in this change** | §2.3 | (`docs/accessibility.md:50`)

**§2.3** (`docs/accessibility.md:130`–`179`) is where the pass is argued. Its "What that now turns off" table lists six motions and, for each, whether it was covered before the change:

> | Motion | Where | Was it covered before? |
> | --- | --- | --- |
> | camera bob while walking | `src/game/loop.js` | yes |
> | screen shake on impact | `src/game/loop.js` | yes |
> | the 3.6 s intro fly-in over the ruins | `src/game/loop.js` | **no — added in this change** |
> | loader mask breathing + eye pulse (CSS) | `src/style.css` | **no — added in this change** |
> | loader progress bar easing (CSS) | `src/style.css` | **no — added in this change** |
> | start screen fade + scale-out (CSS) | `src/style.css` | **no — added in this change** |
>
> (`docs/accessibility.md:161`–`168`)

Every row of that table is a motion listed in §3 above. Note what the table does **not** contain: no row for the 900 rain segments, the 700 snow particles, the 640 embers and motes, the birds, the cloud drift, the flash, or bloom. The §1.18 pass is a pass on six specific motions, and the document says so itself in §3.7.

**§3.7** (`docs/accessibility.md:267`–`278`) is the passage about the luminance change and the missing cap:

> ### 3.7 Lightning has no flash-rate cap
>
> `src/game/loop.js` flashes the hemisphere and moon lights on a random timer (0.7–2.7 s in a storm, 4–12 s otherwise). That is slower than the WCAG three-flashes-per-second threshold in the common case, but the interval is random and two strikes can land close together, and the flash is a large-area luminance change. Nothing caps the rate and `prefers-reduced-motion` does not suppress it.
>
> *Cheapest fix:* gate the flash on `!settings.reduceMotion`. One line, but it changes gameplay feedback in a storm, so it is a decision rather than a cleanup. (`docs/accessibility.md:267`–`278`)

The numbers match the code exactly: `loop.js:190` is `0.7 + Math.random() * 2` in storm (weather 2) and `4 + Math.random() * 8` otherwise. The same file flags, at `docs/accessibility.md:243`–`245`, that a lightning flash is one of the things that can push the HUD's muted text under 4.5:1. The repo states no cap, no minimum gap and no scheduler for either flash — the ambient one in `loop.js` and the strike in `weather.js` run on independent random timers. It states no budget for how many particles the game may run, and carries no measured frame-time number for any VFX: `docs/perf.md:108`–`112` says a headless number is meaningless, and this chapter takes none.

### 4.2 Is there a bloom pass / post-processing at all?

**Yes.** Post-processing exists and it is a full chain, not a stub.

| evidence | line |
| --- | --- |
| `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `ShaderPass`, `BokehPass` imported | `src/main.js:2`–`5`, `16`; the same five again at `src/core/engine.js:9`–`13` |
| `composer = new EffectComposer(renderer)` then `addPass(new RenderPass(scene, camera))` | `src/core/engine.js:49`–`50` |
| `bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), **0.42**, **0.5**, **0.36**)` — half-resolution target, strength 0.42, radius 0.5, threshold 0.36 — then `composer.addPass(bloom)` | `src/core/engine.js:51`–`57` |
| vignette + grain `ShaderPass` (`mix(0.78, 1.0, vig)`, `±0.01` grain) and grade `ShaderPass` (chromatic aberration `0.0012`, 6-tap anamorphic streak, contrast `1.12`, saturation `1.14`, split tone) | `src/core/engine.js:60`–`90`, `93`–`137` |
| optional `BokehPass` — only when `!isCoarse && !isSoftwareGL`, `focus: 18`, `aperture: 0.00022`, `maxblur: 0.0018`, inserted at index 1, `enabled = false` | `src/core/engine.js:140`–`150` |
| `composer`, `bloom`, `grade`, `bokehPass` returned; `Object.assign(state, { ..., composer })` | `src/core/engine.js:153`–`164`, `src/main.js:131` |
| `composer.render()` is the only render call in the frame loop, plus the photo-mode path | `src/game/loop.js:303`, `203` |
| the quality ladder is the only thing that ever disables bloom, on fps, not on `reduceMotion` | `src/game/loop.js:174`–`184` |
| `docs/perf.md` describes the chain and its cost | `docs/perf.md:44` |

`package.json` adds nothing for it: the only runtime dependencies are `three` (`^0.170.0`) and `@dimforge/rapier3d-compat` (`^0.14.0`), and the passes come from `three/examples/jsm/postprocessing/` inside the `three` package. So the answer to "is there a bloom pass" is **yes**, and to "does it respect the reduce-motion setting" is **no** — which is exactly the sentence at `docs/backlog.md:16`–`18`.

What the repo does **not** state, and this chapter therefore does not claim: the measured cost of any pass, the frame time of any VFX configuration, how many of the 43 drawables survive frustum culling, or whether `setDrawRange(0, 0)` still costs a draw call.

---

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
