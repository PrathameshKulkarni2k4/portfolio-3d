# Volume 5, Chapter 1 — Palette, materials and lighting

## Part B: materials, lighting and the three rules of the world

Part A of this chapter owns the palette — colour values, CSS and contrast. This part owns how a surface answers the light: every three.js material the game builds, every `Light` object, the shadow pass, and the rules those numbers add up to. Every claim was read from the code that ships: `src/world/terrain.js`, `plaza.js`, `city.js`, `camp.js`, `lane.js`, `props.js`, `secret.js`, `notes.js`, `guides.js`, `effects.js`, `dust.js`, `shafts.js`, `weather.js`, `sky.js`; `src/game/hero.js`, `car.js`, `lamps.js`, `wick.js`, `game.js`, `ghost.js`, `loop.js`; `src/core/stage.js`, `engine.js`; `src/main.js`; and `src/ui/minimap.js`. Anything the code does not settle is written "not stated".

## 1. How the counts were taken

Counts are of **constructor sites in the source**, not of live objects. A site inside a loop multiplies; where that happens the loop count is given.

| class | sites in `src/` | where |
| --- | --- | --- |
| `MeshStandardMaterial` | **75** | every world and game module |
| `MeshBasicMaterial` | **16** | sky, shafts, dust, weather, effects, city, lane, wick, ghost, game |
| `PointsMaterial` | **4** | sky, effects, dust, weather |
| `SpriteMaterial` | **3** | props, city (`addGlow`, `makeLabel`) |
| `LineBasicMaterial` | **2** | weather (bolt, rain) |
| `ShaderMaterial` | **1** | the sky dome |
| `MeshLambertMaterial`, `MeshPhongMaterial`, `MeshPhysicalMaterial`, `MeshToonMaterial`, `MeshNormalMaterial`, `MeshDepthMaterial` | **0** | — |

**101** material sites in all. `MeshLambertMaterial` and `MeshPhongMaterial` never appear: every lit surface is a PBR `MeshStandardMaterial`. There are **15** light sites — 10 `PointLight`, 2 `DirectionalLight`, 2 `SpotLight`, 1 `HemisphereLight`.

## 2. Materials, module by module

### 2.1 `src/world/terrain.js` — 4 materials, 5 meshes, 0 lights

| material | class | key values | line |
| --- | --- | --- | --- |
| terrain | Standard | `map: dirtTexture`, `color 0xa39c72`, `roughness 0.95`, `metalness 0.02` | `terrain.js:37` |
| grass | Standard | `color 0x4d5a2a`, `roughness 1` | `terrain.js:51` |
| bush | Standard | `color 0x2f3d22`, `roughness 1` | `terrain.js:82` |
| bark | Standard | `color 0x2a231c`, `roughness 1` | `terrain.js:112` |

One material each, shared across every instance: **1500** grass blades (`terrain.js:53`), **120** bushes (`terrain.js:84`), **34** trunks and **136** branches (`terrain.js:113`, `terrain.js:114`), all `InstancedMesh` — three.js draws an instanced mesh once per material, so 1500 blades cost one draw call. Shadows: terrain receives only (`terrain.js:44`), grass receives only (`terrain.js:72`), bushes cast and receive (`terrain.js:102`–`103`), trunks and branches cast and receive (`terrain.js:164`–`165`).

### 2.2 `src/world/plaza.js` — 4 materials, 5 meshes, 0 lights

| material | class | key values | line |
| --- | --- | --- | --- |
| ground | Standard | `map: dirtTexture`, `color 0xb8bcb8`, `roughness 0.95`, `metalness 0.05` | `plaza.js:41` |
| rocks | Standard | `color 0x3a3a36`, `roughness 0.95`, `metalness 0.05` | `plaza.js:55` |
| plaza disc | Standard | cobble `map` + `normalMap` + `bumpMap`, `roughness 0.5`, `metalness 0.28`, `normalScale (1.1, 1.1)`, `bumpScale 0.35` | `plaza.js:89` |
| plaza rim | Standard | `color 0x000000`, `emissive 0x2dd4bf`, `emissiveIntensity 0.9` | `plaza.js:106` |

The dirt map is a **256×256** canvas with **4000** noise dabs (`plaza.js:14`, `plaza.js:18`), repeated 48×48 (`plaza.js:34`). The cobble set is **three** 1024×1024 canvases from `makeCobbleTextures()` in `city.js:15`, the normal map derived from the height canvas by a sobel pass (`city.js:119`). Ground receives (`plaza.js:49`); the **46** instanced rocks cast and receive (`plaza.js:60`, `plaza.js:76`–`77`). The rim is on the shadow pass's exclude list (`main.js:501`).

### 2.3 `src/world/city.js` — 27 sites, 3 lights, the largest module

**Towers.** Six materials shared across **46** towers (`city.js:312`): `towerStone` (`city.js:295`), `roofMat` (`city.js:305`), `facade` (`city.js:332`), `beaconMat` (`city.js:380`), `bandAmber` (`city.js:390`), `bandCyan` (`city.js:399`). The facade carries the only emissive map in the game: `emissive 0xffffff`, `emissiveIntensity 0.85`, `emissiveMap: windowTexture` (`city.js:341`–`343`). Nine `InstancedMesh` objects hold the whole ring (`city.js:367`–`405`), and `make()` sets `castShadow` and `receiveShadow` on each (`city.js:352`–`353`).

