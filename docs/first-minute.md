# The first minute

Milestone M6 — *"A stranger can start without help"*: four of five testers reach
the first goal inside 60 seconds, with nothing read to them.

This is the audit of what a stranger actually meets, in order, with the exact
on-screen strings, and then the cheap fixes M6 made. It was done by reading the
source — `index.html`, `src/main.js`, `src/game/loop.js`, `src/ui/controls.js`,
`src/ui/interaction.js`, `src/ui/minimap.js`, `src/world/notes.js`,
`src/style.css` — not by playing, because the sandbox renders at about 0.4 fps.
Every string below is quoted from the file named beside it. Where CSS uppercases
a string (`text-transform: uppercase` on the loader text, the objective pill and
the HUD hint), the source text is given and the rendered form noted.

The first goal for the protocol is **the first lore note collected** — the
cheapest win in the game, a few seconds of walking from the spawn.

---

## 1. What a stranger sees, in order

| # | When | On screen | Exact string | Where it comes from |
|---|------|-----------|--------------|---------------------|
| 1 | Page open | Full-screen loader: title, a Doom-style mask with glowing eyes, a line of text, a progress bar | `DOOMSDAY` | `index.html` `.loader-title` |
| 2 | loading | Progress text, 8 % | `Waking the ruins…` (rendered `WAKING THE RUINS…`) | `src/main.js:96` |
| 3 | loading | 25 % | `Lighting the fog…` | `src/main.js:117` |
| 4 | loading | 70 % | `Raising the monument…` | `src/main.js:171` |
| 5 | loading | 85 % | `Compiling physics…` | `src/main.js:281` |
| 6 | loading | 93 % | `Warming the engine…` | `src/main.js:301` |
| 7 | loading | 100 % | `Enter the ruins` | `src/main.js:517` |
| 8 | loader fades (700 ms) | **Start screen** — eyebrow | `DOOMSDAY · 3D PORTFOLIO` | `index.html` |
| 9 | start screen | Name | `Prathamesh Kulkarni` | `index.html` |
| 10 | start screen | One-line pitch | **before M6:** `Full-stack & AI engineer. Walk the ruins, read the four stations.`<br>**after M6:** `Full-stack & AI engineer. A walkable 3D CV — click in, then walk to the glowing note.`<br>**on a phone (M5):** `Full-stack & AI engineer. A walkable 3D CV — tap in, then walk to the glowing note.` | `index.html` `.start .sub`; `src/ui/controls.js` |
| 11 | start screen | Two buttons | `Click to enter` · `Read the CV` | `index.html` `#start-btn`, `#read-btn` |
| 12 | start screen | Key line | `WASD to move · mouse to look · E to open a station` (touch, after M5: `left thumb moves · drag to look · E acts`, button becomes `Tap to enter`) | `index.html` `.start .small`; `src/ui/controls.js` |
| 13 | start screen | Links | `Classic portfolio ↗` · `Download résumé ↗` | `index.html` |
| 14 | click **Click to enter** | Pointer lock is requested; the start card fades out over 1.1 s; the camera flies in from (46, 30, 58) to (0, 2.6, 16.4) over 3.6 s (`INTRO_LEN`) | — | `src/game/loop.js:11,178-189`; `src/style.css` `.start.hidden` |
| 15 | during the fly-in, HUD appears | Brand | `PK·3D` | `index.html` |
| 16 | HUD | Stats row | `STONES 0 / 6` · `TIME 0:00` · `BEST —` · `WEATHER Clear` · `CLOCK 06:00` · `NOTES 0 / 8` · `LAMPS 3`, plus the health bar | `index.html` `#stats` |
| 17 | HUD | Objective pill, top centre | **before M6:** `Collect the six stones` (never changed until the first stone)<br>**after M6:** `Find the glowing note` | `index.html` `#objective`; `src/main.js` |
| 18 | HUD | Quest marker: a `▲` that tracks a point on screen, with a distance | `▲` + e.g. `8 m` | `index.html` `#marker`; `src/ui/minimap.js` `updateMarker` |
| 19 | HUD | Minimap, top right | `N` compass, station dots and labels, your heading arrow | `src/ui/minimap.js` |
| 20 | HUD | Key hint, bottom centre | `WASD move · mouse look · E interact · T torch · G weather · H help · Esc release` | `index.html` `.hint` |
| 21 | HUD | Help button | `?` (aria-label `How to play`) | `index.html` `#help-btn` |
| 22 | t ≈ 3.6 s | Player control: you stand at (0, 1.1, 12) looking at the plaza centre | — | `src/core/physics.js:58` |
| 23 | on reaching a station | Prompt line, bottom centre | `Press E — About` / `Projects` / `Skills` / `Contact` (touch: `Tap E — …`) | `src/game/loop.js:388` |
| 24 | near the car | Prompt line | `Press E — drive` | `src/game/loop.js:385` |
| 25 | within 2.2 m of a note | The note is auto-collected; a cyan burst, a pickup sound, and a panel for 8 s | note title + note text, e.g. `TiffinSplit` | `src/world/notes.js` `showNote` |
| 26 | first note taken (after M6) | Objective pill returns to the game's own goal | `Collect the six stones` | `src/main.js` `onFirstNote` |
| 27 | anywhere, key `H` | Help panel: lead paragraph + the key grid + settings + `Save a screenshot` / `Reset progress` | `How to play` | `index.html` `#help` |
| 28 | on the start screen, **Read the CV** (or `?read`) | Full-screen text CV, no 3D | `READ MODE · THE RECRUITER'S DOOR`, `Print / save as PDF`, `Play ▶` | `src/ui/readMode.js` |

