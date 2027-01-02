# Volume 5, Chapter 2 — The asset pipeline

Every file the site ships that is not source code lives under `public/`. This
chapter is the whole of that folder: what each of the **20** files is, how many
bytes it costs, the line of code that loads it, and the licence with the
evidence for it. Then the budgets: the one number CI actually enforces
(1,000,000 bytes of gzipped JavaScript) and the ones it does not enforce at all,
because the repo states none of them.

Sections 1–2 are the inventory and the licences, 3 is the models measured off
the files, 4 is the budget arithmetic, 5 is the sixty-second checklist a
contributor runs before a new `.glb` goes in, and 6 is the pipeline itself.

Sources read: every file under `public/` (the three `.glb` JSON chunks read
with a throwaway script, the ten `.wav` headers read with Python's `wave`
module, the PNG's IHDR, the PDF's page tree), `ATTRIBUTION.md`,
`scripts/check-budget.mjs`, `docs/perf.md`, `docs/backlog.md`,
`docs/accessibility.md`, `src/main.js`, `src/config.js`, `src/audio.js`,
`src/game/hero.js`, `src/game/car.js`, `src/world/props.js`,
`src/ui/interaction.js`, `src/world/guides.js`, `index.html`,
`vite.config.js`, `package.json`, `scripts/make-og.py`,
`scripts/smoke.browser.test.js`, `.github/workflows/test.yml`,
`test/content.test.js`, `test/budget.test.js`, `test/seo.test.js`, and
`docs/volumes/v5-1-palette-materials-and-lighting.md` for the house style.
Anything the repo does not settle is written **not stated**. Line numbers are
from `volumes/end-to-end` at the commit this chapter was written against.

Where a number below was measured rather than read, the method is in §3.1 for
the models, §1.2 for the audio, and §4.2 for the build. Nothing here is quoted
from `ATTRIBUTION.md` without being checked against the file itself.

---

## 1. What ships: the twenty files under `public/`

`public/` is Vite's public directory: Vite copies it into `dist/` byte for
byte, and `vite.config.js:25` sets `base: "./"`, so every one of these paths is
relative to the deployed page. The build output confirms the copy — `dist/`
after `npm run build` holds **24** files: the 20 from `public/`, plus
`index.html`, one CSS file, one JS file and `sitemap.xml` (the sitemap is
written by the plugin at `vite.config.js:18`–`20`).

The whole folder is **20 files, 5,698,738 bytes**.

### 1.1 The models — `public/models/` (3 files, 2,756,252 bytes)

| File | Bytes | What it is | Loaded from | Licence, with evidence |
| --- | --- | --- | --- | --- |
| `hero.glb` | **610,692** | the player character, skinned, 10 clips | `src/game/hero.js:80` — `` `${assetBase}models/hero.glb` `` | **CC0 1.0 Universal**, stated in the file: `asset.copyright` = `CC0 1.0 Universal`, `asset.extras.license` = `https://creativecommons.org/publicdomain/zero/1.0/`, `asset.generator` = `Carve Lanternhill Cast`; `ATTRIBUTION.md:10` agrees |
| `guardian.glb` | **463,988** | the four station guardians, skinned clones of one rig | `src/world/props.js:16` — `` `${assetBase}models/guardian.glb` `` | **MIT**, per `ATTRIBUTION.md:11` ("three.js examples — `RobotExpressive`"). The file carries **no** `asset.copyright` and **no** licence text — see §2.2 |
| `car.glb` | **1,681,572** | the car the player drives, Draco-compressed | `src/game/car.js:214` — `` `${assetBase}models/car.glb` `` | **MIT**, per `ATTRIBUTION.md:12` ("three.js examples — the Ferrari 458 model") and the comment at `src/game/car.js:212`. The file carries **no** licence field — see §2.2 |

All three go through one shared loader: `const carLoader = new GLTFLoader()` at
`src/main.js:14`, with the single `DRACOLoader` at `src/main.js:11` attached at
`src/main.js:15`, and the decoder path set once at `src/main.js:13` —
`` draco.setDecoderPath(`${ASSET_BASE}draco/`) ``. `ASSET_BASE` is
`import.meta.env?.BASE_URL ?? "/"` (`src/config.js:9`), which under the `base:
"./"` build resolves to `./`.

The asset base is passed down rather than imported by the loaders: `assetBase:
ASSET_BASE` at `src/main.js:178`, `:255` and `:289`.

### 1.2 The audio — `public/audio/` (10 files, 1,079,126 bytes)

Every file is **mono, 16-bit, 22050 Hz** — read from the RIFF header with
Python's `wave` module, not from a doc. The ten are loaded by one loop:
`src/audio.js:23`–`34` lists the ten names, and `src/audio.js:36` fetches
`` `${ASSET_BASE}audio/${name}.wav` ``; each is decoded with
`decodeAudioData` at `src/audio.js:38`. A failed fetch is swallowed
(`src/audio.js:39`–`40`) and the game falls back to its synthesised effects.

| File | Bytes | Frames | Duration | What it is | Used at |
| --- | --- | --- | --- | --- | --- |
| `drone.wav` | 352,844 | 176,400 | **8.000 s** | the low drone, looped at gain 0.22 | `src/audio.js:43`–`51` |
| `wind.wav` | 264,644 | 132,300 | **6.000 s** | wind ambience bed, looped at gain 0.55 | `src/audio.js:53`–`68` |
| `rain.wav` | 264,644 | 132,300 | **6.000 s** | rain bed, level follows the weather | `src/audio.js:72`–`80` |
| `thunder.wav` | 141,164 | 70,560 | **3.200 s** | the lightning crack | `src/audio.js:200`–`203` |
| `step1.wav` | 7,100 | 3,528 | **0.160 s** | footstep variant | `src/audio.js:160`–`163` |
| `step2.wav` | 7,100 | 3,528 | **0.160 s** | footstep variant | `src/audio.js:160`–`163` |
| `step3.wav` | 7,100 | 3,528 | **0.160 s** | footstep variant | `src/audio.js:160`–`163` |
| `splash1.wav` | 11,510 | 5,733 | **0.260 s** | wet footstep variant | `src/audio.js:148`–`151` |
| `splash2.wav` | 11,510 | 5,733 | **0.260 s** | wet footstep variant | `src/audio.js:148`–`151` |
| `splash3.wav` | 11,510 | 5,733 | **0.260 s** | wet footstep variant | `src/audio.js:148`–`151` |

The three steps and the three splashes are **the same length and the same byte
count** but not the same file: their SHA-256 digests all differ, so they are
three takes, not one file copied. The three variants are chosen at random —
`src/audio.js:161` and `:149` filter the list to the ones that decoded, then
index it with `Math.random()`.