**Station pads**, **4** stations (`src/config.js:34`). Three materials each — pad (`city.js:515`, `emissiveIntensity 0.3`), ring (`city.js:526`, **1.1**), pillar (`city.js:538`, **0.8**) — all with `emissive: new THREE.Color(st.color)`, plus a label sprite from `makeLabel()` (`city.js:491`), which makes its own **512×128** canvas texture and its own `SpriteMaterial` (`city.js:504`). **12** materials and **4** label materials at runtime, none shared.

**The castle.** `stone` (`city.js:583`) carries the brick map/normal/bump cloned at `city.js:575`–`577` and repeated 7×7, with `emissive 0x9dffc4`, `emissiveIntensity 0.55`, `emissiveMap: winTex`. Around it: cap (`city.js:615` — **inside the tower loop**, so **8** material objects for 4 towers × 2 sides), eye (`city.js:635`), `slitMat` (`city.js:688`), `turretRoofMat` (`city.js:698`), `torchMat` (`city.js:723`), `bannerMat` (`city.js:799`, `DoubleSide`), `moatMat` (`city.js:815`, `transparent`, `opacity 0.94`, `roughness 0.12`, `metalness 0.9`), `woodMat` (`city.js:836`), `ivyMat` and `mossMat` (`city.js:864`–`865`).

**Plaza lamps**, **8** (`city.js:928`): `lampMat` (`city.js:911`, `emissiveIntensity 3.2`), `lampConeMat` (`city.js:918` — `MeshBasicMaterial`, `opacity 0.022`, `AdditiveBlending`, `depthWrite: false`, `DoubleSide`), `poleMat` (`city.js:926`). The cone is geometry pretending to be light: it emits nothing, it is a translucent additive shell (`city.js:944`). **Debris:** one `rockMat` for **26** rocks (`city.js:961`, `city.js:968`).

**The two helpers every other module calls**, each making a new material per call: `addLightPool(x, z, color, size, opacity)` — a plane with a `MeshBasicMaterial`, `map: glowTexture`, `AdditiveBlending`, `depthWrite: false` (`city.js:455`–`472`); `addGlow(x, y, z, color, size, opacity)` — a `Sprite` with a `SpriteMaterial`, same texture and blending (`city.js:474`–`489`). `glowTexture` is a **128×128** radial-gradient canvas (`city.js:439`–`450`), made once and shared by every pool and glow.

### 2.4 `src/world/camp.js` — 6 materials, 1 light

| material | class | key values | line |
| --- | --- | --- | --- |
| road | Standard | `color 0x2b2620`, `roughness 1`, `metalness 0.05` | `camp.js:10` |
| camp pad | Standard | `color 0x3a3226`, `roughness 1` | `camp.js:37` |
| tent canvas | Standard | `color 0x4a3b2a`, `roughness 0.95`, `DoubleSide` | `camp.js:44` |
| logs | Standard | `color 0x2a1c10`, `roughness 1` | `camp.js:63` |
| fire | Standard | `color 0x000000`, `emissive 0xffa53a`, `emissiveIntensity 3.4` | `camp.js:75` |
| signpost board | Standard | `color 0x3a2c1c`, `roughness 0.9` | `camp.js:98` |

One material per group: the road material covers **72** box segments (`camp.js:16`, `camp.js:22`), the canvas **3** tents (`camp.js:50`, `camp.js:55`), the log material **5** logs plus the signpost pole (`camp.js:64`, `camp.js:89`). Only the tents set `castShadow` (`camp.js:58`); road segments and pad receive (`camp.js:25`, `camp.js:41`).

### 2.5 `src/world/lane.js` — 6 sites, 0 lights

| material | class | key values | line |
| --- | --- | --- | --- |
| stone | Standard | `color 0x6b6660`, `roughness 0.92`, `metalness 0.02` | `lane.js:33` |
| iron | Standard | `color 0x3a3a3e`, `roughness 0.55`, `metalness 0.7` | `lane.js:38` |
| wall | Standard | `color 0x474340`, `roughness 0.95` | `lane.js:43` |
| dark | Basic | `color 0x14110f`, `transparent`, `opacity 0.94` | `lane.js:44` |
| lamp glass | Standard | `color 0x14110f`, `roughness 0.35`, `metalness 0.2`, `emissive 0xffb65c`, **`emissiveIntensity 0`**, `DoubleSide` | `lane.js:341` |
| font basin | Standard | `color 0x1b1712`, `roughness 0.35`, `metalness 0.5` | `lane.js:365` |

The lamp glass is the district's dormant emitter: built with `emissiveIntensity: 0` and lit only when a lamp is planted on that post — the light itself comes from `src/game/lamps.js` (§2.17). `wallMat.side` is mutated to `DoubleSide` after construction (`lane.js:309`). Geometry: **9** dead posts (`LANE.postCount`, `src/config.js:180`; built `lane.js:260`), each a pole plus a cage (`lane.js:270`, `lane.js:275`); **3** wick fonts (`src/config.js:197`). `box()` sets `castShadow` and `receiveShadow` on every box (`lane.js:71`–`72`); posts, caps, plinths and basins set `castShadow` individually (`lane.js:335`, `lane.js:355`, `lane.js:329`, `lane.js:385`).

### 2.6 `src/world/props.js` — 10 sites, 1 light

