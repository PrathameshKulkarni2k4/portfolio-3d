# Volume 5, Chapter 1 — Palette, materials and lighting

Every colour, material and light the game ships is written down here with the file
and line it comes from. Sections 1–5 are the palette: the values in `src/style.css`,
the contrast data, the 3D colour constants, and the colours the code computes rather
than fixes. Sections 6–13 are the materials and the lighting: every three.js material
the game builds, every `Light` object, the shadow pass, and the three rules those
numbers add up to.

Sources read: `src/style.css` (1474 lines), `index.html`, `src/ui/a11y.js`,
`test/a11y.test.js`, `docs/accessibility.md`, `src/core/engine.js`,
`src/core/stage.js`, `src/config.js`, `src/game/`, `src/ui/minimap.js`, `src/main.js`
and the fourteen files in `src/world/`. Anything the code does not settle is written
"not stated". Line numbers are from `volumes/end-to-end` at the commit this chapter
was written against. In the tables `bg` is `background`, `box` is `box-shadow`,
`border-t`/`border-b` are the directional borders, and a bare number after a colour
is its line.

Colour-related renderer settings (clear colour, fog colour and range, tone mapping,
exposure) are palette and are recorded in §3.1; material types, roughness, metalness,
emissive intensities, shadow technique and light types are §6–§12. Where a value
belongs to both (an `emissiveIntensity`, an `opacity`, a `blending` mode), it appears
in the palette tables only as the context for a colour.

## 1. The UI palette

### 1.1 The four custom properties, and how many colours there are

`:root` in `src/style.css` declares exactly four custom properties, lines 2–5, and there is no other `:root`
block in the file.

| property | value | line | what it is |
| --- | --- | --- | --- |
| `--bg` | **`#05060a`** | `style.css:2` | the page background; `body` reads it at line 16 |
| `--ink` | **`#f1f5f9`** | `style.css:3` | body text; `body` reads it at line 17 |
| `--muted` | **`#94a3b8`** | `style.css:4` | the dimmed text colour |
| `--accent` | **`#ffb347`** | `style.css:5` | the one accent: focus rings, links, the "Play" fill |

`--accent` is declared a second time inside `.panel` at `style.css:628` with the identical value; the
re-declaration changes nothing.

Counting every colour written literally in `src/style.css` outside comments: **86 distinct values** — **40**
hex, **45** `rgb()`/`rgba()`, **1** named keyword (`white`, lines 245 and 579) — in **141 occurrences** (76 hex,
63 `rgba`, 2 `white`), coming down to **48 distinct base colours** once alpha is ignored. No `hsl()`/`hsla()`
appears in the file and no bare `rgb()` without alpha. Six hex tokens are written in three-digit form — `#111`,
`#222`, `#555`, `#ccc`, `#ddd`, `#fff` — all six only in the print block; `white` and `#fff` (lines 1411, 1432)
are the same colour spelled two ways. The table below is grouped by UI surface in the `surface` column.

| surface | rule | lines | colours |
| --- | --- | --- | --- |
| page | `body` | 16–17 | `var(--bg)` bg 16 · `var(--ink)` color 17 |
| focus ring | `:focus-visible`, and the 3 px variant on `.start` and `.read-mode` controls | 47–49, 63 | `var(--accent)` outline 47, 63 · `rgba(5, 6, 10, 0.9)` box 49 |
| HUD | `.brand`, `.brand span` | 82, 85 | `var(--ink)` color 82 · `var(--accent)` color 85 |
| HUD | `.hint` | 98–100 | `var(--muted)` color 98 · `rgba(5, 6, 10, 0.6)` bg 99 · `rgba(255, 255, 255, 0.08)` border 100 |
| HUD | `.prompt` | 113–118 | `rgba(15, 17, 26, 0.85)` bg 113 · `rgba(255, 179, 71, 0.5)` border 114 · `#dcfce7` color 117 · `rgba(255, 179, 71, 0.3)` box 118 |
| HUD | stat readout `.stats`, `.stat span`, `.stat b` | 475, 485, 490 | `#ffd9a0` color 475 · `#4b6b58` color 485 · `#d1fae5` color 490 |
| HUD | health bar `.health`, `.health i` | 499, 507 | `rgba(255, 255, 255, 0.1)` bg 499 · `linear-gradient(90deg, #c2410c, #fbbf24)` bg 507 |
| HUD | `.objective` | 518–524 | `rgba(8, 14, 11, 0.72)` bg 518 · `rgba(255, 179, 71, 0.35)` border 519 · `#ffe4bd` color 524 |
| HUD | quest marker `.marker` | 955–959 | `#ffd166` color 955 · `rgba(0, 0, 0, 0.8)` text-shadow 959 |
| HUD | sentinel bar `.sentinel-bar`, `.sb-track`, `.sb-track i` | 992, 999, 1007 | `#ffb347` color 992 · `rgba(255, 255, 255, 0.12)` bg 999 · `linear-gradient(90deg, #ef4444, #ffb347)` bg 1007 |
| HUD | `.help-btn`, `:hover` | 845–847, 855 | `rgba(255, 255, 255, 0.2)` border 845 · `rgba(10, 12, 18, 0.7)` bg 846 · `#ffd9a0` color 847 · `var(--accent)` border 855 |
| minimap | `#minimap-wrap` | 273–275 | `rgba(255, 255, 255, 0.14)` border 273 · `rgba(0, 0, 0, 0.55)` box 274 · `rgba(8, 10, 18, 0.75)` bg 275 |
| minimap | `.minimap-n` | 293 | `#94a3b8` color 293 |
| start screen | `.start` | 194 | `radial-gradient(circle at 50% 40%, #2a1a12, #0a0705 70%)` bg 194 |
| start screen | `.eyebrow`, `.start .sub`, `.start .small` | 218, 229, 261 | `var(--muted)` color 218 · `#94a3b8` color 229, 261 |
| start screen | `#start-btn`, `:hover` | 244–247, 250 | `#b45309` bg 244 · `white` color 245 · `rgba(34, 197, 94, 0.45)` box 247 · `#92400e` bg 250 |
| loader | `.loader` | 316 | `radial-gradient(circle at 50% 40%, #2a1a12, #0a0705 70%)` bg 316 |
| loader | `.loader-title`, `.loader-text` | 332, 352 | `#ffd9a0` color 332, 352 |
| loader | `.loader-mask` | 338 | `drop-shadow(0 0 28px rgba(34, 197, 94, 0.35))` filter 338 |
| loader | `.loader-bar`, `.loader-bar span` | 359, 367 | `rgba(255, 255, 255, 0.08)` bg 359 · `linear-gradient(90deg, #c2410c, #fbbf24)` bg 367 |
| station panel | `.panel` | 130–136 | `rgba(10, 12, 20, 0.92)` bg 130 · `rgba(255, 255, 255, 0.12)` border 131 · `rgba(0, 0, 0, 0.6)` box 136 |
| station panel | `.panel`, second rule | 628–633 | `#ffb347` `--accent` 628 · `rgba(255, 255, 255, 0.14)` border 629 · `rgba(0, 0, 0, 0.4)` box 631 · `var(--accent)` box 632 · `rgba(0, 0, 0, 0.6)` box 633 |
| station panel | `.panel p`, `.panel ul` | 145, 157 | `#cbd5e1` color 145, 157 |
| station panel | `.panel a`, `.panel-guide`, `.link-row a`, `.stat-card b`, `.project-name i` | 151, 664, 683, 724, 761, 829 | `var(--accent)` color — every accent line inside a panel |
| station panel | `#panel-close`, `:hover` | 167, 172 | `var(--muted)` color 167 · `var(--ink)` color 172 |
| station panel | `.emblem` | 653–655 | `#03110a` color 653 · `var(--accent)` bg 654 · `var(--accent)` box 655 |
| station panel | `.panel .lead`, `.cta.ghost` | 700, 811 | `#e6f2ec` color 700, 811 |
| station panel | `.pill` | 181–183 | `rgba(34, 197, 94, 0.14)` bg 181 · `rgba(255, 179, 71, 0.35)` border 182 · `#ffe4bd` color 183 |
| station panel | `.stat-card`, `.project-card` | 717–718, 740–741 | `rgba(255, 255, 255, 0.08)` border 717, 740 · `rgba(255, 255, 255, 0.03)` bg 718, 741 |
| station panel | `.stat-card span`, `.group-label`, `.travel-hint` | 732, 779, 1060 | `#7d8c85` color 732, 779, 1060 |
| station panel | `.project-card:hover` | 747–748 | `var(--accent)` border 747 · `rgba(255, 255, 255, 0.06)` bg 748 |
| station panel | `.project-name` | 756 | `#f1f7f4` color 756 |
| station panel | `.project-desc`, `.help-lead`, `.start-links` | 769, 882, 928 | `#9fb3aa` color 769, 882, 928 |
| station panel | `.cta`, `.cta.ghost` border | 801–806, 812 | `var(--accent)` bg 801 · `#04110b` color 802 · `var(--accent)` box 806 · `rgba(255, 255, 255, 0.18)` border 812 |
| help | `.help` | 869–872 | `rgba(255, 255, 255, 0.1)` border 869 · `rgba(10, 12, 18, 0.92)` bg 870 · `#e9eef2` color 872 |
| help | `.help-row kbd`, `.help-row span` | 904, 908 | `var(--accent)` color 904 · `#c9d4d0` color 908 |
| help | `#help-close` | 918–920 | `rgba(255, 255, 255, 0.15)` border 918 · `#e9eef2` color 920 |
| help | `.start-links a`, `.start-links span` | 932, 942 | `var(--accent)` color 932 · `#5b6b64` color 942 |
| fast travel | `.travel` | 1021–1024 | `rgba(255, 255, 255, 0.1)` border 1021 · `rgba(10, 12, 18, 0.94)` bg 1022 · `#e9eef2` color 1024 |
| fast travel | `.travel-list button`, `:hover` | 1042–1044, 1051 | `rgba(255, 255, 255, 0.1)` border 1042 · `rgba(255, 255, 255, 0.03)` bg 1043 · `#e9eef2` color 1044 · `var(--accent)` border 1051 |
| photo mode | `.photo-hint`, `.reset-progress`, `:hover` | 1078, 1086–1088, 1094 | `rgba(255, 255, 255, 0.6)` color 1078 · `rgba(255, 255, 255, 0.18)` border 1086 · `#ffd9a0` color 1088 · `var(--accent)` border 1094 |
| notes | `.note-panel` | 1107–1110 | `rgba(125, 211, 252, 0.35)` border 1107 · `rgba(8, 12, 18, 0.92)` bg 1108 · `#dbeafe` color 1110 |
| notes | `.note-panel b`, `.note-panel p` | 1121, 1128 | `#7dd3fc` color 1121 · `#b9c8d6` color 1128 |
| settings | `.settings`, `.setting`, `.setting input[type="range"]` | 1137, 1145, 1150 | `rgba(255, 255, 255, 0.08)` border-t 1137 · `#c9d4d0` color 1145 · `#ffb347` accent-color 1150 |
| touch buttons | `.stick` | 425–426 | `rgba(255, 179, 71, 0.35)` border 425 · `rgba(8, 14, 11, 0.55)` bg 426 |
| touch buttons | `.knob` | 440–441 | `rgba(255, 179, 71, 0.75)` bg 440 · `rgba(255, 179, 71, 0.5)` box 441 |
| touch buttons | `.act`, `:active` | 452–454, 461 | `rgba(255, 179, 71, 0.5)` border 452 · `rgba(8, 14, 11, 0.7)` bg 453 · `#ffe4bd` color 454 · `rgba(34, 197, 94, 0.35)` bg 461 |
| victory | `.victory` | 550 | `radial-gradient(circle at 50% 40%, rgba(42, 26, 18, 0.92), rgba(10, 7, 5, 0.96) 70%)` bg 550 |
| victory | `.victory-card p` | 565 | `#a7f3d0` color 565 |
| victory | `#victory-btn`, `:hover` | 578–579, 584 | `#b45309` bg 578 · `white` color 579 · `#15803d` bg 584 |
| read mode | `#read-btn`, `:hover` | 1177–1179, 1183 | `#4b3a28` border 1177 · `rgba(255, 179, 71, 0.08)` bg 1178 · `var(--accent)` color 1179 · `rgba(255, 179, 71, 0.16)` bg 1183 |
| read mode | `.read-mode` | 1192–1193 | `radial-gradient(circle at 50% 0%, #1b120c, var(--bg) 62%)` bg 1192 · `var(--ink)` color 1193 |
| read mode | `.read-bar`, `.read-project`, `.read-more-row`, `.read-facts > div` borders | 1211, 1275, 1324, 1350 | `rgba(148, 163, 184, 0.22)` 1211 · `0.18` 1275 · `0.16` 1324 · `0.1` 1350 |
| read mode | `.read-facts > div` bg | 1276 | `rgba(148, 163, 184, 0.05)` bg 1276 |
| read mode | `.read-actions button`, `:hover` | 1230–1232, 1240 | `rgba(148, 163, 184, 0.35)` border 1230 · `var(--ink)` color 1232 · `var(--accent)` border 1240 |
| read mode | `#read-play` | 1236–1237 | `var(--accent)` bg 1236 · `#1b120c` color 1237 |
| read mode | `.read-role`, `.read-contact a`, `.read-project h3 a:hover` | 1255, 1364, 1336 | `var(--accent)` color 1255, 1364, 1336 |
| read mode | `.read-sub`, `.read-facts dt`, `.read-dim`, `.read-section h2`, `.read-more-row span`, `.read-links a` | 1263, 1283, 1292, 1311, 1359, 1378 | `var(--muted)` color — every dimmed line in Read mode |
| read mode | `.read-lead`, `.read-project p` | 1300, 1342 | `#cbd5e1` color 1300, 1342 |
| read mode | `.read-project h3 a`, `.read-more-row b`, `.read-links a:hover` | 1332, 1355, 1383 | `var(--ink)` color 1332, 1355, 1383 |
| read mode | `.read-links a` border | 1380 | `rgba(148, 163, 184, 0.3)` border-b 1380 |
| print | `body`, `.read-mode` | 1411–1412, 1432–1433 | `#fff` bg 1411, 1432 · `#111` color 1412, 1433 |
| print | `.read-bar`, `.read-facts > div` | 1436, 1455 | `#ccc` border 1436, 1455 |
| print | `.read-more-row` | 1460 | `#ddd` border-t 1460 |
| print | `.read-role`, `.read-project h3 a` | 1445, 1469 | `#111` color 1445, 1469 |
| print | `.read-links a`, `.read-project p` | 1452, 1465 | `#555` color 1452 · `#222` color 1465 |