Licence: `ATTRIBUTION.md:25`–`26` says all ten were **generated in this
repository** and are "released under the same terms as the project". No wav
carries any metadata chunk to confirm that — the RIFF headers hold format and
length only, so the claim rests on `ATTRIBUTION.md` alone. The remaining
effects (blips, engine, torch, the powers) are synthesised in `src/audio.js`
and have no file (`ATTRIBUTION.md:37`–`39`).

### 1.3 The Draco decoder — `public/draco/` (4 files, 1,717,701 bytes)

| File | Bytes | Share of `public/` | What it is | Requested at runtime? |
| --- | --- | --- | --- | --- |
| `draco_decoder.js` | **512,465** | 8.99% | the asm.js decoder, the no-WebAssembly fallback | only when `WebAssembly` is missing |
| `draco_decoder.wasm` | **192,420** | 3.38% | the WebAssembly decoder | yes |
| `draco_wasm_wrapper.js` | **58,456** | 1.03% | the JS glue for the wasm decoder | yes |
| `draco_encoder.js` | **954,360** | 16.75% | the encoder — used to *write* Draco, not to read it | **no** |

The decoder path is set at `src/main.js:13`. Which files are actually fetched is
decided inside three's loader, not in this repo: in `three@0.170.0`,
`node_modules/three/examples/jsm/loaders/DRACOLoader.js:274`–`286` loads
`draco_decoder.js` when `WebAssembly` is unavailable and otherwise loads
`draco_wasm_wrapper.js` + `draco_decoder.wasm`. **`draco_encoder.js` is never
named there**, so the largest single file in `public/` — 16.75% of the folder,
954,360 bytes — is served but never requested by the game. (That is a reading
of the installed dependency, which is not part of the repository tree; the repo
itself says nothing about which of the four is used.)

Licence: `ATTRIBUTION.md:47`–`48` states **Apache License 2.0** (upstream
Draco) for all four, and `ATTRIBUTION.md:49`–`50` adds that they are copied
unmodified from the upstream distribution and that **the exact upstream version
is not stated in the repository**. That is accurate: grepping
`public/draco/draco_decoder.js` for `Apache`, `License` or `licence` returns
nothing, so no licence header ships with the files. `docs/backlog.md:19`–`23`
records the same four as Apache-2.0 and notes that the M5 acceptance wording
("CC0 or MIT for every asset") does not cover them.

### 1.4 The rest (3 files, 145,659 bytes)

| File | Bytes | What it is | Referenced from | Licence |
| --- | --- | --- | --- | --- |
| `og.png` | **106,803** | the 1200×630 share card | `index.html:16` (`image_src`), `index.html:26` (`og:image`), `index.html:38` (`twitter:image`) | **© Prathamesh Kulkarni — same terms as the project** (`ATTRIBUTION.md:57`); drawn in this repo by `scripts/make-og.py`, which is not part of the build and not run in CI (`scripts/make-og.py:4`–`6`) |
| `Prathamesh_Kulkarni_Resume.pdf` | **38,758** | the owner's résumé | `index.html:279` and `src/config.js:112`, both `<a href=… target="_blank" rel="noreferrer">` | **© Prathamesh Kulkarni — all rights reserved** (`ATTRIBUTION.md:56`) |
| `robots.txt` | **98** | `User-agent: *` / `Allow: /` / a `Sitemap:` line | not loaded by the page — it is a crawler file | **same terms as the project** (`ATTRIBUTION.md:58`) |

Two of these are enforced by tests rather than by trust. `og.png` is checked to
be a real PNG whose IHDR reads 1200×630 and whose length is over 20,000 bytes
(`test/seo.test.js:71`–`80`); `robots.txt` is checked to allow everything, block
nothing, and point at the sitemap (`test/seo.test.js:107`–`112`). The résumé has
no test — its bytes are the owner's, and the PDF metadata reads
`title: Prathamesh Kulkarni — Resume`, `author: Prathamesh Kulkarni`,
`producer: LibreOffice 7.4`, 1 page.

`og.png` is regenerated with `python3 scripts/make-og.py`
(`scripts/make-og.py:8`), which writes to `public/og.png` at
`scripts/make-og.py:108`–`109`. Its dimensions are fixed at
`scripts/make-og.py:19` (`W, H = 1200, 630`) and its colours are copied from
`src/style.css` (`scripts/make-og.py:10`–`11`).

### 1.5 The totals, by category

| Category | Files | Bytes | Share of `public/` |
| --- | --- | --- | --- |
| `public/models/` | 3 | **2,756,252** | **48.37%** |
| `public/draco/` | 4 | **1,717,701** | **30.14%** |
| `public/audio/` | 10 | **1,079,126** | **18.94%** |
| `public/og.png` | 1 | 106,803 | 1.87% |
| `public/Prathamesh_Kulkarni_Resume.pdf` | 1 | 38,758 | 0.68% |
| `public/robots.txt` | 1 | 98 | 0.00% |
| **total** | **20** | **5,698,738** | **100%** |

Per file, largest first: `car.glb` 1,681,572 (29.51%) · `draco_encoder.js`
954,360 (16.75%) · `hero.glb` 610,692 (10.72%) · `draco_decoder.js` 512,465
(8.99%) · `guardian.glb` 463,988 (8.14%) · `drone.wav` 352,844 (6.19%) ·
`wind.wav` and `rain.wav` 264,644 each (4.64%) · `draco_decoder.wasm` 192,420
(3.38%) · `thunder.wav` 141,164 (2.48%) · `og.png` 106,803 (1.87%) ·
`draco_wasm_wrapper.js` 58,456 (1.03%) · the résumé 38,758 (0.68%) · the three
splashes 11,510 each (0.20%) · the three steps 7,100 each (0.12%) ·
`robots.txt` 98 (0.00%).

Three numbers worth holding on to: **`car.glb` alone is 29.51% of the folder and
it is the only Draco-compressed file**; **the Draco folder is 30.14% of the
folder and one of its four files is never requested**; **the ten wavs are
18.94%**, of which `drone.wav` + `wind.wav` + `rain.wav` are 81.7% of the audio
bytes for three loops.

### 1.6 What `public/` becomes after a build

Measured with `npm run build` on 2027-01-02 (Node v20.20.2, Vite 5.4.21,
three 0.170.0):

| `dist/` entry | Bytes | Origin |
| --- | --- | --- |
| `dist/assets/index-CLcvzKXK.js` | 2,817,303 | the bundle |
| `dist/assets/index-Cb1q1u-c.css` | 18,711 | the bundle |
| `dist/index.html` | 16,309 | `index.html` |
| `dist/sitemap.xml` | 296 | the plugin at `vite.config.js:18`–`20` |
| the 20 files of `public/` | 5,698,738 | copied verbatim |
| **total, 24 files** | **8,551,357** | |