The guardians are a glTF asset, not built materials. `createGuardians` loads `models/guardian.glb` (`props.js:16`) and clones it **4** times, once per station (`props.js:18`–`19`). Per clone, material `"Main"` is cloned and given the station colour with `emissiveIntensity 0.35` (`props.js:25`–`30`); material `"Black"` is cloned for the eyes with `color 0x1a1206`, `emissive 0xfff0c4`, `emissiveIntensity 1.5` (`props.js:41`–`46`). Every guardian mesh sets `castShadow` and `receiveShadow` (`props.js:23`–`24`); the rig is scaled **0.82** (`props.js:35`). Built here: an aura `SpriteMaterial` (`props.js:54`, `opacity 0.07`, `AdditiveBlending`, `depthWrite: false`) and a rune-ring `MeshStandardMaterial` (`props.js:70`, `emissiveIntensity 0.8`), one of each per guardian. The aura opacity is animated between **0.16** and **0.07** in `guides.js:34`–`36`.

`createMonument` (`props.js:101`) is **9** sites: `metal` (`props.js:106`, `roughness 0.4`, `metalness 0.85`, `emissive 0x062014`, `emissiveIntensity 0.8`) shared by the plinth, step, cloak, shoulders, hood, folds, chest, spikes, arms, hands, crown, brow, jaw, collar, belt, knees, boots and hood rim; then `ring` (`props.js:124`, 1.3), `mask` (`props.js:149`, `metalness 0.9`), `eyeMat` (`props.js:155`, **5**), `runeBand` (`props.js:180`, 1.6), `clasp` (`props.js:209`, 2.6), `buckle` (`props.js:268`, 1.8), `orb` (`props.js:291`, 2.2). All black-based emissive on `DOOM_GOLD` (`0xffb347`, `props.js:10`), the same value `main.js:193` hands to `createEffects`.

### 2.7 `src/world/secret.js` — 2 materials, 0 lights

Both `MeshStandardMaterial`, `color 0x000000`, `emissive 0x9fe8ff`: core at `emissiveIntensity 2.4` (`secret.js:23`), ring at **1.4** (`secret.js:32`). The group starts hidden (`secret.js:41`) and shows only in fog or snow (`secret.js:48`). No shadow flags.

### 2.8 `src/world/notes.js` — 2 materials, 0 lights

`pageMat` — `color 0x0a1a22`, `emissive 0x7dd3fc`, `emissiveIntensity 1.4`, `DoubleSide` (`notes.js:69`) — and `ringMat` — `color 0x000000`, `emissive 0x7dd3fc`, **1.1** (`notes.js:75`). Made **once**, shared by all **8** notes (`notes.js:81`; 8 entries in `src/content.js:10`). No shadow flags.

### 2.9 `src/world/guides.js` — 0 materials, 0 lights

Clip switching and the turn-towards-the-player animation only (`guides.js:1`–`4`); every material comes from `props.js`. It mutates one material per frame: `g.aura.material.opacity` (`guides.js:34`–`36`).

### 2.10 `src/world/effects.js` — 3 materials, 0 lights

| object | class | key values | line |
| --- | --- | --- | --- |
| rift | Standard | `color 0x000000`, `emissive doomGold`, `emissiveIntensity 2.4` | `effects.js:15` |
| embers | Points | `color 0xffc38a`, `size 0.3`, `opacity 0.5`, `AdditiveBlending`, `depthWrite: false` | `effects.js:42` |
| birds | Basic | `color 0x1b1b1b`, `DoubleSide` | `effects.js:71` |

**320** embers (`effects.js:27`) in one `Points` cloud; **14** birds (`effects.js:74`) of two wing meshes each sharing the one `birdMat` (`effects.js:76`–`79`). No shadow flags.

### 2.11 `src/world/dust.js` — 2 materials, 0 lights

The contact shadow is a `MeshBasicMaterial` with a **64×64** radial-gradient canvas map, `transparent`, `opacity 0.75`, `depthWrite: false` (`dust.js:31`, texture `dust.js:12`–`23`), `renderOrder = 1` (`dust.js:40`); its opacity is rewritten every frame as the hero leaves the ground (`hero.js:198`). The motes are a `PointsMaterial`, `color 0xffe6c0`, `size 0.09`, `opacity 0.32`, `AdditiveBlending`, `depthWrite: false` (`dust.js:54`) over **320** points (`dust.js:43`).

### 2.12 `src/world/shafts.js` — 2 materials, 0 lights

Two `MeshBasicMaterial`s, both `color 0xffd9a0`, `transparent`, `opacity 0.04`, `AdditiveBlending`, `depthWrite: false`, `DoubleSide` — one shared by **3** cones (`shafts.js:12`, `shafts.js:22`), one for the single beam (`shafts.js:36`). Added *after* the shadow pass on purpose, so these additive meshes never pick up a shadow (`shafts.js:2`–`4`, `main.js:507`).

### 2.13 `src/world/weather.js` — 4 materials, 1 light

| object | class | key values | line |
| --- | --- | --- | --- |
| bolt | LineBasic | `color 0xdfefff`, `opacity 0`, `AdditiveBlending`, `depthWrite: false` | `weather.js:19` |
| clouds | Basic | `map: cloudTex`, `opacity 0.28`, `depthWrite: false`, `DoubleSide` | `weather.js:112` |
| rain | LineBasic | `color 0xffd9b0`, `opacity 0.22`, `depthWrite: false` | `weather.js:159` |
| snow | Points | `color 0xffffff`, `size 0.16`, `opacity 0.75`, `depthWrite: false` | `weather.js:191` |