Four notes on that table. The halo at line 49 is the page background at 0.9 alpha; the comment above it (lines
42–45) says it keeps the ring readable on the accent-filled Play button and over the 3D canvas alike, and
`#scene` gets `outline: none` at line 54. The loading mask is inline SVG whose two eye paths carry
`fill="#ffb347"` at `index.html:250` and `251` — the only colour in `index.html`. Three overlay fills are
near-identical and not the same: `.help` and `.panel` are `rgba(10, 12, 18, 0.92)`, `.travel` is `0.94`, and the
note card is `rgba(8, 12, 18, 0.92)` — a different base, not just a different alpha. Read mode is its own
palette: the block from line 1160 to 1386 uses slate borders `rgba(148, 163, 184, …)` instead of the HUD's white
ones, and its top gradient is `#1b120c` rather than the start screen's `#2a1a12`.

## 2. The contrast data

### 2.1 The maths, and `PALETTE_PAIRS`

`src/ui/a11y.js` holds the WCAG 2.1 formula. `relativeLuminance()` (lines 61–68) linearises each channel with
the 0.03928 knee and weights it 0.2126 / 0.7152 / 0.0722; `contrastRatio()` (lines 71–77) returns `(hi + 0.05) /
(lo + 0.05)`, so 1 is a colour against itself and 21 is black against white. The thresholds are `MIN_CONTRAST =
4.5` (line 55) for normal text and `MIN_CONTRAST_LARGE = 3` (line 58) for large text and UI boundaries.
`test/a11y.test.js:86-89` asserts the 21 and the 1, `97-100` asserts both thresholds. Eleven pairs follow,
`src/ui/a11y.js:88-103`, with the ratios `contrastRatio()` gives on those exact hex pairs.

| # | name in the source | text | background | ratio | min | line |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | ink on page | `#f1f5f9` | `#05060a` | **18.49** | 4.5 | `a11y.js:89` |
| 2 | muted on page | `#94a3b8` | `#05060a` | **7.90** | 4.5 | `a11y.js:90` |
| 3 | accent on page | `#ffb347` | `#05060a` | **11.37** | 4.5 | `a11y.js:91` |
| 4 | panel body text | `#cbd5e1` | `#0a0c14` | **13.15** | 4.5 | `a11y.js:93` |
| 5 | start screen sub | `#94a3b8` | `#0a0705` | **7.83** | 4.5 | `a11y.js:95` |
| 6 | start screen small print | `#94a3b8` | `#0a0705` | **7.83** | 4.5 | `a11y.js:96` |
| 7 | start button label | `#ffffff` | `#b45309` | **5.02** | 4.5 | `a11y.js:97` |
| 8 | start button label (hover) | `#ffffff` | `#92400e` | **7.09** | 4.5 | `a11y.js:98` |
| 9 | read-play label | `#1b120c` | `#ffb347` | **10.36** | 4.5 | `a11y.js:99` |
| 10 | read button label | `#ffb347` | `#0a0705` | **11.28** | 4.5 | `a11y.js:100` |
| 11 | focus ring on page | `#ffb347` | `#05060a` | **11.37** | 3 | `a11y.js:102` |

All eleven pass. Pair 11 is the only one held to 3:1, because the focus ring is a UI boundary and not text
(`a11y.js:101`). Two backgrounds are not written literally in `src/style.css`: `#0a0c14` is `rgba(10, 12, 20,
0.92)` flattened over the page `#05060a` (the comment on `a11y.js:92` records the arithmetic), and `#0a0705` is
the dark end of the start screen's radial gradient (`style.css:194`). `#ffffff` is the `white` keyword at
`style.css:245` and `579`. `paletteReport()` (lines 106–111) measures every pair and adds `ratio` and `pass`;
`paletteFailures()` (lines 114–116) returns only the failures.

### 2.2 The two colours that were darkened

`docs/accessibility.md:95-107` records the change, and two CSS comments repeat it.

| what | before | after | where |
| --- | --- | --- | --- |
| Play / "Play again" button fill | `#d97706`, **3.19:1** with white | `#b45309`, **5.02:1** | `style.css:241-244`, `578` |
| that button's hover | `#b45309` | `#92400e`, **7.09:1** | `style.css:250` |
| start screen small print | `#64748b`, **4.22:1** | `#94a3b8`, **7.83:1** | `style.css:259-261` |

