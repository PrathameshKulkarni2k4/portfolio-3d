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