**900** rain segments (`weather.js:142`), **700** snow points (`weather.js:180`), one **512×512** cloud canvas with **110** radial blobs (`weather.js:88`–`108`). Cloud opacity eases to a target per weather — **0.9** storm, **0.62** rain, **0.55** fog, **0.6** snow, **0.28** clear (`weather.js:128`–`130`) — and the cloud colour is driven off `skyState.nightFactor` (`weather.js:133`–`137`). No shadow flags.

### 2.14 `src/world/sky.js` — 6 materials, 2 lights

| object | class | key values | line |
| --- | --- | --- | --- |
| sky dome | **Shader** | `side: BackSide`, `depthWrite: false`, uniforms `top`/`mid`/`low`, aurora and horizon-haze terms | `sky.js:22` |
| moon disc | Basic | `color 0xdfe9ff` | `sky.js:69` |
| moon halo | Basic | `color 0x9fc6ff`, `opacity 0.07`, `AdditiveBlending`, `depthWrite: false` | `sky.js:76` |
| env warm sphere | Basic | `color 0xffd9a0` | `sky.js:94` |
| env cool sphere | Basic | `color 0x9fd8ff` | `sky.js:101` |
| stars | Points | `color 0xbfe9d0`, `size 1.4`, `opacity 0.75`, `sizeAttenuation: true`, `depthWrite: false` | `sky.js:130` |

The dome is a `SphereGeometry(300, 32, 24)` with `renderOrder = -1` (`sky.js:21`, `sky.js:63`). Stars are **700** points on a **280**-unit shell (`sky.js:115`, `sky.js:121`). The two env spheres live in a throwaway `THREE.Scene` that exists only to be rendered into the environment map (`sky.js:89`–`107`). Note what the dome's shader does **not** do: it carries no fog chunk and the material sets no `fog: true`, so the sky dome itself is never fogged even though the fog density is driven every frame (`sky.js:223`). Everything in front of it is.

### 2.15 `src/game/hero.js` — 2 materials, 1 light

The torch: handle `color 0x1b1b1b`, `roughness 0.85`, `metalness 0.3` (`hero.js:60`), head `color 0x111111`, `emissive 0xffb347`, `emissiveIntensity 2.4` (`hero.js:64`). The hero model is a glTF; every mesh sets `castShadow`, `receiveShadow` and `envMapIntensity = 1.2` (`hero.js:104`–`106`). One material is modified rather than created: the cape's is cloned and patched through `onBeforeCompile`, injecting two uniforms and a vertex wave that grows toward the hem (`hero.js:129`–`153`) — the only vertex-shader edit in the game.

### 2.16 `src/game/car.js` — 6 materials, 1 light per car mesh

`paint` (`car.js:39`, `metalness 0.75`, `roughness 0.35`, `emissiveIntensity 0.5`), cabin (`car.js:54`, `roughness 0.15`), underglow (`car.js:69`, `emissive 0x38bdf8`, **3**), headlight (`car.js:82`, **4**), tail (`car.js:93`, `emissive 0xff2d55`, **3**), wheels (`car.js:107`, `roughness 0.9`). `buildCarMesh()` is called **twice** — the player's car (`car.js:135`) and the storm chaser (`car.js:143`) — so every material and the `SpotLight` in it exist twice. The glTF model replaces the placeholder boxes; its meshes set `castShadow`, `receiveShadow` and `envMapIntensity = 1.4` (`car.js:234`–`236`).

### 2.17 `src/game/lamps.js` — 2 materials, 1 light per lamp

`buildLamp()` creates two materials and one light **per lamp** (`lamps.js:45`–`78`): pole `color 0x0b1510`, `roughness 0.6`, `metalness 0.7` (`lamps.js:55`); bulb `color 0x000000`, `emissive: new THREE.Color(color)`, `emissiveIntensity` **3** for a permanent lamp and **2.4** for a timed one (`lamps.js:65`). Nothing is shared. A timed lamp dims over its last **8 s**: emissive slides from **2.4** to **0.3** and the light intensity scales by the same factor (`lamps.js:34`–`36`, `lamps.js:108`–`110`).

### 2.18 `src/game/wick.js` — 2 materials, 0 lights

Two `MeshBasicMaterial`s, made once and shared by every shadow volume: `bodyMat` (`wick.js:88`, `color 0x14110f`, `opacity 0.94`, `depthWrite: false`) and `edgeMat` (`wick.js:94`, `color 0x2a2233`, `opacity 0.85`, `DoubleSide`, `depthWrite: false`). **4** volumes (`src/config.js:191`), each a body box plus an edge plane (`wick.js:106`, `wick.js:110`): **8** meshes on 2 materials.

### 2.19 `src/game/game.js` — 10 materials, 2 lights

| object | class | key values | line |
| --- | --- | --- | --- |
| stone core | Standard | `emissive 0xffd166`, `emissiveIntensity 3.2` | `game.js:87` |
| stone ring | Standard | `emissive 0xffd166`, **2.2** | `game.js:100` |
| patrol bot | Standard | `color 0x0b1410`, `metalness 0.7`, `roughness 0.4`, `emissive 0xef4444`, **0.8** | `game.js:125` |
| bot eye | Standard | `emissive 0xff2d55`, **4** | `game.js:132` |
| the gate | Standard | `emissive 0xffb347`, **2.4**, `transparent`, `opacity 0.7` | `game.js:160` |
| sentinel body | Standard | `metalness 0.8`, `roughness 0.3`, **0.7** | `game.js:179` |
| sentinel eye | Standard | **5** | `game.js:190` |
| sentinel ring | Standard | **2.2** | `game.js:200` |
| sentinel shot | Standard | **4** | `game.js:223` |
| burst ring | Basic | `opacity 0`, `AdditiveBlending`, `depthWrite: false`, `DoubleSide` | `game.js:339` |