The comment at `src/style.css:241-243` reads: "`#b45309`, not `#d97706`: white on `#d97706` is 3.19:1, under the
4.5:1 the label needs. This is the old hover colour, now 5.02:1. See `docs/accessibility.md` and the palette
check in `src/ui/a11y.js`." The comment at `src/style.css:259-260` reads: "`#94a3b8` (`--muted`), not `#64748b`:
4.22:1 on the start background was under the 4.5:1 floor. Now 7.83:1." The victory button's hover stayed
`#15803d` (`docs/accessibility.md:104`, `style.css:584`).

### 2.3 What is deliberately excluded, and why

The pairs above are only the measurable ones. `src/ui/a11y.js:79-87` states the rule:

> Only pairs whose background is a solid colour are listed: text that sits on a
> translucent panel over the 3D canvas has no single measurable background and
> is recorded in docs/accessibility.md as a known gap instead.

`docs/accessibility.md:238-249` is that gap. The reasoning, quoted:

> `.hint` (`--muted` on `rgba(5, 6, 10, 0.6)`), `.prompt`, the station panel
> (`rgba(10, 12, 20, 0.92)`) and the note panel all sit on translucent
> backgrounds over a scene whose brightness changes with the time of day,
> weather and where you are standing. Against a bright sky or a lightning flash
> the effective background can be far lighter than the `#05060a` page, and the
> muted text can drop under 4.5:1. (`docs/accessibility.md:240-245`)
>
> This is why those pairs are **not** in `PALETTE_PAIRS`: there is no single
> background to measure. The panel's 0.92 alpha is the mitigation for the worst
> case; the hint bar's 0.6 is the weakest link. (`docs/accessibility.md:247-249`)

The document names the cheapest fix and says it was not taken: "raise the hint bar's background alpha to ~0.85.
Not done here because it changes the look of the HUD, which is a design call" (`docs/accessibility.md:251-252`).
So the excluded set is every pair whose background is one of the translucent fills in section 1: `.hint` at 0.6
(`style.css:99`), `.prompt` at 0.85 (`113`), `.panel` at 0.92 (`130`), `.help` at 0.92 (`870`), `.travel` at
0.94 (`1022`), `.note-panel` at 0.92 (`1108`), `.objective` at 0.72 (`518`), `.stick` and `.act` at 0.55 and 0.7
(`426`, `453`), and every card fill at 0.03 (`718`, `741`). How many pairs that is in total is **not stated** —
the source names four of them and does not enumerate the rest.

### 2.4 Acceptance test

1. **"No pair in the shipped palette fails its contrast minimum."**
`test/a11y.test.js:112-117` — `paletteFailures()` must be empty.
2. **"Every pair is a real 6-digit hex pair with a legal minimum."**
`test/a11y.test.js:104-110` — `/^#[0-9a-f]{6}$/i` on both sides, and `min` is one of the two constants.
3. **"The check is not a rubber stamp."** `test/a11y.test.js:130-134` —
`#64748b` on `#0a0705` is fed in and must come back failing, at 4.22:1.
4. **"Ink on page is at least 15:1."** `test/a11y.test.js:126-127` — measured
**18.49**.

`docs/accessibility.md:328-330` adds the maintenance rule: if a colour in `src/style.css` changes, change the
hex in `src/ui/a11y.js` too.

## 3. The 3D palette

Across `src/config.js`, `src/core/engine.js`, `src/core/stage.js`, the fourteen files in `src/world/` and
`src/game/{game,hero,lamps,wick,car,ghost}.js` there are **103 distinct `0x……` constants**, used **192 times**.
A further **26** distinct colours are written as CSS strings into 2D canvases — 22 fixed and 4 computed per
stone — recorded in section 3.8 and 4.3 rather than counted here.

### 3.1 Renderer settings that set the mood

| setting | value | line |
| --- | --- | --- |
| antialias | **`true`** | `engine.js:17` |
| pixel ratio cap | **`Math.min(window.devicePixelRatio, 1.5)`** | `engine.js:18` |
| canvas size | `window.innerWidth × window.innerHeight` | `engine.js:19` |
| tone mapping | **`THREE.ACESFilmicToneMapping`** | `engine.js:20` |
| exposure | **`1.75`** | `engine.js:21` |
| shadow map | enabled, **`THREE.PCFSoftShadowMap`** | `engine.js:22-23` |
| shadow map on software GL | disabled | `engine.js:34` |
| clear colour | **`0x03080e`** — `scene.background` | `engine.js:37` |
| fog | **`THREE.FogExp2(0x241a16, 0.011)`** | `engine.js:38` |
| camera | fov 70, near 0.1, far 400 | `engine.js:40-45` |
| bloom | strength 0.42, radius 0.5, threshold 0.36 | `engine.js:51-56` |
| environment intensity | **`0.55`** | `sky.js:109` |
| moon shadow map | **1024 × 1024**, box **±35**, near 1, far 220, bias −0.0006, normalBias 0.04 | `sky.js:151-161` |

There is **no `renderer.setClearColor()` call in the code** — the clear colour is the `scene.background` at
`engine.js:37`. The fog is exponential, so **there is no fog near/far pair in the code**; `FogExp2` takes a
density, and the 0.011 on `engine.js:38` is only the value before the first frame — the day–night pass
overwrites it every frame from `sky.js:223`. Two settings are given up under load: `src/game/loop.js:174-184`
measures the frame rate every 2 s and steps down — at step 1 depth of field is disabled (176), at step 2
`renderer.shadowMap.enabled = false` (179) and bloom strength drops to 0.4 (180), at step 3 bloom is switched
off (183).

### 3.2 Sky, sun, moon, fog and the two stage lights

The dome shader blends three uniforms — `top`, `mid`, `low` — with `smoothstep(-0.05, 0.35, h)` and
`smoothstep(0.25, 0.9, h)` on the normalised height (`sky.js:44-45`), then adds an aurora band and a horizon
haze. The initial uniform values (`sky.js:26-28`) are the dusk column.

| slot | day (`sky.js:171`) | dusk (172) | night (173) |
| --- | --- | --- | --- |
| `top` | `0x2a6cb0` | `0x0a1226` | `0x04070f` |
| `mid` | `0x86b6d8` | `0x3a2a3c` | `0x081420` |
| `low` | `0xf2dfb4` | `0xd97a3c` | `0x123044` |
| `fog` | `0x9fb6c6` | `0x241a16` | `0x0a1018` |
| `sun` | `0xfff1d0` | `0xffc98a` | `0x9fb8ff` |
| `hemiSky` | `0xd8e8ff` | `0xffd8b0` | `0x243a55` |
| `hemiGround` | `0x6b6a52` | `0x241812` | `0x0c1014` |
| `sunI` | 2.9 | 2.3 | 0.8 |
| `hemiI` | 1.8 | 1.7 | 0.95 |
| `fogD` | 0.007 | 0.011 | 0.012 |

| object | value | line |
| --- | --- | --- |
| moon disc / moon halo, opacity 0.07 | `0xdfe9ff` / `0x9fc6ff` | `sky.js:69`, `77-79` |
| environment "warm" / "cool" blob | `0xffd9a0` / `0x9fd8ff` | `sky.js:94`, `101` |
| stars, 700 of them, opacity 0.75 | `0xbfe9d0` | `sky.js:131-135` |
| hemisphere light, 1.7 | sky `0xffd8b0`, ground `0x241812` | `sky.js:145` |
| moon directional light, 2.3 | `0xffc98a` | `sky.js:148` |
| rim directional light, 0.35 | `0x34d399` | `stage.js:14` |
| plaza fill point light, 140, range 90 | `0xffc27a` | `stage.js:19` |

### 3.3 Ground — terrain, plaza, camp

| object | value | line |
| --- | --- | --- |
| terrain plane, 420 × 420 | `0xa39c72` | `terrain.js:39` |
| grass blades, 1500 instanced | `0x4d5a2a` | `terrain.js:51` |
| bushes, 120 instanced | `0x2f3d22` | `terrain.js:82` |
| dead-tree bark, 34 trees | `0x2a231c` | `terrain.js:112` |
| dirt texture base | `#1b1e18` | `plaza.js:16` |
| ground plane, 240 × 240 | `0xb8bcb8` | `plaza.js:43` |
| rock scatter, 46 instanced | `0x3a3a36` | `plaza.js:56` |
| grid helper, centre line / grid lines | `0x1c3a44` / `0x0d1b22` | `plaza.js:81` |
| cobbled plaza disc | `0xe6edf5` | `plaza.js:91` |
| plaza rim, emissive `0x2dd4bf` | `0x000000` | `plaza.js:107-108` |
| camp ring road / pad disc / tent canvas | `0x2b2620` / `0x3a3226` / `0x4a3b2a` | `camp.js:11`, `37`, `45` |
| camp fire logs / sign board | `0x2a1c10` / `0x3a2c1c` | `camp.js:63`, `98` |
| camp fire, emissive `0xffa53a` | `0x000000` | `camp.js:76-77` |
| camp fire light, 26, range 24 | `0xffa53a` | `camp.js:84` |
| camp fire floor pool 0.32 / glow sprite 0.5 | `0xffa53a` | `camp.js:107`, `108` |

The plaza rim `0x2dd4bf` is the one teal in the world, and it appears once.

### 3.4 City — towers, castle, station pads, lamps, debris