So the shipped payload is **1.5× the folder this chapter is about**: `public/`
is 66.6% of `dist/` by bytes and the JavaScript bundle is 32.9% of it.

---

## 2. Licence, file by file, with the evidence

`ATTRIBUTION.md` is the licence register, and it is not taken on trust:
`test/content.test.js:50`–`53` asserts that **every** file found by walking
`public/` is mentioned in some `## ` section of the document, and
`test/content.test.js:55`–`59` asserts that each of those sections contains one
of `CC0`, `MIT`, `Apache`, `©`, `same terms as the project` or
`all rights reserved`. A file with no row fails the unit suite. What the test
does **not** check is that the stated licence is the true one — that is the
part a reviewer has to do, and it is what the rest of this section is.

### 2.1 `hero.glb` — CC0 1.0 Universal, stated inside the file

This is the one model whose licence the file itself carries. The glTF `asset`
block, read out of the JSON chunk, is:

```
"generator": "Carve Lanternhill Cast",
"copyright": "CC0 1.0 Universal",
"extras": { "license": "https://creativecommons.org/publicdomain/zero/1.0/" }
```

That is the strongest evidence in the folder: the licence, the deed URL and the
generator all travel with the geometry. `ATTRIBUTION.md:10` states the same
three facts and calls the glb metadata the authority. The mesh is named
`Archaeologist` and the skeleton's root is `Hips` — the file is internally
consistent with the attribution.

### 2.2 `guardian.glb` and `car.glb` — MIT, on `ATTRIBUTION.md`'s word

Neither file carries a licence. Their `asset` blocks are the minimum a glTF
exporter writes:

| File | `asset.generator` | `asset.version` | `asset.copyright` | `asset.extras` |
| --- | --- | --- | --- | --- |
| `guardian.glb` | `FBX2glTF` | 2.0 | **absent** | **absent** |
| `car.glb` | `FBX2glTF` | 2.0 | **absent** | **absent** |

So the MIT claim for these two rests entirely on `ATTRIBUTION.md:11`–`12` and
the reasoning at `ATTRIBUTION.md:19`–`21`: both are three.js example models,
and three.js is MIT, so the examples are MIT. The repo offers no per-file
licence text, no commit reference and no URL to the upstream file. The
generator string `FBX2glTF` is consistent with an example asset that predates
the glTF export pipeline but proves nothing about origin.

The internal names do line up with the claim: `guardian.glb` has materials
named `Grey`, `Main` and `Black` and clips named `Idle`, `Dance`, `ThumbsUp` —
the RobotExpressive naming; `car.glb` has a material named `Ferrari_Yellow` and
`Body_Color`, and the comment at `src/game/car.js:212` calls it "three.js's
Ferrari 458 glb (MIT)".

**The gap to flag:** for two of the three models the licence is an assertion in
a markdown file, not a fact in the file. That is not wrong — it is how MIT
assets are normally redistributed — but it is weaker evidence than `hero.glb`
gets, and the chapter records which is which rather than flattening them into
one "all MIT/CC0" row.

### 2.3 The stale comments, and one that has already been fixed

`ATTRIBUTION.md:14`–`17` carries a note: "a comment in `src/game/hero.js` still
describes the hero as 'three.js Soldier, MIT' … The comment is stale and is
tracked in `docs/backlog.md`." `docs/backlog.md:6`–`9` repeats it and adds
`src/main.js` to the list, calling it a docs-only change.

**Both notes are now out of date.** A grep for `Soldier` across the tree returns
three hits and none of them is in `src/`: `ATTRIBUTION.md:15`, `docs/launch.md:51`
and `docs/backlog.md:7`. `src/game/hero.js:2`–`3` now reads "the Carve
Lanternhill archaeologist, CC0 1.0 — see ATTRIBUTION.md", and `src/main.js` has
no `Soldier` comment at all. The fix landed; the note and the backlog item did
not get updated with it.

What **is** still stale is a different pair of comments in the same file.
`src/game/hero.js:11` says "the KayKit rigs use Walking_A and Running_A", and
`src/game/hero.js:110` says "the KayKit knight ships every weapon and shield as
its own visible node". The shipped hero is not a KayKit model — its generator is
`Carve Lanternhill Cast` and its single mesh is `Archaeologist` — so both
comments describe a rig that is not in the repo. See §3.6 for what that costs at
runtime.

### 2.4 The ten wavs — generated here, no metadata to confirm it

`ATTRIBUTION.md:25`–`26`: "All ten files were **generated in this repository** —
there is no third-party audio in the project." The RIFF headers carry only
`fmt ` and `data`; there is no `LIST`/`INFO` chunk, no comment field and no
producer string to corroborate it, and no generator script for the wavs exists
under `scripts/` (the only script that writes a binary asset is
`scripts/make-og.py`). So: **the claim is `ATTRIBUTION.md`'s, and how the wavs
were made is not stated** anywhere in the repository.

### 2.5 The Draco decoder — Apache-2.0, version not stated