The stone ring material is constructed **inside the stone loop** (`game.js:80`), so it is **6** separate materials for 6 stones while `stoneMat` is shared. The **6** sentinel shots share `shotMat` (`game.js:228`). No shadow flags; the shadow pass picks them up.

### 2.20 `src/core/stage.js` — 0 materials, 2 lights, the shadow pass

`createStage` builds the rim `DirectionalLight` (`stage.js:14`) and the plaza fill `PointLight` (`stage.js:19`) — no materials. `createShadowPass` is §5.

### 2.21 `src/ui/minimap.js` — 0 materials, 0 lights

A 2D canvas (`minimap.js:28`). The file contains no reference to `THREE` at all, so the HUD costs the 3D scene nothing.

### 2.22 `src/game/ghost.js` — 1 material, 0 lights

One `MeshBasicMaterial`, `color 0x9fe8ff`, `transparent`, `opacity 0.28`, `depthWrite: false` (`ghost.js:38`), on a capsule that starts hidden (`ghost.js:47`).

### 2.23 What no material in the game does

| property | sites in `src/` | reading |
| --- | --- | --- |
| `flatShading` | **0** | every lit surface is smooth-shaded; the low-poly look comes from segment counts, not shading |
| `vertexColors` | **0** | colour is always the material's, never the geometry's |
| `lightMap` / `aoMap` | **0** | no baked lighting of any kind |
| `side: DoubleSide` | **12** | shafts (2), clouds, lane wall + glass, banner + lamp cone, tent canvas, birds, notes page, wick edge, burst ring |
| `transparent: true` | **23** | additive effects, halo, ghost, moat, gate, wick volumes |
| `depthWrite: false` | **10 files** | every additive or billboarded effect |
| `AdditiveBlending` | **11** | glow, pools, shafts, embers, dust, moon halo, bolt, burst ring, lamp cone |
| `emissiveIntensity` | **56** | the game's whole vocabulary for "this glows" |

## 3. Texture maps: every one is drawn in code

There is no `TextureLoader` anywhere in `src/`. Every map in the scene is a `THREE.CanvasTexture` built at load time from a 2D canvas.

| texture | made at | size | used by |
| --- | --- | --- | --- |
| dirt | `plaza.js:12`–`28` | 256×256, `RepeatWrapping`, `SRGBColorSpace`, `anisotropy 4`, repeated 48×48 | terrain map, ground map |
| cobble colour / normal / bump | `city.js:15`–`150` | 1024×1024 each | plaza disc |
| brick colour / normal / bump | `city.js:209`–`290` | canvas, repeated 2×3 on towers, 7×7 on the castle | tower stone, facade, castle stone |
| window | `city.js:168`–`197` | canvas, repeated 2×4 on the facade, 6×6 cloned for the castle | facade and castle `emissiveMap` |
| glow | `city.js:439`–`450` | 128×128 radial gradient | every light pool and glow sprite |
| station label | `city.js:491`–`508` | 512×128, `SRGBColorSpace` | one per station |
| cloud | `weather.js:88`–`108` | 512×512, repeated 3×3, `RepeatWrapping` | the cloud sheet |
| contact blob | `dust.js:12`–`23` | 64×64 radial gradient | the hero's contact shadow |

The three glTF models carry no images either: `hero.glb` has **0** images and **0** textures (1 material, `Enamel`), `guardian.glb` **0** and **0** (3 materials), `car.glb` **0** and **0** (17 materials). `public/` holds no image used as a scene texture at all — the only `.png` is `og.png`, the 1200×630 link-preview card, which is markup metadata and never reaches the renderer (`ATTRIBUTION.md:57`).

## 4. Lights and the lighting rig

### 4.1 The fixed rig

| light | class | colour | intensity | position | distance / decay | shadows | line |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `hemi` | Hemisphere | sky `0xffd8b0`, ground `0x241812` | 1.7 (blended 1.8 / 1.7 / 0.95) | — | — | no | `sky.js:145` |
| `moon` | Directional | `0xffc98a` | 2.3 (blended 2.9 / 2.3 / 0.8) | `(60, 26, 30)`, then moved every tick | — | **yes** | `sky.js:148` |
| `rim` | Directional | `0x34d399` | 0.35 | `(30, 18, -30)` | — | no | `stage.js:14` |
| `plazaFill` | Point | `0xffc27a` | 140 | `(0, 26, 0)` | 90 / 2 | no | `stage.js:19` |

`createStage` is called with no deps (`main.js:144`), so those two lights are fixed for the session and are not touched by the day–night blend: the rim and the fill keep their values all night.

### 4.2 Every other light in the scene