**On a phone, after M5.** The start card swaps to the phone's words (`Tap to enter`,
`… — tap in, then walk to the glowing note.`, `left thumb moves · drag to look · E acts`),
and the first visit alone shows one transient overlay for about three seconds, or until
the first touch: `left thumb moves · drag to look · E acts` (`#gesture-hint`,
`src/ui/firstRunHint.js`; the seen flag is its own localStorage key,
`p3d-touch-hint-seen`). It is shown once and never again. The desktop path is unchanged.

---

## 2. What the audit found

**The good.** The start screen already names the person, the format and the
keys, and offers a second door for anyone who does not want to walk at all. The
HUD is legible and the marker already exists — a `▲` with a live distance that
follows the nearest target. Nothing here needed a new system.

**The gaps a stranger hits.**

1. **The start-screen line said what the thing is, not what to do first.**
   `Walk the ruins, read the four stations.` names two activities and picks
   neither as the first move. "Read the four stations" also competes with the
   `Read the CV` button sitting right next to it — the same verb for two
   different things.
2. **Nothing told the player what to do first.** The objective pill read
   `Collect the six stones` from the first frame, which is the *end* of the
   game, not the beginning. There are six stones scattered round the plaza and
   eight notes at 15–24 m from the centre; a stranger at the spawn has no way to
   know which one to walk to, or that notes exist at all beyond a `NOTES 0 / 8`
   counter.
3. **The marker pointed past the easy win.** It tracked the nearest *stone*
   from the first frame, so the one piece of guidance on screen sent a new
   player across the plaza before they had done anything.
4. **The help panel never mentioned Read mode.** The 17-row key grid covered
   the gamepad and the torch but not the second front door, so a keyboard user
   who opened help had no way back to the text CV without reloading.

**What was deliberately not changed.** No layout, no colours, no numbers: the
stone count, the note radius (2.2 m), the fly-in length (3.6 s), the walk speed
(5.5 m/s, sprint 9 m/s) and the marker's distance readout are all untouched.

---

## 3. The fixes M6 made

| Fix | File | Before | After |
|-----|------|--------|-------|
| One-line pitch: what this is + what to do first | `index.html` `.start .sub` | `Full-stack & AI engineer. Walk the ruins, read the four stations.` | `Full-stack & AI engineer. A walkable 3D CV — click in, then walk to the glowing note.` |
| Opening objective | `src/config.js` `FIRST_STEPS`, `src/main.js` | pill read `Collect the six stones` from frame one | pill reads `Find the glowing note`; set right after `loop.animate()` |
| Objective handed back | `src/world/notes.js` `onFirstNote`, `src/main.js` | — | the first note picked up sets the pill to `Collect the six stones` |
| Marker points at the first note | `src/ui/minimap.js` `updateMarker`, `src/main.js` `getNotes` | always the nearest stone | the nearest note until one is taken, then the nearest stone again |
| Help panel mentions Read mode | `index.html` `#help` | no row for it | row `Read the CV` — `The same content as plain text, no walking — the button on the start screen, or add ?read to the URL` |
| Help lead explains the marker | `index.html` `#help` `.help-lead` | `Collect the six stones round the plaza. Each one unlocks a power. …` | `Follow the ▲ marker: it points at the nearest glowing note until you have one, then at the six stones round the plaza. Each stone unlocks a power. …` |

Both new objective strings live in one place, `FIRST_STEPS` in `src/config.js`,
so the copy is testable and there is no second copy to drift.

## 4. The first minute after M6, in one paragraph

Loader (`DOOMSDAY` / `Waking the ruins…` → `Enter the ruins`), then a start card
that says what this is and what to do first, then one click. Over the 3.6 s
fly-in the HUD already says `Find the glowing note`, and a `▲` with a distance
points at the nearest page — which the seeded layout puts 4–13 m from the spawn
(median 8 m over 50 seeds), so 1–3 s of walking at 5.5 m/s. Walking into it
collects it, shows the note panel, ticks `NOTES` to `1 / 8`, and flips the pill
to `Collect the six stones` and the marker to the nearest stone. That is the
first goal, and it needs no instruction.

## 5. What is still unproven

This audit is a source read, not a playtest. Whether four of five strangers
actually land inside 60 seconds is what `docs/playtest.md` is for, and it has
not been run yet.