`ATTRIBUTION.md:43`–`50` names the four files, the upstream project (Draco,
Google's geometry compression library) and the licence (**Apache License 2.0**),
and then says plainly that "the exact upstream version is not stated in the
repository". That is exactly right and it is the only honest reading: the four
files contain no licence header and no version banner — a grep of
`public/draco/draco_decoder.js` for `Apache`, `License` or `licence` finds
nothing, and no `x.y.z` version string appears in the wrapper. `docs/backlog.md:19`–`23`
records the same four as Apache-2.0.

**The gap to flag:** Apache-2.0 requires the licence text to travel with a
redistribution. There is no `LICENSE` or `NOTICE` file under `public/draco/`,
and the repo's own licence for the project is not stated in this chapter's
sources. Whether that is a compliance problem is **not stated** in the repo; it
is recorded here as an open item, not settled.

### 2.6 The three files the owner wrote

`og.png`, the résumé and `robots.txt` are all the owner's own work and
`ATTRIBUTION.md:54`–`58` says so in the "Other" table, with `©` for the résumé
and the card and "same terms as the project" for `robots.txt`. These are the
three files in `public/` whose licence the repo states without needing
evidence, because the author and the licensor are the same person.

### 2.7 The licence register, in one table

| File | Licence, exactly as the repo states it | Where | Evidence in the file itself |
| --- | --- | --- | --- |
| `models/hero.glb` | CC0 1.0 Universal | `ATTRIBUTION.md:10` | `asset.copyright` = `CC0 1.0 Universal`; `asset.extras.license` = the deed URL; `asset.generator` = `Carve Lanternhill Cast` |
| `models/guardian.glb` | MIT | `ATTRIBUTION.md:11` | none — `asset.copyright` absent |
| `models/car.glb` | MIT | `ATTRIBUTION.md:12` | none — `asset.copyright` absent |
| `audio/*.wav` (10) | "released under the same terms as the project" | `ATTRIBUTION.md:26` | none — no RIFF metadata |
| `draco/*` (4) | Apache License 2.0 (upstream Draco) | `ATTRIBUTION.md:48` | none — no header, no version |
| `Prathamesh_Kulkarni_Resume.pdf` | © Prathamesh Kulkarni — all rights reserved | `ATTRIBUTION.md:56` | PDF `author: Prathamesh Kulkarni` |
| `og.png` | © Prathamesh Kulkarni — same terms as the project | `ATTRIBUTION.md:57` | none — but `scripts/make-og.py` regenerates it |
| `robots.txt` | same terms as the project | `ATTRIBUTION.md:58` | none — 98 bytes of hand-written text |

---

## 3. The models, measured

### 3.1 Method

A `.glb` is a 12-byte header (`glTF`, version, total length) followed by
chunks, each a 4-byte length, a 4-byte type and a payload; the first chunk is
the JSON scene description and the second is the binary buffer. A throwaway
Python script read the JSON chunk of each of the three files with
`struct.unpack` and counted, from the JSON alone:

- **triangles** — for every primitive with `mode` 4 (TRIANGLES), the `count` of
  its `indices` accessor divided by 3, or of its `POSITION` accessor when the
  primitive is not indexed;
- **vertices** — the `count` of the `POSITION` accessor, summed over primitives;
- **nodes / meshes / primitives / skins / joints / materials / textures /
  images** — the length of the corresponding top-level array;
- **animation clips** — the names in `animations[]`, with each clip's duration
  taken as the largest `max` of its sampler input accessors;
- **Draco** — whether `KHR_draco_mesh_compression` appears in `extensionsUsed`
  and on each primitive.

This works on the Draco file because the accessor `count`s stay in the JSON when
the vertex data is compressed — the geometry moves into the extension, the
counts do not. The script is not part of the repository (it was written for
this chapter and lives outside it); everything it printed is repeated below so
the numbers can be re-derived from the files with any glTF reader.

### 3.2 `hero.glb`

| | |
| --- | --- |
| File size | 610,692 bytes |
| JSON chunk / binary chunk | 48,372 / 562,292 bytes |
| **Triangles** | **4,648** |
| **Vertices** | **9,908** |
| Nodes | 21 |
| Meshes / primitives | 1 / 1 — mesh name `Archaeologist` |
| Skins / joints | 1 / 20 |
| **Animation clips** | **10**: `Idle` 3.20 s, `Walk` 1.00 s, `Run` 0.64 s, `Jump` 1.04 s, `Wave` 2.00 s, `Talk` 3.60 s, `Brush` 1.60 s, `LookFar` 3.60 s, `Hit` 0.56 s, `Death` 1.40 s |
| Materials | **1** — `Enamel` |
| Textures / images | **0 / 0** |
| Draco | **no** — `extensionsUsed` is absent |
| Vertex attributes | `POSITION`, `NORMAL`, `COLOR_0`, `JOINTS_0`, `WEIGHTS_0` |
| Bytes per triangle | 131.39 |

Every clip carries 22 channels and 22 samplers, targeting 20 nodes — in `Idle`
that is 20 rotation channels and 2 translation channels. The
buffer splits as **385,856 bytes of mesh data (68.6%)** and **176,436 bytes of
animation sampler data (31.4%)** of the 562,292-byte binary chunk — so ten clips
on a 20-joint rig are a third of the file, and the model would be two-thirds the
size with no animation at all.

`ATTRIBUTION.md:10` lists the ten clip names and they match the file exactly.

### 3.3 `guardian.glb`

| | |
| --- | --- |
| File size | 463,988 bytes |
| JSON chunk / binary chunk | 82,704 / 381,256 bytes |
| **Triangles** | **3,237** |
| **Vertices** | **7,214** |
| Nodes | 74 |
| Meshes / primitives | 14 / 19 |
| Skins / joints | **2** / **86** |
| **Animation clips** | **14** — see below |
| Materials | **3** — `Grey`, `Main`, `Black` |
| Textures / images | **0 / 0** |
| Draco | **no** — `extensionsUsed` is absent |
| Bytes per triangle | 143.34 |

The clip names in the file, with durations:

| Clip | Duration | Channels |
| --- | --- | --- |
| `Dance` | 3.333 s | 12 |
| `Death` | 0.958 s | 18 |
| `Idle` | 3.333 s | 7 |
| `Jump` | 0.708 s | 18 |
| `No` | 1.667 s | 7 |
| `Punch` | 0.833 s | 15 |
| `Running` | 0.958 s | 18 |
| `Sitting` | 0.417 s | 10 |
| `Standing` | 0.417 s | 10 |
| `ThumbsUp` | 1.583 s | 15 |
| `Walking` | 0.958 s | 20 |
| `WalkJump` | 0.833 s | 18 |
| **`Wave`** | 1.833 s | 18 |
| **`Yes`** | 1.667 s | 7 |

**A discrepancy to flag.** `ATTRIBUTION.md:11` lists **twelve** clips for this
file — `Dance`, `Death`, `Idle`, `Jump`, `No`, `Punch`, `Running`, `Sitting`,
`Standing`, `ThumbsUp`, `Walking`, `WalkJump`. The file has **fourteen**: the
row omits **`Wave`** and **`Yes`**. `Wave` is not a decorative omission — it is
the clip the game actually plays: `src/ui/interaction.js:52` calls
`setGuideClip(activeGuide, "Wave")` when a station opens, and
`src/ui/interaction.js:66` returns the guide to `Idle`. So the attribution row
understates the file in a way that would mislead anyone auditing which clips are
in use.

Also worth knowing: the rig carries **two skins and 86 joints**, not one. The
code that clones it works on `gltf.scene` as a whole
(`src/world/props.js:19`, `cloneSkinned`) and the comment at
`src/world/props.js:33`–`34` says "the skinned bounding box of this rig reads
far too large … the armature carries a 100x scale internally", which is why the
scale is the fixed `0.82` at `src/world/props.js:35` rather than a fit.

The three materials are all used by the code: `Main` is recoloured per station
at `src/world/props.js:25`–`30` (cloned first, then `color`, `emissive`,
`emissiveIntensity 0.35`), `Black` becomes the glowing eyes at
`src/world/props.js:41`–`46` (`color 0x1a1206`, `emissive 0xfff0c4`, intensity
**1.5**), and `Grey` is never touched — it keeps whatever the glb gives it.

### 3.4 `car.glb`

| | |
| --- | --- |
| File size | 1,681,572 bytes |
| JSON chunk / binary chunk | 54,820 / 1,626,724 bytes |
| **Triangles** | **358,788** |
| **Vertices** | **337,068** |
| Nodes | 58 |
| Meshes / primitives | 51 / 51 |
| Skins / joints | 0 / 0 |
| **Animation clips** | **0** |
| Materials | **17** — `Leather_red`, `Taillight_Glass`, `plastic_gray`, `metal_gray`, `Projector_Glass`, `Turn_Signal_LED`, `Leather`, `Interior_dark`, `Tires`, `Glass_Gray`, `metal_chrome`, `Carpet`, `Carbon_Fiber`, `Interior_light`, `Body_Color`, `_0098_DodgerBlue`, `Ferrari_Yellow` |
| Textures / images | **0 / 0** |
| **Draco** | **yes** — `KHR_draco_mesh_compression` in both `extensionsUsed` and `extensionsRequired`, on **51 of 51** primitives |
| Bytes per triangle | **4.69** |

This is the whole story of the folder in one row. `car.glb` is **97.85%** of the
triangles in `public/models/` (358,788 of 366,673) and it costs **4.69 bytes per
triangle** where the hero costs 131.39 and the guardian 143.34 — a factor of
**28× to 31×**. Draco is why: it is the only compressed model in the repo, and
`extensionsRequired` means the file cannot be read at all without the decoder
under `public/draco/`.

The four wheels the driving code needs are there: the node names are
`wheel_rr`, `wheel_rl`, `wheel_fl`, `wheel_fr`, which is exactly the regex at
`src/game/car.js:240` — `/^wheel_(fl|fr|rl|rr)$/`. `src/game/car.js:221` scales
the model so its longest horizontal axis is **4.2** units, `:223` rotates it
`Math.PI` because "the model faces -z, our car faces +z", and `:230` drops it so
the wheels sit 0.45 above the group origin. The placeholder mesh it replaces is
hidden at `src/game/car.js:243`–`245`.

### 3.5 The three side by side

| | `hero.glb` | `guardian.glb` | `car.glb` | total |
| --- | --- | --- | --- | --- |
| Bytes | 610,692 | 463,988 | 1,681,572 | **2,756,252** |
| Triangles | 4,648 | 3,237 | 358,788 | **366,673** |
| Vertices | 9,908 | 7,214 | 337,068 | **354,190** |
| Nodes | 21 | 74 | 58 | 153 |
| Meshes | 1 | 14 | 51 | 66 |
| Skins / joints | 1 / 20 | 2 / 86 | 0 / 0 | 3 / 106 |
| Clips | 10 | 14 | 0 | **24** |
| Materials | 1 | 3 | 17 | 21 |
| Textures / images | 0 / 0 | 0 / 0 | 0 / 0 | **0 / 0** |
| Draco | no | no | yes | — |
| Bytes per triangle | 131.39 | 143.34 | 4.69 | 7.52 |
| Share of model triangles | 1.27% | 0.88% | **97.85%** | 100% |
| Share of model bytes | 22.16% | 16.83% | **61.01%** | 100% |

The zero textures column is the file-level confirmation of the third rule in
Volume 5 Chapter 1 (`docs/volumes/v5-1-palette-materials-and-lighting.md`, §11):
no image file ever becomes a texture. The three glbs hold **0 images and 0
textures between them**, so there is no `TextureLoader` to find. Every surface
in the scene is a `MeshStandardMaterial` over either a vertex colour or a
canvas-drawn map.

### 3.6 What the loading code looks for in the file

Three branches in `src/game/hero.js` probe the glb for nodes by name, and **none
of the names exist in `hero.glb`** — the node list is 21 entries: `Hips`,
`Spine`, `Chest`, `Neck`, `Head`, `Cape`, `RightArm`, `RightForeArm`,
`RightHand`, `RightGrip`, `RightUpLeg`, `RightLeg`, `RightFoot`, `LeftArm`,
`LeftForeArm`, `LeftHand`, `LeftGrip`, `LeftUpLeg`, `LeftLeg`, `LeftFoot`,
`Archaeologist`.

| Code | Looks for | Present in `hero.glb`? | Effect |
| --- | --- | --- | --- |
| `src/game/hero.js:86` | `vanguard_visor` | **no** | `visor` is `null`, so `facesPlusZ` keeps its default `true` (`:87`) and the `Math.PI` turn at `:100` never runs. The model's facing is decided by its own geometry, not by the probe. |
| `src/game/hero.js:112`–`120` | `1H_Sword`, `1H_Sword_Offhand`, `2H_Sword`, `Badge_Shield`, `Rectangle_Shield`, `Round_Shield`, `Spike_Shield` | **no**, none of the seven | the hide loop at `:121`–`122` matches nothing. The hero ships no weapons to hide. |
| `src/game/hero.js:127` | `Rogue_Cape` or `Knight_Cape` | **no** — the file has a node called `Cape`, and it carries no mesh | `cape` is `undefined`, so the GPU cape shader at `:128`–`154` is never installed. The one mesh in the file (`Archaeologist`) renders with its stock `Enamel` material. |
| `src/game/hero.js:160` | `RightHand` | **yes** | the torch is parented to the hand bone, so it swings with the arm. |
| `src/game/car.js:240` | `wheel_fl` / `wheel_fr` / `wheel_rl` / `wheel_rr` | **yes**, all four | the wheels spin. |
| `src/world/props.js:25` | material `Main` | **yes** | the guardian is tinted to its station colour. |
| `src/world/props.js:41` | material `Black` | **yes** | the guardian's eyes glow. |

The pattern is clear and it is worth stating as a rule for this chapter: **a
name lookup against a glb fails silently.** `getObjectByName` returns
`undefined` and the code carries on; nothing logs, nothing warns, and the model
still loads. Three lookups in `hero.js` are dead for the shipped file and have
been since the model was replaced — the KayKit comments at `:11` and `:110` are
the residue of the model that used to satisfy them. Anyone changing
`public/models/hero.glb` should check those three names first, and anyone
wondering why the hero's cape does not wave now has the answer.

---

## 4. The budgets

### 4.1 The one budget the repo enforces

There is exactly one enforced number, and it is on the JavaScript bundle, not on
any asset under `public/`.

**`scripts/check-budget.mjs:28`** — `export const JS_GZIP_BUDGET_BYTES = 1_000_000;`,
described at `:22` as "the budget, in bytes of gzip output for ALL .js files
under `dist/assets`". The gzip level is fixed at `GZIP_LEVEL = 6` (`:32`)
because that is the level Vite prints.

**`docs/perf.md:201`** — "**Budget**: **1,000,000 bytes** of gzip output for all
`.js` under `dist/assets`", in the §6 table "The enforced budget: download
size". `docs/perf.md:236`–`238` says the two are kept in sync by test:
`test/budget.test.js:62`–`72` asserts `JS_GZIP_BUDGET_BYTES === 1_000_000` and
that `docs/perf.md` contains the string `1,000,000`.

**Do the two agree?** Yes, on the budget: both say 1,000,000 bytes of gzip for
all `.js` under `dist/assets`, at gzip level 6, and a test enforces it.

**They disagree on today's number, and both are now stale.** Both files were
apparently written the same day and both are now behind the tree:

| Source | States | What it is |
| --- | --- | --- |
| `scripts/check-budget.mjs:23`–`24` | "Set from the measured build on 2027-01-02: **960,618 bytes** (960.62 kB) for `dist/assets/index-*.js`" | the *before* number |
| `docs/perf.md:202` | "Measured today (2027-01-02, Node 20, Vite 5.4.21): **960,816 bytes = 960.82 kB**" | the *after* number |
| `docs/perf.md:206`–`209` | "The number before this change was 960,618 bytes (960.62 kB) … the accessibility work in M4 … added **198 bytes** of gzip" | explains the 198-byte step |
| `test/budget.test.js:55` | `assert.equal(formatBytes(960618), "960.62 kB")` | a formatting test that hard-codes the old number as its input — it does **not** assert the bundle size |

So the script's comment was not updated when the doc's table was; 960,618 and
960,816 differ by exactly the 198 bytes `docs/perf.md:206`–`209` describes. The
budget itself is unaffected — only the comment is stale.

### 4.2 The build, measured today

Run in this order, on 2027-01-02, Node v20.20.2, npm 10.8.2, Vite 5.4.21,
three 0.170.0 (`npm install` from `package-lock.json`, then):

```bash
npm run build && npm run check:budget
```

`npm run build` printed:

```
dist/index.html                    16.24 kB │ gzip:   4.92 kB
dist/assets/index-Cb1q1u-c.css     18.71 kB │ gzip:   4.49 kB
dist/assets/index-CLcvzKXK.js   2,817.22 kB │ gzip: 969.91 kB
```

`npm run check:budget` printed:

```
Performance budget — JS download size (gzip)
  index-CLcvzKXK.js  2817.30 kB raw → 969.91 kB gzip
  total gzip: 969.91 kB of 1000.00 kB budget (30.09 kB headroom)

OK  the bundle is inside the budget (see docs/perf.md)
```

and re-measuring the one chunk directly with `zlib.gzipSync(buf, { level: 6 })`
gives **2,817,303 bytes raw → 969,906 bytes gzip**. (The script prints
2,817.30 kB where Vite's own report says 2,817.22 kB for the same file; the gzip
figures agree to the byte at 969.91 kB, and the gzip figure is the one the
budget is on.)

| | bytes | kB |
| --- | --- | --- |
| Raw JS (`dist/assets/index-CLcvzKXK.js`) | 2,817,303 | 2,817.30 |
| **Gzip, level 6** | **969,906** | **969.91** |
| Budget | 1,000,000 | 1,000.00 |
| **Headroom** | **30,094** | **30.09** |

**The gap to flag.** `docs/perf.md:202` records 960,816 bytes as the measured
build; this build is **969,906** — **9,090 bytes larger** — on the same date,
with the same Node major, the same Vite and the same three version. The repo
states no reason for the difference: whether the branch tip moved after that
line was written, or the measurement environment differed, is **not stated**.
The budget still passes with 30,094 bytes to spare, but the doc's "measured
today" line no longer matches a build of the branch it is on.

The headroom is the number that matters for anyone adding an asset: **30,094
bytes of gzip is what is left** before `check:budget` fails a pull request. For
scale, `docs/perf.md:251`–`254` notes each `postprocessing/` pass is 10–30 kB
gzipped, so there is room for roughly one more three.js example module.

### 4.3 What is not budgeted

Everything in `public/`. The check reads `dist/assets/*.js` only
(`scripts/check-budget.mjs:40`–`51`), so:

| Thing | Budget in the repo |
| --- | --- |
| `public/` total bytes (5,698,738) | **not budgeted** |
| any single `.glb` | **not budgeted** |
| triangle count, per model or total | **not budgeted** — a grep for "triangle" across `docs/`, `ARCHITECTURE.md` and `README.md` returns only the plan-queue line that names this chapter (`docs/plan-queue.md:80`) |
| vertex count | **not budgeted** |
| animation clip count | **not budgeted** |
| texture / image count | **not budgeted** — held at 0 by convention (Volume 5 Chapter 1, §11), not by a test |
| draw calls | **not budgeted** |
| audio bytes | **not budgeted** |
| the Draco folder (1,717,701) | **not budgeted** |
| number of files under `public/` | only a floor: `test/content.test.js:46` asserts at least **15**; there are 20 |
| frame time | budgeted at **16.6 ms p99** (`docs/perf.md:20`, `:180`), but measured **by hand** on real hardware — `docs/perf.md:9` says the protocol is "by hand, not by CI" |
| gzipped size of a non-JS asset | **not budgeted** |

`docs/perf.md:52`–`55` states the consequence in as many words: "a change that
adds geometry, a texture or a sound does not [need a frame-time measurement] —
those are bounded by the download budget in §6." The download budget in §6 is
the JS gzip budget, which does not count `public/`. So the doc's argument has a
hole in it: **an asset added under `public/` is bounded by nothing at all in
this repo.** That is the most useful thing this chapter can say about budgets.

### 4.4 Asset, today's number, budget, headroom

| Asset | Today's number | Budget | Headroom |
| --- | --- | --- | --- |
| `dist/assets/*.js` gzip | **969,906 bytes** | **1,000,000 bytes** (`scripts/check-budget.mjs:28`, `docs/perf.md:201`) | **30,094 bytes (3.0%)** |
| `dist/assets/*.js` raw | 2,817,303 bytes | none | — |
| `dist/` total | 8,551,357 bytes | none | — |
| `public/` total | 5,698,738 bytes | none | — |
| `public/models/` | 2,756,252 bytes | none | — |
| `hero.glb` | 610,692 bytes / 4,648 tris / 9,908 verts / 10 clips | none | — |
| `guardian.glb` | 463,988 bytes / 3,237 tris / 7,214 verts / 14 clips | none | — |
| `car.glb` | 1,681,572 bytes / 358,788 tris / 337,068 verts / 0 clips | none | — |
| all three models | 366,673 triangles, 354,190 vertices | none | — |
| `public/audio/` | 1,079,126 bytes, 10 files | none | — |
| `public/draco/` | 1,717,701 bytes, 4 files | none | — |
| `og.png` | 106,803 bytes, 1200×630 | 1200×630 and >20,000 bytes, asserted by `test/seo.test.js:71`–`80` | — |
| `robots.txt` | 98 bytes | must allow all, block nothing, name the sitemap (`test/seo.test.js:107`–`112`) | — |
| textures in the three glbs | 0 | 0, by convention (Volume 5 Chapter 1, §11) | — |
| frame time, p99 | not measured in this chapter | 16.6 ms (`docs/perf.md:20`), measured by hand | — |

Where a budget cell says "none", the correct reading is **not budgeted**: no
script, test or doc in the repository sets a ceiling on it.

---

## 5. The sixty-second model checklist

Run this before opening a pull request that adds or replaces a file in
`public/models/`. It is written to be genuinely sixty seconds of work: two
commands, one small script, and five things to look at in the diff.

**1. Licence recorded, with the evidence.** Add a row to the Models table in
`ATTRIBUTION.md` (`ATTRIBUTION.md:8`–`12`): file, what it is, source, licence.
If the file carries a licence, quote what it says — that is what the hero row
does. If the licence is not CC0 or MIT, say so in the row (`ATTRIBUTION.md:64`).
If the file carries no licence field, say that too rather than implying the
metadata proves it.

**2. Read the file's own metadata.** One command, no dependencies beyond Node:

```bash
node -e 'const fs=require("fs");const b=fs.readFileSync("public/models/NEW.glb");
const n=b.readUInt32LE(12);console.log(JSON.stringify(JSON.parse(b.subarray(20,20+n).toString()),null,1))' \
  | head -40
```

Check `asset.generator`, `asset.copyright`, `asset.extras`, `extensionsUsed`.

**3. Size and triangle count.** The same JSON gives both — sum
`accessors[primitive.indices].count / 3` over `meshes[].primitives[]`, and
`accessors[primitive.attributes.POSITION].count` for vertices. Write the numbers
into the pull request. There is **no budget to compare them against** (§4.3), so
the reviewer is the budget: compare against the table in §3.5 — 4,648 / 3,237 /
358,788 triangles today — and justify anything that is a large fraction of the
car.

**4. Draco.** If the model is over roughly 100,000 triangles, compress it and add
`KHR_draco_mesh_compression` to `extensionsUsed` **and** `extensionsRequired`.
That is what `car.glb` does (51 of 51 primitives) and it is the difference
between 4.69 and 131.39 bytes per triangle. If it is small, leave it
uncompressed — the hero at 4,648 triangles is not worth compressing, and every
Draco model depends on `public/draco/` being present.

**5. Clip names.** List the animations and check the code can bind them.
`src/game/hero.js:12`–`19` is the alias table for the hero (`Idle`, `Walk`,
`Run`, `Jump`, `Talk`, `LookFar`, with `Walking_A`/`Running_A`/`Jump_Idle`/
`Jump_Start` accepted as alternates); `src/world/props.js:85`–`86` binds every
guardian clip by its own name, and `src/ui/interaction.js:52`/`:66` needs `Wave`
and `Idle` by those exact names. If you change the hero's clips, update the
alias table and `ATTRIBUTION.md:10` together.

**6. Scale and orientation.** Decide in code, not in the file: the hero is fitted
to **1.85** units tall from its own bounding box (`src/game/hero.js:95`–`98`),
the car is fitted to **4.2** units across and turned `Math.PI`
(`src/game/car.js:221`, `:223`), the guardian uses a fixed **0.82** because its
armature carries a 100× scale (`src/world/props.js:33`–`35`). If the new model
faces the wrong way, fix it with a `rotation.y`, as the car does — do not expect
a name probe to do it.

**7. Node and material names the code will look for.** Any `getObjectByName` or
`material.name ===` against the new file is a silent no-op if it misses (§3.6).
For a hero replacement, check `RightHand` (exists) and the three dead lookups —
`vanguard_visor`, the seven weapon names, `Rogue_Cape`/`Knight_Cape` — and either
add the nodes or delete the branches. For a guardian replacement, check materials
`Main` and `Black`. For a car replacement, check `/^wheel_(fl|fr|rl|rr)$/`.

**8. No textures.** The three glbs hold 0 images. If the new one has images, say
why in the pull request — it would be the first `TextureLoader`-free violation of
Volume 5 Chapter 1's third rule, and the `public/` bytes are unbudgeted.

**9. Run the checks.** Three commands, none of them the browser test:

```bash
npm test              # unit suite; test/content.test.js fails if ATTRIBUTION.md has no row
npm run build         # writes dist/, and dist/ must contain the new file
npm run check:budget  # the 1,000,000-byte gzip budget; must still say OK
```

`npm test` is the one that catches a missing attribution row
(`test/content.test.js:50`–`59`). `npm run check:budget` will **not** notice the
new model — it only reads `dist/assets/*.js` — so it is a regression check on the
bundle, not a check on the asset. `npm run test:browser` is the slow headless
smoke test (`scripts/smoke.browser.test.js`, which maps `.glb` to
`model/gltf-binary` at line 34 and `.wav` to `audio/wav` at line 40); CI runs it
(`.github/workflows/test.yml:55`–`56`), and a contributor on a laptop may skip
it if the model loads in `npm run dev`.

**10. Confirm it landed in `dist/`.** `ls dist/models/` should list the new file
at the same byte count. Vite copies `public/` verbatim; a file that is not in
`dist/` was never in `public/`.

---

## 6. How an asset gets in

### 6.1 The path, end to end

1. **The file goes under `public/models/`** (or `public/audio/`). Not `src/`, not
   `assets/` — `public/` is the only directory Vite copies verbatim
   (`vite.config.js:24`–`28` sets no `publicDir`, so the default `public` is
   used), and it is the only directory `test/content.test.js:33`–`35` walks.
2. **A row goes in `ATTRIBUTION.md`**, in the Models or Audio section, with file,
   what it is, source and licence (`ATTRIBUTION.md:60`–`64`). Without the row
   `npm test` fails.
3. **The loader line goes in the module that owns the thing.** The hero is
   loaded at `src/game/hero.js:80`, the guardians at `src/world/props.js:16`, the
   car at `src/game/car.js:214`, and every wav through the one list at
   `src/audio.js:23`–`34`. Each takes `assetBase` as a dependency rather than
   importing it, so the path is always `` `${assetBase}…` ``.
4. **If it is Draco-compressed**, nothing else is needed: the shared decoder is
   already attached (`src/main.js:11`–`15`) and the path is already set
   (`src/main.js:13`).
5. **The fit code goes with the load.** Every model is scaled, turned and dropped
   by hand in its `onLoad` (§5 item 6) — there is no convention that makes this
   automatic.
6. **If it needs a name the code does not have**, add the node to the model or
   change the lookup; do not assume the lookup is optional. It fails silently
   (§3.6).
7. **Run the checks** in §5 item 9.

### 6.2 What else has to be updated

| File | What changes | Enforced by |
| --- | --- | --- |
| `ATTRIBUTION.md` | a row in the right section: file, what, source, licence | `test/content.test.js:50`–`59` |
| `docs/perf.md` | **nothing, today.** The §6 budget is on JS gzip only (`docs/perf.md:201`). A change in `public/` does not move it. If the bundle grew because of a new import, the "measured today" row at `docs/perf.md:202` should be re-measured | `test/budget.test.js:62`–`72` (the budget number only) |
| `scripts/check-budget.mjs` | only if the budget itself is raised: `JS_GZIP_BUDGET_BYTES` at `:28`, and the comment at `:22`–`27` which currently still says 960,618 | — |
| `docs/backlog.md` | if the asset fixes or creates an open item | — |
| `scripts/make-og.py` | only for `og.png` — it is the one asset with a generator, and its output path is `scripts/make-og.py:108` | `test/seo.test.js:71`–`80` |
| `docs/volumes/v5-2-the-asset-pipeline.md` | this chapter's inventory and tables, if the file is significant | — |

### 6.3 What a reviewer checks

1. **The licence is stated, and the evidence with it.** A row that says "MIT"
   with nothing behind it is weaker than the hero's row; ask where the licence
   comes from.
2. **The numbers are in the pull request**, not just the file: bytes, triangles,
   vertices, clips. §3.5 is the comparison table.
3. **The fit is deliberate** — a scale and an orientation written in the module,
   not left to whatever the exporter produced.
4. **No new name lookups that miss.** Grep the diff for `getObjectByName` and
   `material.name`.
5. **The three commands pass**, and the file is in `dist/`.
6. **The bundle did not grow past the budget** — `npm run check:budget` says OK
   with the headroom printed.
7. **No new texture.** 0 images across the three glbs today; a first image is a
   decision, not a detail.
8. **`public/` did not quietly get much bigger.** There is no test for this, so
   the reviewer is the only check that exists: `du -sb public` before and after.

---

## 7. What the code does not settle

- **Who made the ten wavs, and how.** `ATTRIBUTION.md:25`–`26` says they were
  generated in this repository; no generator script exists under `scripts/` and
  the files carry no metadata. **not stated.**
- **The upstream Draco version.** `ATTRIBUTION.md:49`–`50` says it is not stated
  in the repository, and the files contain no version banner. **not stated.**
- **Whether `draco_encoder.js` is meant to ship.** It is 954,360 bytes — 16.75%
  of `public/` — and `DRACOLoader` never asks for it. Whether it is there for
  contributors to compress models or is an accidental copy of the whole upstream
  distribution: **not stated.**
- **Whether `public/` has, or should have, a byte budget.** No script, test or
  doc sets one. **not stated.**
- **Whether there is a triangle or vertex budget.** A grep for "triangle" over
  `docs/`, `ARCHITECTURE.md` and `README.md` finds only `docs/plan-queue.md:80`,
  the line that names this chapter. **not stated.**
- **Why `docs/perf.md:202`'s 960,816 bytes and this build's 969,906 bytes differ
  by 9,090 bytes**, on the same date and the same dependency versions.
  **not stated.**
- **Whether the "three.js Soldier, MIT" comment still needs fixing.** The note at
  `ATTRIBUTION.md:14`–`17` and the backlog item at `docs/backlog.md:6`–`9` both
  describe it as live; `src/game/hero.js:2`–`3` has already been corrected and no
  `Soldier` string remains in `src/`. Whether the two notes are stale or the
  intent was something else: **not stated.**
- **Whether the KayKit comments at `src/game/hero.js:11` and `:110` are stale or
  aspirational.** They describe a rig that is not the shipped one, and the three
  lookups they correspond to (`vanguard_visor`, the weapons, the cape) match
  nothing in `hero.glb`. Whether a KayKit hero is planned: **not stated.**
- **Whether `guardian.glb`'s two skins and 86 joints are intentional.** The file
  has two skins where one rig would be expected; the code clones the whole scene
  and does not care. Whether the second skin is dead weight: **not stated.**
- **The real-world origin of `guardian.glb` and `car.glb` beyond
  `ATTRIBUTION.md`'s "three.js examples".** Neither file has a copyright field;
  the repo gives no commit, URL or upstream path. **not stated.**
- **Whether Apache-2.0 compliance is satisfied** for the four Draco files with no
  `LICENSE` or `NOTICE` file beside them. Recorded here as an open question;
  **not stated** in the repo.
- **The frame-time cost of `car.glb`'s 358,788 triangles** — the number
  `docs/perf.md` §5's protocol exists to produce. It has not been measured in
  this chapter, and the repo records no measurement. **not stated.**
- **Any accessibility rule about assets.** `docs/accessibility.md` mentions no
  asset; the only related text is the `og:image:alt` strings at `index.html:30`
  and `:39`. **not stated.**

---

## 8. What this adds up to

Five sentences, each one checkable against a line above.

**The folder is small and lopsided.** 20 files, 5,698,738 bytes. Three models
are 48.37% of it, the Draco folder is 30.14%, ten wavs are 18.94%, and three
files the owner wrote are 2.55%. One model, `car.glb`, is 29.51% of the folder
and 97.85% of the triangles — compressed to 4.69 bytes per triangle against the
hero's 131.39.

**Licence is a register plus one file that proves itself.** `hero.glb` carries
`CC0 1.0 Universal` in `asset.copyright` with the deed URL in `asset.extras`;
`guardian.glb` and `car.glb` carry nothing and rest on `ATTRIBUTION.md:11`–`12`;
the wavs rest on `ATTRIBUTION.md:25`–`26`; the Draco files are Apache-2.0 with
no header and no stated version. Every file has a row and a licence, and
`test/content.test.js:50`–`59` enforces that much — and only that much.

**One budget is enforced, and it does not cover any asset.** `JS_GZIP_BUDGET_BYTES
= 1_000_000` (`scripts/check-budget.mjs:28`) matches `docs/perf.md:201` exactly,
is asserted equal by `test/budget.test.js:62`–`72`, and runs in CI at
`.github/workflows/test.yml:49`–`50`. It reads `dist/assets/*.js` and nothing
else. Today's build is 969,906 bytes gzipped — 30,094 bytes of headroom — and
9,090 bytes heavier than the number `docs/perf.md:202` records.

**Everything under `public/` is unbudgeted, and the doc argues as if it were
not.** `docs/perf.md:52`–`55` says a new geometry, texture or sound is "bounded
by the download budget in §6"; §6 is the JS gzip budget, which does not count
`public/`. So the honest statement is: a new `.glb` is bounded by the reviewer
and by nothing else.

**And the loading code is more forgiving than it should be.** Three
`getObjectByName` lookups in `src/game/hero.js` — `vanguard_visor` at `:86`, the
seven weapon names at `:112`–`120`, `Rogue_Cape`/`Knight_Cape` at `:127` — match
nothing in the shipped `hero.glb`, and they fail silently. That is the single
most useful thing to know before touching `public/models/`, and it is what the
sixty-second checklist in §5 is for.