| object | value | line |
| --- | --- | --- |
| tower plinths and cornices | `0xb9c4cf` | `city.js:296` |
| tower roofs and masts | `0x121a22` | `city.js:306` |
| tower facade — 46 shafts, one shared material | `0xc8d2dc` | `city.js:333` |
| facade emissive, the lit windows | `0xffffff` | `city.js:341` |
| roof beacons, emissive `0xff5a3c` | `0x000000` | `city.js:381-382` |
| every third tower, amber band, emissive `0xffc27a` | `0x000000` | `city.js:391-392` |
| the other banded towers, cyan band, emissive `0x7dd3fc` | `0x000000` | `city.js:400-401` |
| station pad disc / ring / pillar | `0x0a0c14` / `0x000000` / `0x000000`, each with emissive `st.color` | `city.js:516-517`, `527-528`, `539-540` |
| station glow sprite / floor pool | `st.color` | `city.js:555`, `556` |
| station label text | `#e0e7ff` | `city.js:499` |
| castle stone, emissive `0x9dffc4` | `0xc4ccd6` | `city.js:584, 592` |
| castle tower caps and turret roofs, emissive `0x16a34a` | `0x060f0b` | `city.js:616, 619`, `699, 702` |
| castle spire eye and gate torches, emissive `0xffb347` | `0x000000` | `city.js:636-637`, `724-725` |
| castle spire point light, 90, range 70 | `0xffb347` | `city.js:644` |
| arrow slits and gate arch | `0x02060a` | `city.js:688` |
| banners, emissive `0x7f1d1d` | `0x2a0a0a` | `city.js:800, 803` |
| moat, opacity 0.94 / drawbridge timber | `0x07141c` / `0x3a2414` | `city.js:816`, `837` |
| ivy / moss | `0x1f3a1a` / `0x2b3d1c` | `city.js:864`, `865` |
| plaza lamp bulb, 8 of them, emissive `0xffd9a0` | `0x000000` | `city.js:912-913` |
| plaza lamp cone 0.022 / glow 0.75 / pool 0.34 | `0xffd9a0` | `city.js:919`, `941`, `942` |
| plaza lamp point light, every fourth, 26, range 28 | `0xffd9a0` | `city.js:952` |
| plaza lamp pole | `0x0b1510` | `city.js:926` |
| floating debris, 26 rocks, emissive `0x0a2a19` | `0x0d1a13` | `city.js:962, 965` |

The four station colours live in `src/config.js` and are read by the pads above, the guardians, the minimap and
the glow helpers: about **`0x38bdf8`** (`config.js:39`), projects **`0xf59e0b`** (`config.js:58`), skills
**`0xf97316`** (`config.js:84`), contact **`0xef4444`** (`config.js:106`). `addGlow()` and `addLightPool()`
(`city.js:455-489`) take the colour as an argument and apply it to an additive `MeshBasicMaterial` or
`SpriteMaterial`; their shared radial texture is white (`city.js:444-446`).

### 3.5 Lane, lamps and wicks

| object | value | line |
| --- | --- | --- |
| lane stone / iron / wall | `0x6b6660` / `0x3a3a3e` / `0x474340` | `lane.js:34`, `39`, `43` |
| lane dark panel, opacity 0.94 | `0x14110f` | `lane.js:44` |
| lane lamp glass, emissive `0xffb65c` | `0x14110f` | `lane.js:342, 345` |
| wick font basin | `0x1b1712` | `lane.js:366` |
| carried lamp default light, 24, range 20 | `0xffd9a0` | `lamps.js:47` |
| carried lamp pole | `0x0b1510` | `lamps.js:55` |
| carried lamp bulb, emissive = the light colour | `0x000000` | `lamps.js:63-64` |
| wick body / wick edge | `0x14110f` / `0x2a2233` | `wick.js:89`, `95` |
| planted lane lamp, intensity 6, range 14 | `0xffb65c` | `wick.js:221-223` |

So the lane has three warm colours, not one: `0xffd9a0` for the lamps the player carries and the plaza lamps,
`0xffb65c` for the lane's own lamps and the planted wick lamps, and `0xffa53a` for the camp fire.

### 3.6 Props, monument, guardians, secret, notes, ghost

| object | value | line |
| --- | --- | --- |
| `DOOM_GOLD`, exported and shadowed again as a local at line 102 | `0xffb347` | `props.js:10`, `102` |
| guardian "Main" material, emissive `st.color` | `st.color` | `props.js:27-28` |
| guardian "Black" material — the eyes, emissive `0xfff0c4` | `0x1a1206` | `props.js:43-44` |
| guardian rune ring, emissive `st.color` | `0x000000` | `props.js:71-72` |
| monument metal, emissive `0x062014` | `0x0a120e` | `props.js:107, 110` |
| monument mask | `0x8b968f` | `props.js:149` |
| monument ring, eyes, rune band, clasp, buckle, orb — each emissive `DOOM_GOLD` | `0x000000` | `props.js:125-126`, `156-157`, `181-182`, `210-211`, `269-270`, `292-293` |
| monument point light, 14, range 26 | `DOOM_GOLD` | `props.js:167` |
| secret core and ring, each emissive `0x9fe8ff` | `0x000000` | `secret.js:24-25`, `33-34` |
| secret pickup burst / the ghost | `0x9fe8ff` | `secret.js:59`, `ghost.js:39` |
| note page, emissive `0x7dd3fc` | `0x0a1a22` | `notes.js:70-71` |
| note ring, emissive `0x7dd3fc` / note pickup burst | `0x000000` / `0x7dd3fc` | `notes.js:76-77`, `137` |

### 3.7 Hero, car, sentinel, bots, gate and stones

| object | value | line |
| --- | --- | --- |
| torch handle / torch head, emissive `0xffb347` | `0x1b1b1b` / `0x111111` | `hero.js:60`, `65-66` |
| torch spot light, range 30 / landing dust burst | `0xffd9a0` | `hero.js:75`, `213` |
| car body paint, emissive `0x0b1224` | `0x141824` | `car.js:40, 43` |
| car cabin glass, emissive `0x1e293b` | `0x0b1020` | `car.js:55, 58` |
| car underglow, emissive `0x38bdf8` | `0x000000` | `car.js:70-71` |
| headlights, emissive `0xfff6c8` | `0x000000` | `car.js:83-84` |
| tail lights, emissive `0xff2d55` | `0x000000` | `car.js:94-95` |
| tyres | `0x0a0a0a` | `car.js:108` |
| headlight cone, 40, range 26 | `0xfff6c8` | `car.js:126` |
| stone core and ring, each emissive `0xffd166` | `0x000000` | `game.js:88-89`, `101-102` |
| stone light, 12, range 12 / pickup ring / pickup burst | `0xffd166` | `game.js:108`, `340`, `420` |
| patrol bot body, emissive `0xef4444` | `0x0b1410` | `game.js:126, 129` |
| patrol bot eye, emissive `0xff2d55` | `0x000000` | `game.js:133-134` |
| the gate, emissive `0xffb347`, opacity 0.7 | `0x000000` | `game.js:161-162` |
| sentinel body, emissive `0xff5a3c` | `0x0a1410` | `game.js:180, 183` |
| sentinel eye, ring and bolts, each emissive `0xff5a3c` | `0x000000` | `game.js:191-192`, `201-202`, `224-225` |
| sentinel light, 0, range 30 | `0xff5a3c` | `game.js:208` |

The secret and the ghost share `0x9fe8ff` exactly. The hero's torch emissive is `0xffb347` — the same value as
`--accent` and `DOOM_GOLD` — but the torch's actual light is `0xffd9a0`. Everything from `car.js` down to
`game.js` is in `src/game/`.

### 3.8 Weather, dust, shafts, effects and the minimap canvas

| object | value | line |
| --- | --- | --- |
| lightning bolt / strike light, range 70 | `0xdfefff` / `0xcfe4ff` | `weather.js:20`, `31` |
| rain, 900 segments, opacity 0.22 | `0xffd9b0` | `weather.js:160-162` |
| snow | `0xffffff` | `weather.js:192` |
| cloud texture | `rgba(255,255,255,0.16)` → `rgba(255,255,255,0)` | `weather.js:97-98` |
| torch floor pool, size 8, starts hidden | `0xffd9a0` | `dust.js:26` |
| dust motes, 320, opacity 0.32 | `0xffe6c0` | `dust.js:55-58` |
| contact-shadow blob texture | `rgba(0,0,0,0.6)` / `0.28` / `0` | `dust.js:17-19` |
| light-shaft cone, beam, glow, floor pool | `0xffd9a0` | `shafts.js:13`, `37`, `48`, `49` |
| the sky rift, emissive `doomGold` (`0xffb347`) | `0x000000` | `effects.js:16-17` |
| embers, 320 | `0xffc38a` | `effects.js:43` |
| birds | `0x1b1b1b` | `effects.js:71` |
| minimap map background / buildings | `rgba(8,10,18,0.78)` / `rgba(120,140,190,0.22)` | `minimap.js:123`, `132` |
| minimap station dot / label | `"#" + st.color`, 0.6 alpha when clamped / `#e2e8f0` | `minimap.js:155`, `159`, `164` |
| minimap LANE dot and its label | `#ffb65c` | `minimap.js:187`, `191` |
| minimap car, on foot / heading arrow, driving | `#22d3ee` | `minimap.js:201`, `239` |
| minimap stones / sentinel / arrow on foot | `#ffd166` / `#ef4444` / `#ffffff` | `minimap.js:214`, `225`, `239` |