| where | class | colour | intensity | distance / decay | count | line |
| --- | --- | --- | --- | --- | --- | --- |
| station pads | Point | `st.color` | 9 | 18 / 2 | 4 | `city.js:551` |
| castle glow | Point | `0xffb347` | 90 | 70 / 2 | 1 | `city.js:644` |
| plaza lamp posts | Point | `0xffd9a0` | 26 | 28 / 2 | 2 (`i % 4 === 0` of 8) | `city.js:952` |
| camp fire | Point | `0xffa53a` | 26 | 24 / 2 | 1 | `camp.js:84` |
| the monument | Point | `DOOM_GOLD` | 14 | 26 / 2 | 1 | `props.js:167` |
| lightning strike | Point | `0xcfe4ff` | 0 → 260 | 70 / 2 | 1 | `weather.js:31` |
| stones | Point | `0xffd166` | 12 | 12 / 2 | 6 | `game.js:108` |
| sentinel | Point | `0xff5a3c` | 0 → 40 | 30 / 2 | 1 | `game.js:208` |
| planted lamps | Point | `0xffd9a0` | 24 | 20 / 2 | up to 3 | `lamps.js:74` |
| lane post lamps | Point | `0xffb65c` | 6 | 14 / 2 | up to 9 | `wick.js:221` |
| hero torch | Spot | `0xffd9a0` | 0 → 38 | 30, angle 0.52, penumbra 0.45, decay 1.1 | 1 | `hero.js:75` |
| car headlight | Spot | `0xfff6c8` | 40 | 26, angle 0.5, penumbra 0.6, decay 1.4 | 2 (car + chaser) | `car.js:126` |

**Every point light uses decay 2** — inverse-square. Two lights change intensity at runtime: the sentinel's goes to **40** when it wakes (`game.js:403`, `game.js:428`), and the torch's is `(24 + nightFactor × 14) × (0.88 + Math.random() × 0.24)` when lit and **0** otherwise (`hero.js:232`–`234`). The lightning strike is the brightest thing in the game at **260** for **0.3 s** (`weather.js:63`–`64`), fading linearly to zero (`weather.js:74`).

Totals from the code: **18** point lights exist from the first frame, up to **12** more when all three carried lamps and all nine lane posts are lit, **3** spot lights, **2** directional and **1** hemisphere — **36 `Light` objects** at the theoretical maximum, of which exactly **one** casts a shadow.

> **Discrepancy.** `docs/perf.md:43` states "up to 24 `PointLight`s" and lists
> "4 guardian lights". `src/world/props.js` creates exactly one `PointLight`
> (`props.js:167`, the monument) and none per guardian; and the lane's nine
> post lamps (`wick.js:221` → `lamps.js:74`) are not in that list. The code has
> more point lights than the perf table claims, not fewer.

### 4.3 The shadow map

| setting | value | line |
| --- | --- | --- |
| `renderer.shadowMap.enabled` | `true` | `engine.js:22` |
| `renderer.shadowMap.type` | `THREE.PCFSoftShadowMap` | `engine.js:23` |
| shadow-casting lights | 1 — the moon | `sky.js:150` |
| `moon.shadow.mapSize` | **1024 × 1024** | `sky.js:151` |
| shadow camera bounds | left/right ±35, top/bottom ±35 | `sky.js:154`–`157` |
| shadow camera near / far | 1 / 220 | `sky.js:158`–`159` |
| `shadow.bias` | −0.0006 | `sky.js:160` |
| `shadow.normalBias` | 0.04 | `sky.js:161` |

The box is tight on purpose (`sky.js:152`–`153`) and only works because the light and its target follow the hero: `loop.js:288`–`289` writes the player's position into `sky.targetX` / `sky.targetZ`, and `updateDayNight` places the light relative to that (`sky.js:197`–`201`). Shadows can be switched off two ways: on software GL at startup (`engine.js:34`), and by the auto-quality ladder below **26 fps** (`loop.js:177`–`180`) — never re-enabled.

**The shadow pass.** `createShadowPass` (`stage.js:28`–`48`) walks the finished scene once, at `main.js:500`, and for every mesh that is not transparent and not a `ShaderMaterial` (`stage.js:35`) sets `receiveShadow = true` and, if its geometry bounding sphere is larger than **1.6** units, `castShadow = true` (`stage.js:36`–`42`). It never clears a flag, and the counts it returns (`stage.js:31`, `stage.js:47`) are not read by `main.js`. Excluded: sky dome, moon disc, moon halo, plaza rim and gate (`main.js:501`); the ground and plaza are handed in as deps to be forced to receive (`stage.js:44`–`45`). The light shafts are added after the pass (`main.js:507`) so their additive material stays shadow-free.

## 5. The light model in one place

### 5.1 The day–night factor

A full day is `DAY_LENGTH = 300` seconds (`sky.js:168`). `skyState.dayTime` starts at **0.3** (`sky.js:12`) and advances as `(dayTime + dt / 300) % 1` (`sky.js:190`). `updateDayNight` runs on every sixth frame with `dt * 6` (`loop.js:280`–`281`), so the cycle keeps real time while blending ten times a second.

From `dayTime`, an elevation `elev = sin(dayTime · 2π)` (`sky.js:192`–`193`) and three weights (`sky.js:204`–`206`):

- `wDay = clamp((elev − 0.05) / 0.3)`
- `wNight = clamp((−elev − 0.05) / 0.3)`
- `wDusk = 1 − wDay − wNight`

and the one number the rest of the game reads: `nightFactor = min(1, wNight + wDusk × 0.35)` (`sky.js:207`).

The three palettes are a table (`sky.js:171`–`173`); `mixThree` blends each channel across day, dusk and night (`sky.js:179`–`184`). What the blend changes:

