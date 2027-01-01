# Accessibility

Milestone M4 of the project plan: an audit of the game against a practical
checklist, the cheap fixes that came out of it, and an honest list of what
still fails.

**Scope of this audit.** A manual code and markup review of `index.html`,
`src/style.css` and the DOM-touching modules under `src/ui/`, plus the
contrast maths in `src/ui/a11y.js` (checked by `npm test`). No screen reader,
no assistive technology and no real device were used, and the sandbox renders
at about 0.4 fps so no browser interaction was possible — see
[What this audit does not cover](#what-this-audit-does-not-cover).

Two facts shape everything below:

1. **The 3D scene is not, and will not be, screen-reader accessible.** A
   first-person walk through a plaza is not a thing a screen reader can
   describe. The accessibility story of this project is **Read mode**: the same
   content — the profile, the three featured projects, the eight lore notes,
   the contact links — as plain HTML in a full-screen overlay, reachable from
   the start screen ("Read the CV") or by URL (`?read`). Read mode is its own
   entry script (`src/ui/readMode.js`), so it fills in before the 3D bundle is
   even parsed.
2. **The audit therefore judges the shell**: the start screen, Read mode, the
   dialogs, the settings, the palette, and the motion.

---

## 1. The checklist, and the result

| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| 1.1 | `<html lang>` is set | **pass** | `lang="en"` on `index.html` |
| 1.2 | Page has a `<title>` | **pass** | "Prathamesh Kulkarni — Doomsday 3D Portfolio" |
| 1.3 | Zoom is not blocked | **pass** | viewport is `width=device-width, initial-scale=1.0` — no `user-scalable=no`, no `maximum-scale` |
| 1.4 | Every interactive control has an accessible name | **pass** | buttons carry text or `aria-label`; the four icon-only ones (`?`, `×`, `×`, touch buttons) all have `aria-label` |
| 1.5 | Icon-only buttons are real `<button type="button">` | **pass** | fixed in this change: `#start-btn`, `#help-close`, `#panel-close` were `<button>` without `type` (harmless with no `<form>`, but wrong) |
| 1.6 | Keyboard focus is visible | **pass — fixed in this change** | there was **no focus rule at all** in `src/style.css`. See §2.1 |
| 1.7 | Content reachable without a mouse | **partial** | Read mode and the start screen are fully keyboard operable. The 3D game needs pointer lock + WASD, so it is not. See §3.1 |
| 1.8 | Escape closes what it should | **pass** | Escape closes the station panel and the help overlay (`src/ui/controls.js`) and Read mode (`src/ui/readMode.js`) |
| 1.9 | Dialogs are labelled | **pass — fixed in this change** | `#panel`, `#help`, `#travel`, `#victory` had `role="dialog" aria-modal="true"` but no name. They now use `aria-labelledby` pointing at their own heading |
| 1.10 | Dialogs move and trap focus | **fail** | see §3.2 |
| 1.11 | Decorative graphics are hidden from AT | **pass — fixed in this change** | the loader SVG was already `aria-hidden`; `#scene` (the WebGL canvas) now is too, since everything in it is also in Read mode |
| 1.12 | A canvas has a name and a role | **pass — fixed in this change** | `#minimap` had an `aria-label` with no role; now `role="img"` |
| 1.13 | Status changes are announced | **partial — improved** | the loader is `role="status" aria-live="polite"`; the interaction prompt and the note panel now are too. The HUD stat readouts are not. See §3.3 |
| 1.14 | Headings are in order | **pass** | one `<h1>` per view (start screen, Read mode); dialogs use `<h2>`; Read mode's sections use `<h2>` with project titles as `<h3>` |
| 1.15 | Text contrast ≥ 4.5:1 (AA), large text and UI ≥ 3:1 | **pass for the measurable pairs — fixed in this change** | §2.2; the pairs are data in `src/ui/a11y.js` and a test fails if one drops below its minimum |
| 1.16 | Text over the 3D canvas is contrast-checked | **fail (not measurable)** | §3.4 |
| 1.17 | Colour is not the only carrier of meaning | **pass** | stations are named as well as colour-coded (the guardian's label is a text mesh and the panel shows the station's name); the weather is a word ("Clear", "Storm"), not just a tint |
| 1.18 | `prefers-reduced-motion` is respected | **pass — fixed in this change** | §2.3 |
| 1.19 | No autoplaying audio | **pass** | the WebAudio context is created on the start button click (`initAudio()`), not at load |
| 1.20 | Sound can be muted | **pass** | `N` toggles mute (`toggleMute`) |
| 1.21 | Touch targets are big enough (44 px) | **pass** | `.act` is 68×68, the small action buttons 52×52, the interact button 56×56, the help button 38×38 with padding. The 38 px one is the only one under 44 — see §3.5 |
| 1.22 | Text can be made bigger | **partial** | a "Bigger text" checkbox applies `zoom: 1.15` to the HUD, help, travel and note panel. It does not follow the OS text-size setting, and does not scale the station panel. See §3.6 |
| 1.23 | Reading is not time-limited | **pass** | the timer is the optional time-trial ghost; nothing hides content on a deadline |
| 1.24 | Flashing content is rate-limited | **fail** | lightning is a random flash with no 3-flashes-per-second cap. See §3.7 |

---

## 2. What was changed (and why it is safe)

Four changes, all of them cheap and none of them a redesign. Total cost: **198
bytes of gzip** on the JS bundle (960,618 → 960,816 bytes).

### 2.1 A visible keyboard focus ring

`src/style.css` had no `:focus` or `:focus-visible` rule anywhere, so the
browser default was the only focus indicator and several of the game's buttons
(`background` + `border: 0`) drew nothing at all. Added at the top of the
stylesheet:

```css
:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  box-shadow: 0 0 0 4px rgba(5, 6, 10, 0.9);
}

.start button:focus-visible,
.start a:focus-visible,
.read-mode button:focus-visible,
.read-mode a:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 3px;
}
```

- `:focus-visible`, not `:focus` — a mouse click does not draw the ring, so
  nothing changes for a mouse player.
- The dark `box-shadow` halo is what makes the accent ring readable on the
  accent-filled "Play" button and over the bright parts of the 3D canvas.
- The start screen and the Read mode overlay get a 3 px ring because those are
  the two places a keyboard user lands first.

### 2.2 Two colours darkened to clear 4.5:1

Measured with the WCAG 2.1 relative-luminance formula, which now lives in
`src/ui/a11y.js` as `relativeLuminance()` / `contrastRatio()`:

| Pair | Before | After | Change |
| --- | --- | --- | --- |
| Start button label — white on the button fill | **3.19:1** ✗ | **5.02:1** ✓ | fill `#d97706` → `#b45309` (the old hover colour), hover `#b45309` → `#92400e` (7.09:1) |
| Start screen small print — `#64748b` on the start background | **4.22:1** ✗ | **7.83:1** ✓ | `#64748b` → `#94a3b8` (the existing `--muted` token) |
| "Play again" button (`#victory-btn`) — white on the fill | **3.19:1** ✗ | **5.02:1** ✓ | same fill change; its hover stays `#15803d` (5.02:1) |

Nothing else about those buttons changed: same size, same position, same
hover behaviour.

The full set of measurable pairs, all of which pass, is `PALETTE_PAIRS` in
`src/ui/a11y.js`:

| Pair | Ratio | Minimum |
| --- | --- | --- |
| `--ink` #f1f5f9 on page #05060a | 18.49 | 4.5 |
| `--muted` #94a3b8 on page | 7.90 | 4.5 |
| `--accent` #ffb347 on page | 11.37 | 4.5 |
| panel body text #cbd5e1 on the flattened panel #0a0c14 | 13.15 | 4.5 |
| start screen sub-heading #94a3b8 on #0a0705 | 7.83 | 4.5 |
| start screen small print #94a3b8 on #0a0705 | 7.83 | 4.5 |
| start button label, white on #b45309 | 5.02 | 4.5 |
| start button label (hover), white on #92400e | 7.09 | 4.5 |
| Read mode "Play" label #1b120c on #ffb347 | 10.36 | 4.5 |
| Read mode "Read the CV" #ffb347 on #0a0705 | 11.28 | 4.5 |
| focus ring #ffb347 on page (a UI boundary, so 3:1) | 11.37 | 3 |

`test/a11y.test.js` asserts that no pair in that list fails, and — so the
check is not a rubber stamp — that a known-bad pair (`#64748b` on `#0a0705`,
4.22:1) *is* caught.

### 2.3 `prefers-reduced-motion` is respected without opening the settings panel

The game already had a reduce-motion setting, but it defaulted to `false` and
lived behind the help panel, so a player who never opened the panel never got
it. Now the OS preference is the **default** for the game's setting:

```js
// src/main.js
const motionFromSystem = typeof storedSettings.reduceMotion !== "boolean";
settings.reduceMotion = resolveReduceMotion(
  storedSettings.reduceMotion,
  prefersReducedMotion(window)
);
```

- `prefersReducedMotion(win)` (`src/ui/a11y.js`) reads
  `matchMedia("(prefers-reduced-motion: reduce)")`. It answers `false` if
  `matchMedia` is missing or throws — a broken media query must not silently
  turn the motion off.
- `resolveReduceMotion(stored, prefersReduced)` is the rule: **an explicit
  stored choice always wins**; with no stored choice the OS decides. A player
  who unticked the box keeps it unticked even on a machine that asks for
  reduced motion.
- While the value is still the OS default it is **not written to
  localStorage**, so flipping the OS switch later still takes effect. The
  moment the player touches the checkbox, the choice is stored.
- The checkbox in the help panel reflects the resolved value (it is set from
  `settings.reduceMotion`), so the setting is not silently on.

What that now turns off:

| Motion | Where | Was it covered before? |
| --- | --- | --- |
| camera bob while walking | `src/game/loop.js` | yes |
| screen shake on impact | `src/game/loop.js` | yes |
| the 3.6 s intro fly-in over the ruins | `src/game/loop.js` | **no — added in this change** |
| loader mask breathing + eye pulse (CSS) | `src/style.css` | **no — added in this change** |
| loader progress bar easing (CSS) | `src/style.css` | **no — added in this change** |
| start screen fade + scale-out (CSS) | `src/style.css` | **no — added in this change** |

The intro skip is one line in the loop:

```js
if (state.introT > 0 && settings.reduceMotion) state.introT = 0;
```

The follow camera already eases toward its target every frame, so with the
fly-in skipped the camera settles from where it is instead of jumping. Both
directions are covered by `test/loop.test.js` ("reduce motion skips the intro
fly-in" / "the intro still plays when reduce motion is off").

### 2.4 ARIA labels where they were missing

| Element | Before | After |
| --- | --- | --- |
| `#scene` (the WebGL canvas) | nothing | `aria-hidden="true"` — everything readable in it is also in Read mode |
| `#minimap` | `aria-label`, no role | `role="img" aria-label="…"` |
| `#prompt` (the "E — About" prompt) | nothing | `role="status" aria-live="polite"` |
| `#note-panel` | nothing | `role="status" aria-live="polite"` |
| `#panel` | `role="dialog" aria-modal` with no name | `aria-labelledby="panel-title"` |
| `#help` | same | `aria-labelledby="help-title"` (id added to the `<h2>`) |
| `#travel` | same | `aria-labelledby="travel-title"` (id added) |
| `#victory` | same | `aria-labelledby="victory-title"` (id added) |
| `#read-btn` | "Read the CV" | `aria-label="Read the CV as text, without the 3D scene"` |
| `#read-print`, `#read-play` | visible text only | `aria-label`s that say what happens ("Print or save the CV as a PDF", "Close Read mode and play the 3D scene") |
| `#start-btn`, `#help-close`, `#panel-close` | no `type` | `type="button"` |

No element was moved, renamed, resized or restyled to do this.

---

## 3. What is known to fail

Listed with the reason and, where there is one, the cheapest way to fix it.
None of these are fixed here: they are either a redesign, or they need a
browser and a screen reader to verify.

### 3.1 The game itself is not playable without a mouse (and not at all with a screen reader)

Walking needs WASD **and** pointer lock for the camera. There is a gamepad
path, and a touch path (virtual stick + tap-to-move), but no keyboard-only
"turn" binding and nothing that announces what is in front of you. A keyboard
user can reach and read every word of the portfolio through Read mode and the
station panels, and that is the accessible path this project offers.

*Cheapest improvement:* an `E`-driven "nearest station" cycle that does not
need the mouse. Not a small change.

### 3.2 Dialogs declare `aria-modal="true"` but do not manage focus

`#panel`, `#help`, `#travel` and `#victory` open without moving focus into
them, without trapping Tab inside, and without restoring focus to whatever had
it before. Background content is not marked `inert`. A screen reader is told
the dialog is modal and may then still walk out of it.

*Cheapest fix:* move focus to the dialog's first button on open, restore it on
close, and set `inert` on `#hud` / `#start` while a dialog is open. Needs a
browser to verify, so it was left for a change that can be tested in one.

### 3.3 The HUD readouts are not announced

`#stats` (stones, time, best, weather, clock, notes, lamps, health) is a row of
plain `<div>`s that change every frame. There is no `aria-live` on them and no
`role`, so a screen reader user gets no notification that a stone was
collected. Adding `aria-live` to a value that updates 60 times a second would
be worse than silence, so the fix is a throttled announcement region — a
design decision, not a one-line change.

### 3.4 Text over the 3D canvas cannot be contrast-checked

`.hint` (`--muted` on `rgba(5, 6, 10, 0.6)`), `.prompt`, the station panel
(`rgba(10, 12, 20, 0.92)`) and the note panel all sit on translucent
backgrounds over a scene whose brightness changes with the time of day,
weather and where you are standing. Against a bright sky or a lightning flash
the effective background can be far lighter than the `#05060a` page, and the
muted text can drop under 4.5:1.

This is why those pairs are **not** in `PALETTE_PAIRS`: there is no single
background to measure. The panel's 0.92 alpha is the mitigation for the worst
case; the hint bar's 0.6 is the weakest link.

*Cheapest fix:* raise the hint bar's background alpha to ~0.85. Not done here
because it changes the look of the HUD, which is a design call.

### 3.5 The help button is 38 px

`#help-btn` is 38×38 in the top-right of the HUD, under the 44 px touch-target
guideline. It is a secondary control (the same help opens with `H`) and it sits
in a corner away from the touch controls, which are all ≥ 52 px.

### 3.6 "Bigger text" does not follow the OS text size

`body.big-text` applies `zoom: 1.15` to `#hud`, `.help`, `.travel` and
`.note-panel`. It does not scale the station panel or Read mode (Read mode is
already large), and it is a checkbox, not a response to a system text-size
setting. Browser zoom does work and is not blocked.

### 3.7 Lightning has no flash-rate cap

`src/game/loop.js` flashes the hemisphere and moon lights on a random timer
(0.7–2.7 s in a storm, 4–12 s otherwise). That is slower than the WCAG
three-flashes-per-second threshold in the common case, but the interval is
random and two strikes can land close together, and the flash is a large-area
luminance change. Nothing caps the rate and `prefers-reduced-motion` does not
suppress it.

*Cheapest fix:* gate the flash on `!settings.reduceMotion`. One line, but it
changes gameplay feedback in a storm, so it is a decision rather than a
cleanup.

### 3.8 The touch overlay is hidden from assistive technology

`#touch` carries `aria-hidden="true"`, so the on-screen stick and the action
buttons are invisible to a screen reader even though they are real `<button>`s.
That was deliberate — the touch layer is a set of glyphs on top of a 3D scene —
but it does mean a screen-reader user on a phone cannot use them.

### 3.9 No landmarks, no skip link

There is no `<main>`, no `<nav>`, no skip link. The page is a full-screen
canvas with overlays, so the usual landmark structure does not map onto it.
Read mode is a `<div role="dialog">`, not a `<main>`.

---

## 4. What this audit does not cover (out of scope)

- **Any real assistive-technology testing.** No NVDA, JAWS, VoiceOver or
  TalkBack run. No automated axe/Lighthouse pass. The sandbox renders at about
  0.4 fps and browser work was explicitly out of scope for this change, so
  nothing here is verified in a browser — only in code and in `npm test`.
- **WCAG conformance certification.** A conformance claim needs AT testing on
  real devices. Nothing in this document is a conformance claim.
- **The 3D scene as an experience.** Spatial audio navigation, audio
  descriptions of the ruins, a non-visual way to play. Read mode is the
  intended answer, not a workaround to be improved.
- **Localisation, RTL layout and translated content.** English only, `dir`
  unset.
- **`forced-colors` / Windows High Contrast mode** — untested, and the game's
  glow and gradient styling would not survive it.
- **Captions or transcripts for audio cues.** The sound design is decorative
  (footsteps, thunder, engine pitch) and its gameplay information is already on
  screen; it has not been audited for a deaf or hard-of-hearing player.
- **Cognitive load and reading level** of the station copy — content, not
  code.
- **Reduced-data / offline behaviour**, beyond the fact that the bundle is a
  single chunk with a gzip budget (`docs/perf.md`).

---

## 5. How to check this without a browser

```bash
npm test            # includes test/a11y.test.js — the reduce-motion default
                    # rule and the palette contrast check
npm run build
```

The contrast table in §2.2 is generated from `PALETTE_PAIRS`; if a colour in
`src/style.css` changes, change the hex in `src/ui/a11y.js` too and the test
will tell you whether the new colour still clears its minimum.