`effects.js:12` calls the rift "a glowing green ring hanging over the plaza", but its emissive is `doomGold`,
which defaults to `0xffb347` (`effects.js:10`) — amber; the comment and the value disagree, and the value is
what ships. The minimap paints with CSS colour strings, not hex integers, so its colours are not part of the 103
count. The clouds' colour is computed, not fixed — section 4.2.

## 4. Colour that is computed, not fixed

### 4.1 The day–night mix, and the night factor

`updateDayNight()` in `src/world/sky.js:186-229` blends the three palettes. `DAY_LENGTH = 300` seconds (line
168) and `skyState.dayTime` starts at 0.3 (line 12), so the game opens at **07:12** by `formatClock()` (lines
232–236).

```
elev    = sin(dayTime * 2π) wDay    = clamp01((elev - 0.05) / 0.3) wNight  = clamp01((-elev - 0.05) / 0.3) wDusk
= 1 - wDay - wNight
```

`elev` runs −1 to 1, so `wDay` reaches 1 when `elev ≥ 0.35` and `wNight` reaches 1 when `elev ≤ −0.35`; `wDusk`
takes whatever is left (`sky.js:204-206`). `mixThree()` (`sky.js:179-184`) is a plain weighted sum, `out = a·wA
+ b·wB + c·wC`, so every channel of every blended colour lies between the lowest and highest of the three
palette entries for that slot and nothing outside that range is reachable. The same weights drive the fog
density (`sky.js:223`) and the two light intensities (`sky.js:221-222`), and the blended levels are cached into
`skyState.fogBase`, `hemiBase` and `moonBase` (`sky.js:226-228`) so the lightning can add to them. `sky.js:207`
then computes `nightFactor = min(1, wNight + wDusk * 0.35)` — 0 at midday, 1 in full night, at most **0.35** at
the height of dusk, range **0 to 1** — the only thing that shifts the cloud colour.

### 4.2 Clouds

`src/world/weather.js:133-137` sets the cloud colour from `nightFactor`: `r = 0.55 - 0.25 · nightFactor` (0.55 …
0.30), `g = 0.60 - 0.28 · nightFactor` (0.60 … 0.32), `b = 0.70 - 0.30 · nightFactor` (0.70 … 0.40) — a cool
grey-blue by day, a darker grey-blue by night. The cloud opacity is a separate lerp toward a weather target —
0.28 clear, 0.62 rain, 0.9 storm, 0.55 fog, 0.6 snow (`weather.js:128-129`) — eased at `dt * 1.5` (line 130).

### 4.3 Per-stone random colour in the procedural textures

Four textures are painted pixel by pixel with `Math.random()`. These are values, not constants, and each has a
definite range.

| texture | formula | range | line |
| --- | --- | --- | --- |
| cobble, centre stone | `v = 68 + ⌊rand·26⌋`, `rgb(v, v+4, v+10)` | r **68–93**, g 72–97, b 78–103 | `city.js:46-47` |
| cobble, ring stones | `v = 60 + ⌊rand·32⌋`, `rgb(v, v+4, v+10)` | r **60–91**, g 64–95, b 70–101 | `city.js:76-77` |
| brick, wall stones | `v = 44 + ⌊rand·26⌋`, `rgb(v, v+6, v+14)` | r **44–69**, g 50–75, b 58–83 | `city.js:239-240` |
| dirt, 4000 flecks | `v = 26 + rand·44`, `rgba(v, v, v−6, rand·0.4)` | r,g **26–69**, b 20–63, alpha **0–0.4** | `plaza.js:19-20` |
| height map, ring stones | `hv = 178 + ⌊rand·46⌋` | **178–223** | `city.js:80-81` |
| height map, centre | `hv = 186 + ⌊rand·40⌋` | **186–225** | `city.js:51-52` |

The mortar fills are fixed: `#0d1319` for the cobble colour map (`city.js:26`), `#161616` for the cobble height
map (`city.js:32`), `#202020` for the brick mortar (`city.js:219`), `#161b22` for the brick base
(`city.js:225`). Two names are carved into the paving: `#080c10` and `#0a0e13` on the colour map (`city.js:112`,
`115`), `#0a0a0a` and `#0c0c0c` on the height map (`city.js:113`, `116`).

The window texture, `city.js:176-188`, picks a colour by chance rather than by blending: of the 8 × 16 window
cells, each is lit with probability **0.42** (line 179), and a lit window is warm with probability **0.78**
(line 180) — `rgba(255, 214, 150, a)` — and cool otherwise — `rgba(170, 220, 255, a)` (lines 183–184). The alpha
is `0.3 + rand·0.55`, so **0.30 to 0.85** (line 181). Unlit cells stay `#000000` (line 173), and a thin
`rgba(255,255,255,0.05)` highlight runs along the top of each brick (line 242). Building *positions and sizes*
come from a seeded `mulberry32(worldSeed)` (`city.js:203`), but building *colours* do not: one shared facade
material serves all 46 towers (`city.js:333`). There is **no hash-based per-building colour variation in the
code**.

### 4.4 Fog density, weather and lightning

`sky.js:223` sets the base density from the day–night weights; `game.js:639-641` multiplies it by the weather:
**2.8** for fog (weather 3), **1.3** for rain and storm (1 and 2), **1** otherwise. With the day–night range of
0.007 to 0.012 (`sky.js:171-173`) the shipped fog density therefore spans **0.007 to 0.0336**. The fog *colour*
is never changed by the weather — only the density is.

`src/game/loop.js:187-196` runs the lightning. On a random timer — `0.7 + rand·2` s in a storm, `4 + rand·8` s
otherwise (line 190) — `flashLevel` is set to **0.5** in clear weather and **1** otherwise (line 191) and decays
at **3.5 per second** (line 194). While it is above zero, `hemi.intensity = hemiBase + flashLevel · 2.6` and
`moon.intensity = moonBase + flashLevel · 2.2` (lines 195–196). The flash is an **intensity** change, not a
colour change: the hemisphere sky colour and the moon colour stay where the day–night blend put them. The bolt
and its point light have their own fixed colours (section 3.8).

## 5. Where the two palettes disagree

**The UI accent is not the lamp colour.** `--accent` is `#ffb347` (`style.css:5`), which equals `DOOM_GOLD`
(`props.js:10`) and the hero's torch emissive (`hero.js:66`). But the lamps the player carries, the eight plaza
lamps and the torch's own spot light are all **`0xffd9a0`** (`lamps.js:47`, `city.js:913`, `hero.js:75`) — a
paler cream, and the value the HUD stat text also uses (`style.css:475`, `847`, `1088`). The lane's lamps and
the planted wick lamps are a third amber, **`0xffb65c`** (`wick.js:221`, `lane.js:345`), and the camp fire a
fourth, **`0xffa53a`** (`camp.js:77`). Four warm colours do the work one accent implies.

**The sentinel bar does not match the sentinel.** The CSS sentinel bar label is `#ffb347` and its fill gradient
runs `#ef4444` → `#ffb347` (`style.css:992`, `1007`). The 3D sentinel is **`0xff5a3c`** (`game.js:183`) and the
minimap sentinel dot is `#ef4444` (`minimap.js:225`). The bar's amber end matches neither the boss nor the map
dot, and the map dot matches only the bar's red end.

**The station pads glow in four colours; the station panel is always amber.** Each station's pad, ring, pillar
and glow take `st.color` from `config.js:39`, `58`, `84`, `106` — `0x38bdf8`, `0xf59e0b`, `0xf97316`, `0xef4444`
— and the minimap dots match them (`minimap.js:155`). The panel that opens at that station does not: `.panel`
sets `--accent: #ffb347` (`style.css:628`) and the emblem, guide name and links all read that accent
(`style.css:654`, `664`, `683`). There is no per-station colour variable in `src/style.css`.

**Three different greens.** The CSS "green" is `rgba(34, 197, 94, …)` — that is `#22c55e` — at `style.css:181`,
`247`, `338`, `461`. The 3D castle's green emissive is `0x16a34a` (`city.js:619`, `702`), and the stage rim
light is `0x34d399` (`stage.js:14`). None of the three is the other.

**The page black and the clear colour.** `--bg` is `#05060a` (`style.css:2`); the 3D clear colour is `0x03080e`
(`engine.js:37`). They are not equal, and the note-panel and minimap fills are a third near-black, `rgba(8, 12,
18, …)` and `rgba(8, 10, 18, …)` (`style.css:1108`, `275`). The minimap background is in fact drawn twice:
`#minimap-wrap` is filled with `rgba(8, 10, 18, 0.75)` (`style.css:275`) and the canvas inside it then paints
`rgba(8,10,18,0.78)` over the top (`minimap.js:123`) — the same colour at two alphas, so the composite is darker
than either.

**The "green" sky rift is amber.** The comment at `effects.js:12` says "a glowing green ring"; the emissive is
`doomGold`, `0xffb347` (`effects.js:17`).

**Where the two palettes do agree.** The 3D note emissive is `0x7dd3fc` (`notes.js:71`) and the CSS note title
is `#7dd3fc` (`style.css:1121`); the stone emissive is `0xffd166` (`game.js:89`) and so are the CSS quest marker
(`style.css:955`) and the minimap stone dot (`minimap.js:214`); the flattened panel background `#0a0c14` in
`a11y.js:93` is the 3D station pad colour `0x0a0c14` (`city.js:516`); and the car's underglow `0x38bdf8` is the
"about" station colour (`config.js:39`) and the minimap car marker (`minimap.js:201`).