| what | day | dusk | night | applied at |
| --- | --- | --- | --- | --- |
| sun colour | `0xfff1d0` | `0xffc98a` | `0x9fb8ff` | `sky.js:217` |
| sun intensity | 2.9 | 2.3 | 0.8 | `sky.js:221` |
| hemi sky / ground | `0xd8e8ff` / `0x6b6a52` | `0xffd8b0` / `0x241812` | `0x243a55` / `0x0c1014` | `sky.js:218`–`219` |
| hemi intensity | 1.8 | 1.7 | 0.95 | `sky.js:222` |
| fog colour | `0x9fb6c6` | `0x241a16` | `0x0a1018` | `sky.js:216` |
| fog density | 0.007 | 0.011 | 0.012 | `sky.js:223` |
| dome top / mid / low | `0x2a6cb0` / `0x86b6d8` / `0xf2dfb4` | `0x0a1226` / `0x3a2a3c` / `0xd97a3c` | `0x04070f` / `0x081420` / `0x123044` | `sky.js:213`–`215` |

The blended levels are stored back into `skyState.fogBase`, `hemiBase` and `moonBase` (`sky.js:226`–`228`) so a lightning flash adds on top of them rather than overwriting them.

Working the formula through at four points of the HUD clock:

| `dayTime` | clock | elevation | `wDay` | `wDusk` | `wNight` | `nightFactor` | sun intensity | fog density |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0.000 | 00:00 | 0.00 | 0.00 | 1.00 | 0.00 | 0.35 | 2.30 | 0.0110 |
| 0.250 | 06:00 | +1.00 | 1.00 | 0.00 | 0.00 | 0.00 | 2.90 | 0.0070 |
| 0.500 | 12:00 | 0.00 | 0.00 | 1.00 | 0.00 | 0.35 | 2.30 | 0.0110 |
| 0.750 | 18:00 | −1.00 | 0.00 | 0.00 | 1.00 | 1.00 | 0.80 | 0.0120 |

Two things fall out of that table, neither commented on in the code. The sun is highest at `dayTime = 0.25`, which the HUD clock prints as **06:00** (`sky.js:233`–`236`), while `sky.js:12` says "0.5 = noon" — the comment and the formula disagree, and the formula is what runs. And `nightFactor` is **1.00** for a full half of the cycle and **0.00** for the other half, with only two narrow bands between: the dusk palette is never dominant at any point of the clock, only a cross-fade.

What `nightFactor` drives: the hero's torch switch and brightness (`hero.js:230`, `hero.js:233`), the cloud tint (`weather.js:133`–`137`) and the cricket chirp above **0.5** (`loop.js:293`). `moon.visible` is separate: the sun light is hidden whenever `elev <= -0.2` (`sky.js:202`).

### 5.2 The lamp light sources

Lamps are the only light a player can add.

| | carried lamp | lane post lamp |
| --- | --- | --- |
| how many | **3** (`lamps.js:17`) | **9** posts (`src/config.js:180`) |
| colour | `0xffd9a0` (`lamps.js:47`) | `0xffb65c` (`wick.js:221`) |
| intensity | 24 (`lamps.js:48`) | 6 (`wick.js:222`) |
| distance | 20 (`lamps.js:49`) | 14 (`wick.js:223`) |
| decay | 2 (`lamps.js:74`) | 2 (`lamps.js:74`) |
| burns | forever | 45 s (`WICK.burnTime`, `src/config.js:233`) |
| costs | one of the three | 10 oil (`WICK.plantCost`, `src/config.js:231`) |
| ground pool | size 7, opacity 0.3 (`lamps.js:78`) | size 7, opacity 0.3 (`lamps.js:78`) |

Each lamp costs one `PointLight`, one pole mesh, one bulb mesh and one `MeshBasicMaterial` pool — three new materials and one new light, inverse-square and unshadowed. In the lane a lamp also dims: over its last **8 s** the emissive falls from **2.4** to **0.3** and the intensity scales by the same `k` (`lamps.js:108`–`110`), then to zero (`lamps.js:104`–`105`). The lane's own "lit" test is pure distance, not the light object: a shadow volume is lit if any lamp with `lit !== false` sits within `WICK.lampRadius` = **7.0** units (`wick.js:27`–`33`, `src/config.js:234`).

### 5.3 Is the lighting real-time only?

No baked lightmaps: `lightMap` and `aoMap` appear **0** times in `src/`, and there is no bake step in `package.json` or `scripts/`.

There **is** an environment map, and it is the one thing a reader might expect to be absent. `createSky` builds a throwaway scene holding the sky dome and two coloured spheres, runs it through a `PMREMGenerator` at blur **0.04** with a near/far window of 0.1 to 400, and assigns the result to `scene.environment` with `scene.environmentIntensity = 0.55` (`sky.js:88`–`111`). It is generated at load, not loaded from a file, and it is not regenerated as the sky changes colour — so the reflections stay at the dusk palette all session while the dome behind them blends. The environment map is what makes the metals read: the car pushes `envMapIntensity` to **1.4** (`car.js:236`), the hero to **1.2** (`hero.js:106`), and the monument's metal is `metalness 0.85` (`props.js:109`). Without it a `metalness 0.9` surface under three lights would be nearly black.

So: **real-time lights, no baked lightmaps, one procedural environment map.** Shadows are a single 1024² map from one directional light, re-rendered every frame.

## 6. The three rules of the world

`docs/plan-queue.md:77` names "the three rules of the world" and no file in the repo states them — a grep for "three rules" across every `.md`, `.js` and `.html` in the tree returns only that one line. What the code enforces is these three:

**1. Shadows come from one sun and nothing else.** `moon.castShadow = true` at `sky.js:150` is the only `castShadow` ever set on a light; the other **15** `castShadow` sites in `src/` are all on meshes. Every other light — the rim, the fill, the 30 point lights, the three spot lights — is shadowless. A consequence is that a lamp cannot cast the shadow of the post beside it, and the lane's darkness is not shadow geometry but translucent boxes (`wick.js:88`–`100`).

