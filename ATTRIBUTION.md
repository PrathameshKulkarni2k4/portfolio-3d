# Attribution

Every file under `public/`, with its source and licence. `public/` is copied
verbatim into `dist/` by Vite, so everything here ships to users.

## Models — `public/models/`

| File | What it is | Source | Licence |
| --- | --- | --- | --- |
| `hero.glb` | The player character — the archaeologist rig, with clips `Idle`, `Walk`, `Run`, `Jump`, `Wave`, `Talk`, `Brush`, `LookFar`, `Hit`, `Death` | Carve Lanternhill, "Cast" character (the glb's own `asset.generator` reads `Carve Lanternhill Cast`) | **CC0 1.0 Universal** — the glb's `asset.copyright` field reads `CC0 1.0 Universal` and its extras link <https://creativecommons.org/publicdomain/zero/1.0/> |
| `guardian.glb` | The four station guardians — skinned clones of the RobotExpressive rig (clips `Dance`, `Death`, `Idle`, `Jump`, `No`, `Punch`, `Running`, `Sitting`, `Standing`, `ThumbsUp`, `Walking`, `WalkJump`) | three.js examples — `RobotExpressive` | **MIT** |
| `car.glb` | The car the player drives | three.js examples — the Ferrari 458 model | **MIT** |

> Note: a comment in `src/game/hero.js` still describes the hero as "three.js
> Soldier, MIT". The file actually shipped is the Carve Lanternhill
> archaeologist, CC0 — the glb metadata is the authority here, and this table
> follows it. The comment is stale and is tracked in `docs/backlog.md`.

Both three.js example models are MIT because they are distributed as part of
the three.js repository, which is MIT licensed. `three` itself is a runtime
dependency (`package.json`), not a vendored asset.

## Audio — `public/audio/`

All ten files were **generated in this repository** — there is no third-party
audio in the project. They are released under the same terms as the project.

| File | Use |
| --- | --- |
| `wind.wav` | Ambience bed — wind |
| `rain.wav` | Ambience bed — rain (weather) |
| `thunder.wav` | Thunder crack on a lightning strike |
| `drone.wav` | Ambience bed — the low drone |
| `step1.wav`, `step2.wav`, `step3.wav` | Footstep variants |
| `splash1.wav`, `splash2.wav`, `splash3.wav` | Splash variants |

The remaining effects (blips, the engine, the torch, the powers) are
synthesised at runtime in `src/audio.js` with the WebAudio API and have no
asset file.

## Draco decoder — `public/draco/`

`draco_decoder.js`, `draco_decoder.wasm`, `draco_encoder.js`,
`draco_wasm_wrapper.js` are the decoder files `DRACOLoader` needs at runtime
(`src/main.js` sets the decoder path to `${ASSET_BASE}draco/`).

- Upstream project: **Draco**, Google's 3D geometry compression library.
- Licence: **Apache License 2.0** (upstream Draco).
- These files are copied unmodified from the upstream distribution; the exact
  upstream version is not stated in the repository.

## Other

| File | What it is | Licence |
| --- | --- | --- |
| `Prathamesh_Kulkarni_Resume.pdf` | The owner's own resume, linked from the Contact station (`STATIONS` in `src/config.js`) | © Prathamesh Kulkarni — all rights reserved |
| `og.png` | The 1200×630 share card for link previews (`og:image` in `index.html`). Drawn in this repository by `scripts/make-og.py` — no third-party image | © Prathamesh Kulkarni — same terms as the project |
| `robots.txt` | Written by hand for this site | same terms as the project |

## Install — `public/manifest.webmanifest` and `public/icons/`

| File | What it is | Licence |
| --- | --- | --- |
| `manifest.webmanifest` | The web app manifest: name, `display: standalone`, `orientation: portrait`, the game palette as `theme_color`/`background_color` and the three icons below. Written by hand for this site (M11) | same terms as the project |
| `icon-192.png` | The 192×192 home-screen icon: the amber lamp on the page background. Drawn in this repository by `scripts/make-icons.py` — no third-party image | © Prathamesh Kulkarni — same terms as the project |
| `icon-512.png` | The 512×512 icon, same glyph | © Prathamesh Kulkarni — same terms as the project |
| `icon-maskable-512.png` | The 512×512 maskable icon: the same glyph pulled in to 62% so an Android launcher can crop it to a circle without clipping the lamp | © Prathamesh Kulkarni — same terms as the project |

## Adding an asset

1. Put the file under `public/models/` or `public/audio/`.
2. Add a row to the matching table above: file, what it is, source, licence.
3. If the licence is not CC0 or MIT, say so explicitly in the row.