## 6. How the counts were taken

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

## 7. Materials, module by module

### 7.1 `src/world/terrain.js` — 4 materials, 5 meshes, 0 lights

| material | class | key values | line |
| --- | --- | --- | --- |
| terrain | Standard | `map: dirtTexture`, `color 0xa39c72`, `roughness 0.95`, `metalness 0.02` | `terrain.js:37` |
| grass | Standard | `color 0x4d5a2a`, `roughness 1` | `terrain.js:51` |
| bush | Standard | `color 0x2f3d22`, `roughness 1` | `terrain.js:82` |
| bark | Standard | `color 0x2a231c`, `roughness 1` | `terrain.js:112` |

One material each, shared across every instance: **1500** grass blades (`terrain.js:53`), **120** bushes (`terrain.js:84`), **34** trunks and **136** branches (`terrain.js:113`, `terrain.js:114`), all `InstancedMesh` — three.js draws an instanced mesh once per material, so 1500 blades cost one draw call. Shadows: terrain receives only (`terrain.js:44`), grass receives only (`terrain.js:72`), bushes cast and receive (`terrain.js:102`–`103`), trunks and branches cast and receive (`terrain.js:164`–`165`).

### 7.2 `src/world/plaza.js` — 4 materials, 5 meshes, 0 lights

| material | class | key values | line |
| --- | --- | --- | --- |
| ground | Standard | `map: dirtTexture`, `color 0xb8bcb8`, `roughness 0.95`, `metalness 0.05` | `plaza.js:41` |
| rocks | Standard | `color 0x3a3a36`, `roughness 0.95`, `metalness 0.05` | `plaza.js:55` |
| plaza disc | Standard | cobble `map` + `normalMap` + `bumpMap`, `roughness 0.5`, `metalness 0.28`, `normalScale (1.1, 1.1)`, `bumpScale 0.35` | `plaza.js:89` |
| plaza rim | Standard | `color 0x000000`, `emissive 0x2dd4bf`, `emissiveIntensity 0.9` | `plaza.js:106` |

The dirt map is a **256×256** canvas with **4000** noise dabs (`plaza.js:14`, `plaza.js:18`), repeated 48×48 (`plaza.js:34`). The cobble set is **three** 1024×1024 canvases from `makeCobbleTextures()` in `city.js:15`, the normal map derived from the height canvas by a sobel pass (`city.js:119`). Ground receives (`plaza.js:49`); the **46** instanced rocks cast and receive (`plaza.js:60`, `plaza.js:76`–`77`). The rim is on the shadow pass's exclude list (`main.js:501`).

### 7.3 `src/world/city.js` — 27 sites, 3 lights, the largest module

**Towers.** Six materials shared across **46** towers (`city.js:312`): `towerStone` (`city.js:295`), `roofMat` (`city.js:305`), `facade` (`city.js:332`), `beaconMat` (`city.js:380`), `bandAmber` (`city.js:390`), `bandCyan` (`city.js:399`). The facade carries the only emissive map in the game: `emissive 0xffffff`, `emissiveIntensity 0.85`, `emissiveMap: windowTexture` (`city.js:341`–`343`). Nine `InstancedMesh` objects hold the whole ring (`city.js:367`–`405`), and `make()` sets `castShadow` and `receiveShadow` on each (`city.js:352`–`353`).

**Station pads**, **4** stations (`src/config.js:34`). Three materials each — pad (`city.js:515`, `emissiveIntensity 0.3`), ring (`city.js:526`, **1.1**), pillar (`city.js:538`, **0.8**) — all with `emissive: new THREE.Color(st.color)`, plus a label sprite from `makeLabel()` (`city.js:491`), which makes its own **512×128** canvas texture and its own `SpriteMaterial` (`city.js:504`). **12** materials and **4** label materials at runtime, none shared.

**The castle.** `stone` (`city.js:583`) carries the brick map/normal/bump cloned at `city.js:575`–`577` and repeated 7×7, with `emissive 0x9dffc4`, `emissiveIntensity 0.55`, `emissiveMap: winTex`. Around it: cap (`city.js:615` — **inside the tower loop**, so **8** material objects for 4 towers × 2 sides), eye (`city.js:635`), `slitMat` (`city.js:688`), `turretRoofMat` (`city.js:698`), `torchMat` (`city.js:723`), `bannerMat` (`city.js:799`, `DoubleSide`), `moatMat` (`city.js:815`, `transparent`, `opacity 0.94`, `roughness 0.12`, `metalness 0.9`), `woodMat` (`city.js:836`), `ivyMat` and `mossMat` (`city.js:864`–`865`).

**Plaza lamps**, **8** (`city.js:928`): `lampMat` (`city.js:911`, `emissiveIntensity 3.2`), `lampConeMat` (`city.js:918` — `MeshBasicMaterial`, `opacity 0.022`, `AdditiveBlending`, `depthWrite: false`, `DoubleSide`), `poleMat` (`city.js:926`). The cone is geometry pretending to be light: it emits nothing, it is a translucent additive shell (`city.js:944`). **Debris:** one `rockMat` for **26** rocks (`city.js:961`, `city.js:968`).

**The two helpers every other module calls**, each making a new material per call: `addLightPool(x, z, color, size, opacity)` — a plane with a `MeshBasicMaterial`, `map: glowTexture`, `AdditiveBlending`, `depthWrite: false` (`city.js:455`–`472`); `addGlow(x, y, z, color, size, opacity)` — a `Sprite` with a `SpriteMaterial`, same texture and blending (`city.js:474`–`489`). `glowTexture` is a **128×128** radial-gradient canvas (`city.js:439`–`450`), made once and shared by every pool and glow.

### 7.4 `src/world/camp.js` — 6 materials, 1 light

| material | class | key values | line |
| --- | --- | --- | --- |
| road | Standard | `color 0x2b2620`, `roughness 1`, `metalness 0.05` | `camp.js:10` |
| camp pad | Standard | `color 0x3a3226`, `roughness 1` | `camp.js:37` |
| tent canvas | Standard | `color 0x4a3b2a`, `roughness 0.95`, `DoubleSide` | `camp.js:44` |
| logs | Standard | `color 0x2a1c10`, `roughness 1` | `camp.js:63` |
| fire | Standard | `color 0x000000`, `emissive 0xffa53a`, `emissiveIntensity 3.4` | `camp.js:75` |
| signpost board | Standard | `color 0x3a2c1c`, `roughness 0.9` | `camp.js:98` |

One material per group: the road material covers **72** box segments (`camp.js:16`, `camp.js:22`), the canvas **3** tents (`camp.js:50`, `camp.js:55`), the log material **5** logs plus the signpost pole (`camp.js:64`, `camp.js:89`). Only the tents set `castShadow` (`camp.js:58`); road segments and pad receive (`camp.js:25`, `camp.js:41`).

### 7.5 `src/world/lane.js` — 6 sites, 0 lights

| material | class | key values | line |
| --- | --- | --- | --- |
| stone | Standard | `color 0x6b6660`, `roughness 0.92`, `metalness 0.02` | `lane.js:33` |
| iron | Standard | `color 0x3a3a3e`, `roughness 0.55`, `metalness 0.7` | `lane.js:38` |
| wall | Standard | `color 0x474340`, `roughness 0.95` | `lane.js:43` |
| dark | Basic | `color 0x14110f`, `transparent`, `opacity 0.94` | `lane.js:44` |
| lamp glass | Standard | `color 0x14110f`, `roughness 0.35`, `metalness 0.2`, `emissive 0xffb65c`, **`emissiveIntensity 0`**, `DoubleSide` | `lane.js:341` |
| font basin | Standard | `color 0x1b1712`, `roughness 0.35`, `metalness 0.5` | `lane.js:365` |

The lamp glass is the district's dormant emitter: built with `emissiveIntensity: 0` and lit only when a lamp is planted on that post — the light itself comes from `src/game/lamps.js` (§7.17). `wallMat.side` is mutated to `DoubleSide` after construction (`lane.js:309`). Geometry: **9** dead posts (`LANE.postCount`, `src/config.js:180`; built `lane.js:260`), each a pole plus a cage (`lane.js:270`, `lane.js:275`); **3** wick fonts (`src/config.js:197`). `box()` sets `castShadow` and `receiveShadow` on every box (`lane.js:71`–`72`); posts, caps, plinths and basins set `castShadow` individually (`lane.js:335`, `lane.js:355`, `lane.js:329`, `lane.js:385`).

### 7.6 `src/world/props.js` — 10 sites, 1 light

The guardians are a glTF asset, not built materials. `createGuardians` loads `models/guardian.glb` (`props.js:16`) and clones it **4** times, once per station (`props.js:18`–`19`). Per clone, material `"Main"` is cloned and given the station colour with `emissiveIntensity 0.35` (`props.js:25`–`30`); material `"Black"` is cloned for the eyes with `color 0x1a1206`, `emissive 0xfff0c4`, `emissiveIntensity 1.5` (`props.js:41`–`46`). Every guardian mesh sets `castShadow` and `receiveShadow` (`props.js:23`–`24`); the rig is scaled **0.82** (`props.js:35`). Built here: an aura `SpriteMaterial` (`props.js:54`, `opacity 0.07`, `AdditiveBlending`, `depthWrite: false`) and a rune-ring `MeshStandardMaterial` (`props.js:70`, `emissiveIntensity 0.8`), one of each per guardian. The aura opacity is animated between **0.16** and **0.07** in `guides.js:34`–`36`.