**2. Everything that glows is paint, not light.** There are **56** `emissiveIntensity` values and **11** `AdditiveBlending` materials in `src/`; the rift (`effects.js:15`), the plaza rim (`plaza.js:106`), the station rings (`city.js:526`), the stones (`game.js:87`), the monument's eyes at intensity **5** (`props.js:155`), the car's underglow (`car.js:69`) and the whole lane lamp glass (`lane.js:341`) light nothing but themselves. Actual light is a short, hand-written list (§4.1, §4.2) — and nothing in the world creates a light in response to a player action except a planted lamp (`lamps.js:74`).

**3. No image file ever becomes a texture.** There is no `TextureLoader` in `src/`. All **8** texture families in the scene are `CanvasTexture`s drawn by the code (§3), and the three glTF models contain **0** images and **0** textures between them. The look of a surface is a function of the source file, not of an asset on disk.

Two further candidates do **not** hold, and it is worth recording why:

- *"everything is flat-shaded low-poly"* — `flatShading` appears **0** times in `src/`. The low-poly reading comes from the geometry: `IcosahedronGeometry(r, 0)` for rocks and ivy (`plaza.js:61`, `city.js:866`), `ConeGeometry(0.07, 0.7, 4)` for grass (`terrain.js:49`), 6- to 8-sided cylinders for poles and masts. `terrainGeo.computeVertexNormals()` (`terrain.js:33`) deliberately makes the ground smooth.
- *"fog closes the horizon"* — true of the geometry, not of the sky. `FogExp2` at density **0.007** leaves **14%** of a surface's colour at 200 units, and at the night density **0.012** leaves **4%** at 150 units; the ground plane is **240** units across (`plaza.js:40`) and the camera's far plane is **400** (`engine.js:44`). But the sky dome's `ShaderMaterial` carries no fog chunk and no `fog: true` (`sky.js:22`–`61`), so the dome itself stays unfogged. Fog closes the horizon for everything standing on the ground; the sky is drawn over it.

## 7. What to do when adding an object

1. **Pick `MeshStandardMaterial`.** Nothing else is lit. There are 75 sites and no Lambert or Phong anywhere; another class would make the new object the odd one out.
2. **Share the material if the mesh is repeated.** Every module that builds many objects makes one material and hands it to an `InstancedMesh` (`terrain.js:53`, `city.js:350`) — 1500 grass blades cost one material. Only one place makes a material per instance inside a loop by accident: the castle's tower caps (`city.js:615`, 8 materials for one shape). Do not copy that.
3. **Make it glow with `emissive`, not with a light.** `color 0x000000` plus an `emissive` and an `emissiveIntensity` is the house style (`secret.js:23`, `notes.js:69`, `game.js:87`). A new `PointLight` is the most expensive thing you can add: every lit pixel runs one more iteration of the light loop (`docs/perf.md:43`), and the scene already carries 18 of them before a lamp is planted.
4. **Set no shadow flags if you can help it.** Add the object before `main.js:500` and `createShadowPass` handles it: receive for every non-transparent, non-shader mesh, cast above a **1.6**-unit bounding sphere (`stage.js:36`–`42`). Set flags by hand only for meshes inside loops the pass handles the way the lane's posts do (`lane.js:335`). If a mesh must not receive shadows, add it to the exclude list (`main.js:501`).
5. **Do not add a shadow caster.** One light casts shadows; a second means a second full shadow pass, and the shadow map is already the single most expensive thing in the frame (`docs/perf.md:45`).
6. **Draw any texture you need on a canvas.** No image file is loaded as a map anywhere; keep it that way and the asset budget stays at zero. For a glow, reuse `glowTexture` through `addGlow` or `addLightPool` (`city.js:455`, `city.js:474`) rather than making another.
7. **Nothing is disposed.** The only `dispose()` in the whole of `src/` is the `PMREMGenerator` at `sky.js:110`. The world is built once and lives for the session, so a material you create is a material that stays — which is the argument for sharing one.
8. **Keep the geometry cheap.** Segment counts are the whole of the low-poly look: 4-sided grass blades, 5- and 6-sided cylinders for branches and poles, `detail 0` icosahedra for rocks.
9. **Check the frame-rate ladder still has room.** Below **34 fps** the bokeh pass goes, below **26** the shadow map goes, below **20** bloom goes (`loop.js:174`–`184`). An object that pushes a weak device under 26 fps silently turns the shadows off for the whole world.

## 8. What the code does not settle

- Whether the low-poly, no-texture look is a deliberate style rule or an accident of how the world was built: **not stated**.
- Which three rules the plan queue's phrase refers to: **not stated** — the phrase occurs once, at `docs/plan-queue.md:77`, with no list.
- Whether the sun's peak landing at `dayTime = 0.25` (HUD **06:00**) rather than 0.5 is intentional: **not stated**; `sky.js:12` says "0.5 = noon" and the formula disagrees.
- Whether the environment map should follow the day–night blend: **not stated**; it is generated once at `sky.js:107` and never regenerated.
- The frame cost of the 30-odd point lights on a real GPU: **not stated** here. `docs/perf.md` discusses the cost but gives no measured frame time for this configuration, and this document was written without a browser.
- Whether `docs/perf.md:43`'s "4 guardian lights" refers to something removed or to the monument's single light: **not stated**.