`createMonument` (`props.js:101`) is **9** sites: `metal` (`props.js:106`, `roughness 0.4`, `metalness 0.85`, `emissive 0x062014`, `emissiveIntensity 0.8`) shared by the plinth, step, cloak, shoulders, hood, folds, chest, spikes, arms, hands, crown, brow, jaw, collar, belt, knees, boots and hood rim; then `ring` (`props.js:124`, 1.3), `mask` (`props.js:149`, `metalness 0.9`), `eyeMat` (`props.js:155`, **5**), `runeBand` (`props.js:180`, 1.6), `clasp` (`props.js:209`, 2.6), `buckle` (`props.js:268`, 1.8), `orb` (`props.js:291`, 2.2). All black-based emissive on `DOOM_GOLD` (`0xffb347`, `props.js:10`), the same value `main.js:193` hands to `createEffects`.

### 7.7 `src/world/secret.js` — 2 materials, 0 lights

Both `MeshStandardMaterial`, `color 0x000000`, `emissive 0x9fe8ff`: core at `emissiveIntensity 2.4` (`secret.js:23`), ring at **1.4** (`secret.js:32`). The group starts hidden (`secret.js:41`) and shows only in fog or snow (`secret.js:48`). No shadow flags.

### 7.8 `src/world/notes.js` — 2 materials, 0 lights

`pageMat` — `color 0x0a1a22`, `emissive 0x7dd3fc`, `emissiveIntensity 1.4`, `DoubleSide` (`notes.js:69`) — and `ringMat` — `color 0x000000`, `emissive 0x7dd3fc`, **1.1** (`notes.js:75`). Made **once**, shared by all **8** notes (`notes.js:81`; 8 entries in `src/content.js:10`). No shadow flags.

### 7.9 `src/world/guides.js` — 0 materials, 0 lights

Clip switching and the turn-towards-the-player animation only (`guides.js:1`–`4`); every material comes from `props.js`. It mutates one material per frame: `g.aura.material.opacity` (`guides.js:34`–`36`).

### 7.10 `src/world/effects.js` — 3 materials, 0 lights

| object | class | key values | line |
| --- | --- | --- | --- |
| rift | Standard | `color 0x000000`, `emissive doomGold`, `emissiveIntensity 2.4` | `effects.js:15` |
| embers | Points | `color 0xffc38a`, `size 0.3`, `opacity 0.5`, `AdditiveBlending`, `depthWrite: false` | `effects.js:42` |
| birds | Basic | `color 0x1b1b1b`, `DoubleSide` | `effects.js:71` |

**320** embers (`effects.js:27`) in one `Points` cloud; **14** birds (`effects.js:74`) of two wing meshes each sharing the one `birdMat` (`effects.js:76`–`79`). No shadow flags.

### 7.11 `src/world/dust.js` — 2 materials, 0 lights

The contact shadow is a `MeshBasicMaterial` with a **64×64** radial-gradient canvas map, `transparent`, `opacity 0.75`, `depthWrite: false` (`dust.js:31`, texture `dust.js:12`–`23`), `renderOrder = 1` (`dust.js:40`); its opacity is rewritten every frame as the hero leaves the ground (`hero.js:198`). The motes are a `PointsMaterial`, `color 0xffe6c0`, `size 0.09`, `opacity 0.32`, `AdditiveBlending`, `depthWrite: false` (`dust.js:54`) over **320** points (`dust.js:43`).

### 7.12 `src/world/shafts.js` — 2 materials, 0 lights

Two `MeshBasicMaterial`s, both `color 0xffd9a0`, `transparent`, `opacity 0.04`, `AdditiveBlending`, `depthWrite: false`, `DoubleSide` — one shared by **3** cones (`shafts.js:12`, `shafts.js:22`), one for the single beam (`shafts.js:36`). Added *after* the shadow pass on purpose, so these additive meshes never pick up a shadow (`shafts.js:2`–`4`, `main.js:507`).

### 7.13 `src/world/weather.js` — 4 materials, 1 light

| object | class | key values | line |
| --- | --- | --- | --- |
| bolt | LineBasic | `color 0xdfefff`, `opacity 0`, `AdditiveBlending`, `depthWrite: false` | `weather.js:19` |
| clouds | Basic | `map: cloudTex`, `opacity 0.28`, `depthWrite: false`, `DoubleSide` | `weather.js:112` |
| rain | LineBasic | `color 0xffd9b0`, `opacity 0.22`, `depthWrite: false` | `weather.js:159` |
| snow | Points | `color 0xffffff`, `size 0.16`, `opacity 0.75`, `depthWrite: false` | `weather.js:191` |

**900** rain segments (`weather.js:142`), **700** snow points (`weather.js:180`), one **512×512** cloud canvas with **110** radial blobs (`weather.js:88`–`108`). Cloud opacity eases to a target per weather — **0.9** storm, **0.62** rain, **0.55** fog, **0.6** snow, **0.28** clear (`weather.js:128`–`130`) — and the cloud colour is driven off `skyState.nightFactor` (`weather.js:133`–`137`). No shadow flags.

### 7.14 `src/world/sky.js` — 6 materials, 2 lights

| object | class | key values | line |
| --- | --- | --- | --- |
| sky dome | **Shader** | `side: BackSide`, `depthWrite: false`, uniforms `top`/`mid`/`low`, aurora and horizon-haze terms | `sky.js:22` |
| moon disc | Basic | `color 0xdfe9ff` | `sky.js:69` |
| moon halo | Basic | `color 0x9fc6ff`, `opacity 0.07`, `AdditiveBlending`, `depthWrite: false` | `sky.js:76` |
| env warm sphere | Basic | `color 0xffd9a0` | `sky.js:94` |
| env cool sphere | Basic | `color 0x9fd8ff` | `sky.js:101` |
| stars | Points | `color 0xbfe9d0`, `size 1.4`, `opacity 0.75`, `sizeAttenuation: true`, `depthWrite: false` | `sky.js:130` |

The dome is a `SphereGeometry(300, 32, 24)` with `renderOrder = -1` (`sky.js:21`, `sky.js:63`). Stars are **700** points on a **280**-unit shell (`sky.js:115`, `sky.js:121`). The two env spheres live in a throwaway `THREE.Scene` that exists only to be rendered into the environment map (`sky.js:89`–`107`). Note what the dome's shader does **not** do: it carries no fog chunk and the material sets no `fog: true`, so the sky dome itself is never fogged even though the fog density is driven every frame (`sky.js:223`). Everything in front of it is.

### 7.15 `src/game/hero.js` — 2 materials, 1 light

The torch: handle `color 0x1b1b1b`, `roughness 0.85`, `metalness 0.3` (`hero.js:60`), head `color 0x111111`, `emissive 0xffb347`, `emissiveIntensity 2.4` (`hero.js:64`). The hero model is a glTF; every mesh sets `castShadow`, `receiveShadow` and `envMapIntensity = 1.2` (`hero.js:104`–`106`). One material is modified rather than created: the cape's is cloned and patched through `onBeforeCompile`, injecting two uniforms and a vertex wave that grows toward the hem (`hero.js:129`–`153`) — the only vertex-shader edit in the game.

### 7.16 `src/game/car.js` — 6 materials, 1 light per car mesh

`paint` (`car.js:39`, `metalness 0.75`, `roughness 0.35`, `emissiveIntensity 0.5`), cabin (`car.js:54`, `roughness 0.15`), underglow (`car.js:69`, `emissive 0x38bdf8`, **3**), headlight (`car.js:82`, **4**), tail (`car.js:93`, `emissive 0xff2d55`, **3**), wheels (`car.js:107`, `roughness 0.9`). `buildCarMesh()` is called **twice** — the player's car (`car.js:135`) and the storm chaser (`car.js:143`) — so every material and the `SpotLight` in it exist twice. The glTF model replaces the placeholder boxes; its meshes set `castShadow`, `receiveShadow` and `envMapIntensity = 1.4` (`car.js:234`–`236`).

### 7.17 `src/game/lamps.js` — 2 materials, 1 light per lamp

`buildLamp()` creates two materials and one light **per lamp** (`lamps.js:45`–`78`): pole `color 0x0b1510`, `roughness 0.6`, `metalness 0.7` (`lamps.js:55`); bulb `color 0x000000`, `emissive: new THREE.Color(color)`, `emissiveIntensity` **3** for a permanent lamp and **2.4** for a timed one (`lamps.js:65`). Nothing is shared. A timed lamp dims over its last **8 s**: emissive slides from **2.4** to **0.3** and the light intensity scales by the same factor (`lamps.js:34`–`36`, `lamps.js:108`–`110`).

### 7.18 `src/game/wick.js` — 2 materials, 0 lights

Two `MeshBasicMaterial`s, made once and shared by every shadow volume: `bodyMat` (`wick.js:88`, `color 0x14110f`, `opacity 0.94`, `depthWrite: false`) and `edgeMat` (`wick.js:94`, `color 0x2a2233`, `opacity 0.85`, `DoubleSide`, `depthWrite: false`). **4** volumes (`src/config.js:191`), each a body box plus an edge plane (`wick.js:106`, `wick.js:110`): **8** meshes on 2 materials.

### 7.19 `src/game/game.js` — 10 materials, 2 lights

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

### 7.20 `src/core/stage.js` — 0 materials, 2 lights, the shadow pass

`createStage` builds the rim `DirectionalLight` (`stage.js:14`) and the plaza fill `PointLight` (`stage.js:19`) — no materials. `createShadowPass` is §10.

### 7.21 `src/ui/minimap.js` — 0 materials, 0 lights

A 2D canvas (`minimap.js:28`). The file contains no reference to `THREE` at all, so the HUD costs the 3D scene nothing.

### 7.22 `src/game/ghost.js` — 1 material, 0 lights

One `MeshBasicMaterial`, `color 0x9fe8ff`, `transparent`, `opacity 0.28`, `depthWrite: false` (`ghost.js:38`), on a capsule that starts hidden (`ghost.js:47`).

### 7.23 What no material in the game does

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

## 8. Texture maps: every one is drawn in code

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

## 9. Lights and the lighting rig

### 9.1 The fixed rig

| light | class | colour | intensity | position | distance / decay | shadows | line |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `hemi` | Hemisphere | sky `0xffd8b0`, ground `0x241812` | 1.7 (blended 1.8 / 1.7 / 0.95) | — | — | no | `sky.js:145` |
| `moon` | Directional | `0xffc98a` | 2.3 (blended 2.9 / 2.3 / 0.8) | `(60, 26, 30)`, then moved every tick | — | **yes** | `sky.js:148` |
| `rim` | Directional | `0x34d399` | 0.35 | `(30, 18, -30)` | — | no | `stage.js:14` |
| `plazaFill` | Point | `0xffc27a` | 140 | `(0, 26, 0)` | 90 / 2 | no | `stage.js:19` |

`createStage` is called with no deps (`main.js:144`), so those two lights are fixed for the session and are not touched by the day–night blend: the rim and the fill keep their values all night.

### 9.2 Every other light in the scene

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

### 9.3 The shadow map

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

## 10. The light model in one place

### 10.1 The day–night factor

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

### 10.2 The lamp light sources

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

### 10.3 Is the lighting real-time only?

No baked lightmaps: `lightMap` and `aoMap` appear **0** times in `src/`, and there is no bake step in `package.json` or `scripts/`.

There **is** an environment map, and it is the one thing a reader might expect to be absent. `createSky` builds a throwaway scene holding the sky dome and two coloured spheres, runs it through a `PMREMGenerator` at blur **0.04** with a near/far window of 0.1 to 400, and assigns the result to `scene.environment` with `scene.environmentIntensity = 0.55` (`sky.js:88`–`111`). It is generated at load, not loaded from a file, and it is not regenerated as the sky changes colour — so the reflections stay at the dusk palette all session while the dome behind them blends. The environment map is what makes the metals read: the car pushes `envMapIntensity` to **1.4** (`car.js:236`), the hero to **1.2** (`hero.js:106`), and the monument's metal is `metalness 0.85` (`props.js:109`). Without it a `metalness 0.9` surface under three lights would be nearly black.

So: **real-time lights, no baked lightmaps, one procedural environment map.** Shadows are a single 1024² map from one directional light, re-rendered every frame.

## 11. The three rules of the world

`docs/plan-queue.md:77` names "the three rules of the world" and no file in the repo states them — a grep for "three rules" across every `.md`, `.js` and `.html` in the tree returns only that one line. What the code enforces is these three:

**1. Shadows come from one sun and nothing else.** `moon.castShadow = true` at `sky.js:150` is the only `castShadow` ever set on a light; the other **15** `castShadow` sites in `src/` are all on meshes. Every other light — the rim, the fill, the 30 point lights, the three spot lights — is shadowless. A consequence is that a lamp cannot cast the shadow of the post beside it, and the lane's darkness is not shadow geometry but translucent boxes (`wick.js:88`–`100`).

**2. Everything that glows is paint, not light.** There are **56** `emissiveIntensity` values and **11** `AdditiveBlending` materials in `src/`; the rift (`effects.js:15`), the plaza rim (`plaza.js:106`), the station rings (`city.js:526`), the stones (`game.js:87`), the monument's eyes at intensity **5** (`props.js:155`), the car's underglow (`car.js:69`) and the whole lane lamp glass (`lane.js:341`) light nothing but themselves. Actual light is a short, hand-written list (§9.1, §9.2) — and nothing in the world creates a light in response to a player action except a planted lamp (`lamps.js:74`).

**3. No image file ever becomes a texture.** There is no `TextureLoader` in `src/`. All **8** texture families in the scene are `CanvasTexture`s drawn by the code (§8), and the three glTF models contain **0** images and **0** textures between them. The look of a surface is a function of the source file, not of an asset on disk.

Two further candidates do **not** hold, and it is worth recording why:

- *"everything is flat-shaded low-poly"* — `flatShading` appears **0** times in `src/`. The low-poly reading comes from the geometry: `IcosahedronGeometry(r, 0)` for rocks and ivy (`plaza.js:61`, `city.js:866`), `ConeGeometry(0.07, 0.7, 4)` for grass (`terrain.js:49`), 6- to 8-sided cylinders for poles and masts. `terrainGeo.computeVertexNormals()` (`terrain.js:33`) deliberately makes the ground smooth.
- *"fog closes the horizon"* — true of the geometry, not of the sky. `FogExp2` at density **0.007** leaves **14%** of a surface's colour at 200 units, and at the night density **0.012** leaves **4%** at 150 units; the ground plane is **240** units across (`plaza.js:40`) and the camera's far plane is **400** (`engine.js:44`). But the sky dome's `ShaderMaterial` carries no fog chunk and no `fog: true` (`sky.js:22`–`61`), so the dome itself stays unfogged. Fog closes the horizon for everything standing on the ground; the sky is drawn over it.

## 12. What to do when adding an object

1. **Pick `MeshStandardMaterial`.** Nothing else is lit. There are 75 sites and no Lambert or Phong anywhere; another class would make the new object the odd one out.
2. **Share the material if the mesh is repeated.** Every module that builds many objects makes one material and hands it to an `InstancedMesh` (`terrain.js:53`, `city.js:350`) — 1500 grass blades cost one material. Only one place makes a material per instance inside a loop by accident: the castle's tower caps (`city.js:615`, 8 materials for one shape). Do not copy that.
3. **Make it glow with `emissive`, not with a light.** `color 0x000000` plus an `emissive` and an `emissiveIntensity` is the house style (`secret.js:23`, `notes.js:69`, `game.js:87`). A new `PointLight` is the most expensive thing you can add: every lit pixel runs one more iteration of the light loop (`docs/perf.md:43`), and the scene already carries 18 of them before a lamp is planted.
4. **Set no shadow flags if you can help it.** Add the object before `main.js:500` and `createShadowPass` handles it: receive for every non-transparent, non-shader mesh, cast above a **1.6**-unit bounding sphere (`stage.js:36`–`42`). Set flags by hand only for meshes inside loops the pass handles the way the lane's posts do (`lane.js:335`). If a mesh must not receive shadows, add it to the exclude list (`main.js:501`).
5. **Do not add a shadow caster.** One light casts shadows; a second means a second full shadow pass, and the shadow map is already the single most expensive thing in the frame (`docs/perf.md:45`).
6. **Draw any texture you need on a canvas.** No image file is loaded as a map anywhere; keep it that way and the asset budget stays at zero. For a glow, reuse `glowTexture` through `addGlow` or `addLightPool` (`city.js:455`, `city.js:474`) rather than making another.
7. **Nothing is disposed.** The only `dispose()` in the whole of `src/` is the `PMREMGenerator` at `sky.js:110`. The world is built once and lives for the session, so a material you create is a material that stays — which is the argument for sharing one.
8. **Keep the geometry cheap.** Segment counts are the whole of the low-poly look: 4-sided grass blades, 5- and 6-sided cylinders for branches and poles, `detail 0` icosahedra for rocks.
9. **Check the frame-rate ladder still has room.** Below **34 fps** the bokeh pass goes, below **26** the shadow map goes, below **20** bloom goes (`loop.js:174`–`184`). An object that pushes a weak device under 26 fps silently turns the shadows off for the whole world.

## 13. What the code does not settle

Material types, roughness, metalness, emissive intensity values, shadow technique, light
types and the post-processing chain are §6–§12; the palette values that also touch them
(`emissiveIntensity`, `opacity`, `blending`, `metalness`) appear in §1–§5 only as the
context for a colour.

Also out of scope and **not stated** anywhere in the code: a named palette beyond the
four CSS custom properties; any colour-blind-safe alternative palette; any colour value
read from `localStorage` or from a settings toggle; any `forced-colors` handling
(`docs/accessibility.md:308-309` records it as untested); and any per-station CSS colour
variable.

- Whether the low-poly, no-texture look is a deliberate style rule or an accident of how the world was built: **not stated**.
- Which three rules the plan queue's phrase refers to: **not stated** — the phrase occurs once, at `docs/plan-queue.md:77`, with no list.
- Whether the sun's peak landing at `dayTime = 0.25` (HUD **06:00**) rather than 0.5 is intentional: **not stated**; `sky.js:12` says "0.5 = noon" and the formula disagrees.
- Whether the environment map should follow the day–night blend: **not stated**; it is generated once at `sky.js:107` and never regenerated.
- The frame cost of the 30-odd point lights on a real GPU: **not stated** here. `docs/perf.md` discusses the cost but gives no measured frame time for this configuration, and this document was written without a browser.
- Whether `docs/perf.md:43`'s "4 guardian lights" refers to something removed or to the monument's single light: **not stated**.
