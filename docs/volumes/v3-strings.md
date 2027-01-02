# Volume 3, Chapter 1 — the string inventory

Every string a player can read in the game, with the file and line it is written on.
It covers `index.html` (the loader, the start card, the HUD, the help panel, the
victory and travel dialogs, the Read-mode overlay) and the `src/**/*.js` files that
build the rest: the four station panels in `src/config.js`, the eight notes and the
lane lore in `src/content.js`, the loading beats in `src/main.js` and
`src/world/city.js`, and the prompts, objective pill and labels in between.

This file is generated. Do not edit it by hand — change the string in the source and
regenerate:

```sh
node scripts/strings.mjs > docs/volumes/v3-strings.md
```

**265 strings** across 13 files (`index.html` and 12 under `src/`).

Long strings are clipped at 120 characters in the table and the grouped list; the full
text is at the file and line given.

## The table

| file | line | the string | where it appears |
| --- | --- | --- | --- |
| `index.html` | 19 | `Prathamesh Kulkarni — a 3D portfolio you can walk through` | document title (browser tab) |
| `index.html` | 114 | `PK` | text in div.brand |
| `index.html` | 114 | `3D` | text in div.brand |
| `index.html` | 116 | `STONES` | text in span |
| `index.html` | 116 | `0 / 6` | text in b#stat-stones |
| `index.html` | 117 | `TIME` | text in span |
| `index.html` | 117 | `0:00` | text in b#stat-time |
| `index.html` | 118 | `BEST` | text in span |
| `index.html` | 119 | `WEATHER` | text in span |
| `index.html` | 119 | `Clear` | text in b#stat-weather |
| `index.html` | 120 | `CLOCK` | text in span |
| `index.html` | 120 | `06:00` | text in b#stat-clock |
| `index.html` | 121 | `NOTES` | text in span |
| `index.html` | 121 | `0 / 8` | text in b#stat-notes |
| `index.html` | 122 | `LAMPS` | text in span |
| `index.html` | 122 | `3` | text in b#stat-lamps |
| `index.html` | 123 | `OIL` | text in span |
| `index.html` | 123 | `60` | text in b#stat-oil |
| `index.html` | 126 | `Collect the six stones` | text in div#objective |
| `index.html` | 128 | `SENTINEL` | text in span |
| `index.html` | 132 | `Minimap showing the stations, the car and you` | aria-label on canvas#minimap |
| `index.html` | 133 | `N` | text in span.minimap-n |
| `index.html` | 139 | `WASD move · mouse look · E interact · T torch · G weather · H help · Esc release` | text in div.hint |
| `index.html` | 143 | `left thumb moves · drag to look · E acts` | text in div#gesture-hint |
| `index.html` | 148 | `Landscape works — turn the phone upright for one-thumb play` | text in span#rotate-hint-text |
| `index.html` | 149 | `Dismiss the rotate hint` | aria-label on button#rotate-hint-close |
| `index.html` | 151 | `How to play` | aria-label on button#help-btn |
| `index.html` | 157 | `Blast` | aria-label on button#btn-blast |
| `index.html` | 158 | `Dash` | aria-label on button#btn-dash |
| `index.html` | 159 | `Jump` | aria-label on button#btn-jump |
| `index.html` | 160 | `Plant a lamp` | aria-label on button#btn-plant |
| `index.html` | 164 | `Fullscreen` | aria-label on button#btn-fullscreen |
| `index.html` | 166 | `Interact` | aria-label on button#act |
| `index.html` | 166 | `E` | text in button#act |
| `index.html` | 171 | `DOOMSDAY CLEARED` | text in p.eyebrow |
| `index.html` | 172 | `The sentinel falls.` | text in h2#victory-title |
| `index.html` | 174 | `Play again` | text in button#victory-btn |
| `index.html` | 179 | `Fast travel` | text in h2#travel-title |
| `index.html` | 181 | `Press M or Esc to close` | text in p.travel-hint |
| `index.html` | 184 | `PHOTO MODE · P to exit` | text in div#photo-hint |
| `index.html` | 192 | `Close help` | aria-label on button#help-close |
| `index.html` | 193 | `How to play` | text in h2#help-title |
| `index.html` | 194 | `Follow the ▲ marker: it points at the nearest glowing note until you have one, then at the six stones round the plaza.…` | text in p.help-lead |
| `index.html` | 198 | `W A S D` | text in kbd |
| `index.html` | 198 | `Walk` | text in span |
| `index.html` | 199 | `Mouse` | text in kbd |
| `index.html` | 199 | `Look around` | text in span |
| `index.html` | 200 | `Shift` | text in kbd |
| `index.html` | 200 | `Sprint · car boost` | text in span |
| `index.html` | 201 | `Space` | text in kbd |
| `index.html` | 201 | `Jump (stone 1) · brake in the car` | text in span |
| `index.html` | 202 | `E` | text in kbd |
| `index.html` | 202 | `Read a station · enter or leave the car · close a panel · light a post or draw oil on Lamplighter's Lane` | text in span |
| `index.html` | 203 | `F` | text in kbd |
| `index.html` | 203 | `Repulsor blast (stone 3)` | text in span |
| `index.html` | 204 | `Q` | text in kbd |
| `index.html` | 204 | `Portal hop to the next station (stone 4)` | text in span |
| `index.html` | 205 | `T` | text in kbd |
| `index.html` | 205 | `Torch on / off (comes on by itself after dark)` | text in span |
| `index.html` | 206 | `G` | text in kbd |
| `index.html` | 206 | `Weather: clear → rain → storm → fog → snow` | text in span |
| `index.html` | 207 | `L` | text in kbd |
| `index.html` | 207 | `Plant a lamp where you stand (you carry three)` | text in span |
| `index.html` | 208 | `Lamplighter's Lane` | text in kbd |
| `index.html` | 208 | `Out in ring 3, wedge 4 — the amber LANE dot on the minimap. Oil is the only money there: 10 oil lights a post, a lamp b…` | text in span |
| `index.html` | 209 | `M` | text in kbd |
| `index.html` | 209 | `Fast travel to a station` | text in span |
| `index.html` | 210 | `P` | text in kbd |
| `index.html` | 210 | `Photo mode (freeze, hide the HUD)` | text in span |
| `index.html` | 211 | `N` | text in kbd |
| `index.html` | 211 | `Mute / unmute all sound` | text in span |
| `index.html` | 212 | `V` | text in kbd |
| `index.html` | 212 | `Fullscreen` | text in span |
| `index.html` | 213 | `R` | text in kbd |
| `index.html` | 213 | `Copy a replay link — the address bar becomes a run you can share` | text in span |
| `index.html` | 214 | `Gamepad` | text in kbd |
| `index.html` | 214 | `Left stick moves · A interact · B jump · X dash · Y blast · RB torch` | text in span |
| `index.html` | 215 | `Read the CV` | text in kbd |
| `index.html` | 215 | `The same content as plain text, no walking — the button on the start screen, or add ?read to the URL` | text in span |
| `index.html` | 216 | `H` | text in kbd |
| `index.html` | 216 | `This help` | text in span |
| `index.html` | 217 | `Esc` | text in kbd |
| `index.html` | 217 | `Release the mouse` | text in span |
| `index.html` | 221 | `Look sensitivity` | text in span |
| `index.html` | 226 | `Reduce motion (no camera bob or shake)` | text in span |
| `index.html` | 230 | `Bigger text` | text in span |
| `index.html` | 234 | `Floating stick (on a phone, the stick appears under your thumb; off keeps it in the corner)` | text in span |
| `index.html` | 237 | `Quality` | text in span |
| `index.html` | 239 | `Low — 8 point lights, 512 shadow map, half-resolution bloom, no depth of field` | text in option |
| `index.html` | 240 | `Medium — every point light, 1024 shadow map, no depth of field` | text in option |
| `index.html` | 241 | `High — everything, including depth of field` | text in option |
| `index.html` | 245 | `Save a screenshot` | text in button#share-shot |
| `index.html` | 246 | `Reset progress` | text in button#reset-progress |
| `index.html` | 250 | `Close panel` | aria-label on button#panel-close |
| `index.html` | 252 | `A` | text in div#panel-emblem |
| `index.html` | 262 | `DOOMSDAY` | text in p.loader-title |
| `index.html` | 300 | `Waking the ruins…` | text in p#loader-text |
| `index.html` | 306 | `DOOMSDAY · 3D PORTFOLIO` | text in p.eyebrow |
| `index.html` | 307 | `Prathamesh Kulkarni` | text in h1 |
| `index.html` | 309 | `Full-stack & AI engineer. A walkable 3D CV — click in, then walk to the glowing note.` | text in p.sub |
| `index.html` | 312 | `Click to enter` | text in button#start-btn |
| `index.html` | 313 | `Read the CV as text, without the 3D scene` | aria-label on button#read-btn |
| `index.html` | 313 | `Read the CV` | text in button#read-btn |
| `index.html` | 315 | `WASD to move · mouse to look · E to open a station` | text in p.small |
| `index.html` | 317 | `Classic portfolio ↗` | text in a |
| `index.html` | 319 | `Download résumé ↗` | text in a |
| `index.html` | 327 | `Read the CV` | aria-label on div#read-mode |
| `index.html` | 330 | `READ MODE · THE RECRUITER'S DOOR` | text in p.eyebrow |
| `index.html` | 332 | `Print or save the CV as a PDF` | aria-label on button#read-print |
| `index.html` | 332 | `Print / save as PDF` | text in button#read-print |
| `index.html` | 333 | `Close Read mode and play the 3D scene` | aria-label on button#read-play |
| `index.html` | 333 | `Play ▶` | text in button#read-play |
| `src/config.js` | 37 | `About` | station label |
| `src/config.js` | 38 | `The Chronicler` | station guide |
| `src/config.js` | 43 | `8.74` | station panel html — text in b |
| `src/config.js` | 43 | `CGPA` | station panel html — text in span |
| `src/config.js` | 44 | `2025` | station panel html — text in b |
| `src/config.js` | 44 | `GATE qualified` | station panel html — text in span |
| `src/config.js` | 45 | `200+` | station panel html — text in b |
| `src/config.js` | 45 | `LeetCode solved` | station panel html — text in span |
| `src/config.js` | 46 | `10` | station panel html — text in b |
| `src/config.js` | 46 | `projects shipped` | station panel html — text in span |
| `src/config.js` | 48 | `Software Engineer at Xperate, Pune. B.Tech CSE (2026).` | station panel html — text in p.lead |
| `src/config.js` | 49 | `I build full-stack products with the MERN stack and wire in AI where it earns its place — currently building bespoke so…` | station panel html — text in p |
| `src/config.js` | 56 | `Projects` | station label |
| `src/config.js` | 57 | `The Architect` | station guide |
| `src/config.js` | 62 | `RoomBuddy` | station panel html — text in span.project-name |
| `src/config.js` | 63 | `PG room booking — Socket.IO availability, JWT roles, Razorpay webhook` | station panel html — text in span.project-desc |
| `src/config.js` | 66 | `TiffinSplit` | station panel html — text in span.project-name |
| `src/config.js` | 67 | `Shared meal-cost splitter on Next.js + Supabase` | station panel html — text in span.project-desc |
| `src/config.js` | 70 | `CineMatch` | station panel html — text in span.project-name |
| `src/config.js` | 71 | `Content-based movie recommender, 4,806 titles` | station panel html — text in span.project-desc |
| `src/config.js` | 74 | `flakeguard` | station panel html — text in span.project-name |
| `src/config.js` | 75 | `CLI that finds and ranks flaky tests` | station panel html — text in span.project-desc |
| `src/config.js` | 77 | `See all ten projects →` | station panel html — text in a |
| `src/config.js` | 82 | `Skills` | station label |
| `src/config.js` | 83 | `The Smith` | station guide |
| `src/config.js` | 87 | `Languages` | station panel html — text in p.group-label |
| `src/config.js` | 88 | `TypeScript` | station panel html — text in span.pill |
| `src/config.js` | 88 | `JavaScript` | station panel html — text in span.pill |
| `src/config.js` | 89 | `Java` | station panel html — text in span.pill |
| `src/config.js` | 89 | `Python` | station panel html — text in span.pill |
| `src/config.js` | 89 | `C++` | station panel html — text in span.pill |
| `src/config.js` | 89 | `SQL` | station panel html — text in span.pill |
| `src/config.js` | 90 | `Frontend` | station panel html — text in p.group-label |
| `src/config.js` | 91 | `React` | station panel html — text in span.pill |
| `src/config.js` | 91 | `Next.js` | station panel html — text in span.pill |
| `src/config.js` | 92 | `Angular` | station panel html — text in span.pill |
| `src/config.js` | 92 | `Tailwind CSS` | station panel html — text in span.pill |
| `src/config.js` | 92 | `Vite` | station panel html — text in span.pill |
| `src/config.js` | 93 | `Backend & data` | station panel html — text in p.group-label |
| `src/config.js` | 94 | `Node.js` | station panel html — text in span.pill |
| `src/config.js` | 94 | `Express` | station panel html — text in span.pill |
| `src/config.js` | 94 | `.NET` | station panel html — text in span.pill |
| `src/config.js` | 95 | `MongoDB` | station panel html — text in span.pill |
| `src/config.js` | 95 | `PostgreSQL` | station panel html — text in span.pill |
| `src/config.js` | 95 | `Supabase` | station panel html — text in span.pill |
| `src/config.js` | 96 | `Socket.IO` | station panel html — text in span.pill |
| `src/config.js` | 97 | `Mobile, AI & tooling` | station panel html — text in p.group-label |
| `src/config.js` | 98 | `Flutter` | station panel html — text in span.pill |
| `src/config.js` | 98 | `Rust` | station panel html — text in span.pill |
| `src/config.js` | 99 | `LLM APIs` | station panel html — text in span.pill |
| `src/config.js` | 99 | `GitHub Actions` | station panel html — text in span.pill |
| `src/config.js` | 104 | `Contact` | station label |
| `src/config.js` | 105 | `The Herald` | station guide |
| `src/config.js` | 109 | `Open to full-stack and AI engineering roles.` | station panel html — text in p.lead |
| `src/config.js` | 111 | `Email me` | station panel html — text in a.cta |
| `src/config.js` | 112 | `Download resume ↗` | station panel html — text in a.cta |
| `src/config.js` | 115 | `GitHub` | station panel html — text in a |
| `src/config.js` | 116 | `LinkedIn` | station panel html — text in a |
| `src/config.js` | 117 | `LeetCode` | station panel html — text in a |
| `src/config.js` | 124 | `super jump` | power name (read out in the objective pill) |
| `src/config.js` | 125 | `dash` | power name (read out in the objective pill) |
| `src/config.js` | 126 | `repulsor blast` | power name (read out in the objective pill) |
| `src/config.js` | 127 | `portal hop` | power name (read out in the objective pill) |
| `src/config.js` | 128 | `car boost` | power name (read out in the objective pill) |
| `src/config.js` | 129 | `the gate` | power name (read out in the objective pill) |
| `src/config.js` | 132 | `Clear` | weather name (shown in the HUD) |
| `src/config.js` | 132 | `Rain` | weather name (shown in the HUD) |
| `src/config.js` | 132 | `Storm` | weather name (shown in the HUD) |
| `src/config.js` | 132 | `Fog` | weather name (shown in the HUD) |
| `src/config.js` | 132 | `Snow` | weather name (shown in the HUD) |
| `src/config.js` | 140 | `Find the glowing note` | objective pill (first step: note) |
| `src/config.js` | 141 | `Collect the six stones` | objective pill (first step: stones) |
| `src/config.js` | 142 | `Light the posts on Lamplighter's Lane` | objective pill (first step: lane) |
| `src/content.js` | 12 | `TiffinSplit` | note title |
| `src/content.js` | 13 | `A calculator-only tiffin splitter. Supabase and Vercel, no payments, built because splitting a mess bill should not nee…` | note text |
| `src/content.js` | 16 | `RoomBuddy` | note title |
| `src/content.js` | 17 | `Student room booking around PCMC and Pune — listings, map, booking flow, modelled on Stanza Living and Zolo.` | note text |
| `src/content.js` | 20 | `DigiPanchayat` | note title |
| `src/content.js` | 21 | `A panchayat portal: grievances with NLP, scheme eligibility, OCR form filling, a voice assistant and tax payments.` | note text |
| `src/content.js` | 24 | `This ruin` | note title |
| `src/content.js` | 25 | `three.js, Rapier physics in WASM, a day-night cycle, weather, a boss fight — built free and deployed on GitHub Pages.` | note text |
| `src/content.js` | 28 | `Lamplighter` | note title |
| `src/content.js` | 29 | `A Rust and Bevy roguelike. You carry a lamp and plant it to hold back shadows; oil is the only currency.` | note text |
| `src/content.js` | 32 | `Wanderer` | note title |
| `src/content.js` | 33 | `A GTA-like Lohagad fort game in Rust and Bevy, compiled to WASM and played in the browser.` | note text |
| `src/content.js` | 36 | `Freefall` | note title |
| `src/content.js` | 37 | `An open-source Windows automation agent. I work on the Rust port and the Windows verification path.` | note text |
| `src/content.js` | 40 | `The plain portfolio` | note title |
| `src/content.js` | 41 | `The fast, recruiter-first site — the escape hatch from this ruin. Add ?classic to the URL to jump to it.` | note text |
| `src/content.js` | 49 | `LAMPLIGHTER` | LANE_LORE title |
| `src/content.js` | 51 | `I made a game where the only money is oil and the only thing to buy with it is light.` | LANE_LORE note |
| `src/content.js` | 53 | `You carry one lamp. You can put it down on a post and it burns for a while and pushes the shadows back. Then it goes ou…` | LANE_LORE note |
| `src/content.js` | 55 | `Oil is the only currency. There is no health bar, no coins, no score. You lose by running out of oil, which means you l…` | LANE_LORE note |
| `src/content.js` | 57 | `It is a roguelike, so the run is meant to end. That was the part I had to get used to: the light is supposed to run out.` | LANE_LORE note |
| `src/content.js` | 59 | `This lane is the same game, laid out flat. Nine posts. Forty oil in the big lamp at the end. If you light the lane, the…` | LANE_LORE note |
| `src/content.js` | 61 | `— [date: not stated; the owner must confirm]` | LANE_LORE note |
| `src/content.js` | 64 | `Rust · Bevy · roguelike` | LANE_LORE station |
| `src/content.js` | 66 | `Carry a lamp. Plant it to hold back the shadows. Oil is the only currency.` | LANE_LORE station |
| `src/content.js` | 68 | `The district rule: oil is the only money here too. Ten oil plants a lamp. A lamp burns forty-five seconds. Shadows move…` | LANE_LORE station |
| `src/content.js` | 70 | `Nine posts. One lamp at the end that takes forty oil.` | LANE_LORE station |
| `src/content.js` | 72 | `Built: not stated — the owner must confirm.` | LANE_LORE station |
| `src/game/game.js` | 285 | `${game.stones} / ${game.total}` | textContent assignment (hud.stones.textContent) |
| `src/game/game.js` | 334 | `Aegis shield absorbed the hit — recharging` | objective pill |
| `src/game/game.js` | 345 | `You were overwhelmed — back at the plaza` | objective pill |
| `src/game/game.js` | 416 | `Destroy the sentinel at the castle` | objective pill |
| `src/game/game.js` | 418 | `Stone ${game.stones}/6 — unlocked: ${POWERS[game.stones - 1]}` | objective pill |
| `src/game/game.js` | 443 | `Aegis shield armed — destroy the sentinel at the castle` | objective pill |
| `src/game/game.js` | 445 | `Stone ${game.stones}/6 — unlocked: ${POWERS[game.stones - 1]}` | objective pill |
| `src/game/game.js` | 566 | `Time ${fmtTime(ms)} · best ${fmtTime(game.best)}` | textContent assignment (hud.victoryStats.textContent) |
| `src/game/loop.js` | 525 | `${eVerb} E — drive` | textContent assignment (promptEl.textContent) |
| `src/game/loop.js` | 528 | `${eVerb} E — ${state.nearStation.label}` | textContent assignment (promptEl.textContent) |
| `src/game/wick.js` | 290 | `${LANE_LORE.note} ${LANE_LORE.station}` | textContent assignment (noteText.textContent) |
| `src/game/wick.js` | 313 | `E — draw oil at the wick font` | text literal |
| `src/game/wick.js` | 317 | `E — light this post (${WICK.plantCost} oil)` | text literal |
| `src/game/wick.js` | 318 | `No oil — draw some at a wick font` | text literal |
| `src/main.js` | 136 | `Waking the ruins…` | loading line |
| `src/main.js` | 174 | `Lighting the fog…` | loading line |
| `src/main.js` | 231 | `Raising the monument…` | loading line |
| `src/main.js` | 345 | `Compiling physics…` | loading line |
| `src/main.js` | 366 | `Warming the engine…` | loading line |
| `src/main.js` | 478 | `Replay link copied` | prompt flash |
| `src/main.js` | 667 | `Enter the ruins` | loading line |
| `src/ui/controls.js` | 242 | `Tap to enter` | textContent assignment (startBtn.textContent) |
| `src/ui/controls.js` | 245 | `Full-stack & AI engineer. A walkable 3D CV — tap in, then walk to the glowing note.` | textContent assignment (sub.textContent) |
| `src/ui/controls.js` | 483 | `Tap` | prompt verb (E_VERB) |
| `src/ui/controls.js` | 483 | `Press` | prompt verb (E_VERB) |
| `src/ui/minimap.js` | 76 | `${Math.round(dist)} m` | textContent assignment (markerDist.textContent) |
| `src/ui/minimap.js` | 192 | `LANE` | minimap canvas label |
| `src/ui/readMode.js` | 22 | `Prathamesh Kulkarni` | Read mode profile field (name) |
| `src/ui/readMode.js` | 23 | `Software Engineer` | Read mode profile field (role) |
| `src/ui/readMode.js` | 24 | `Xperate, Pune` | Read mode profile field (employer) |
| `src/ui/readMode.js` | 25 | `Intern from Dec 2025 · full-time from Apr 2026` | Read mode profile field (employerNote) |
| `src/ui/readMode.js` | 26 | `PCMC, Pune` | Read mode profile field (city) |
| `src/ui/readMode.js` | 27 | `B.Tech CSE, DKTE Ichalkaranji` | Read mode profile field (education) |
| `src/ui/readMode.js` | 35 | `GitHub` | Read mode link label |
| `src/ui/readMode.js` | 36 | `LinkedIn` | Read mode link label |
| `src/ui/readMode.js` | 37 | `LeetCode` | Read mode link label |
| `src/ui/readMode.js` | 38 | `Classic portfolio` | Read mode link label |
| `src/ui/readMode.js` | 172 | `Role` | template literal — text in dt |
| `src/ui/readMode.js` | 173 | `Employer` | template literal — text in dt |
| `src/ui/readMode.js` | 174 | `City` | template literal — text in dt |
| `src/ui/readMode.js` | 175 | `Education` | template literal — text in dt |
| `src/ui/readMode.js` | 181 | `Three projects` | template literal — text in h2 |
| `src/ui/readMode.js` | 187 | `Also in the ruins` | template literal — text in h2 |
| `src/ui/readMode.js` | 193 | `Contact` | template literal — text in h2 |
| `src/world/city.js` | 112 | `PRATHAMESH KULKARNI` | monument inscription (carveArc) |
| `src/world/city.js` | 113 | `PRATHAMESH KULKARNI` | monument inscription (carveArc) |
| `src/world/city.js` | 115 | `DOOMSDAY 3D PORTFOLIO` | monument inscription (carveArc) |
| `src/world/city.js` | 116 | `DOOMSDAY 3D PORTFOLIO` | monument inscription (carveArc) |
| `src/world/city.js` | 433 | `Raising the towers…` | loading line |
| `src/world/city.js` | 562 | `Setting the stations…` | loading line |
| `src/world/notes.js` | 150 | `${found} / ${noteItems.length}` | textContent assignment (noteStatEl.textContent) |
| `src/world/secret.js` | 61 | `Secret found — the relic answers only to fog and snow` | objective pill |

## Grouped

| group | strings |
| --- | --- |
| Start screen (the loader and the card) | 22 |
| HUD | 42 |
| Panels and overlays | 120 |
| Notes | 16 |
| Prompts and the objective pill | 21 |
| Errors and setbacks | 3 |
| Read mode | 23 |
| The lane (Lamplighter's Lane) | 14 |
| World text (carved into the monument) | 4 |

### Start screen (the loader and the card) — 22

- `Prathamesh Kulkarni — a 3D portfolio you can walk through` — `index.html:19` (document title (browser tab))
- `DOOMSDAY` — `index.html:262` (text in p.loader-title)
- `Waking the ruins…` — `index.html:300` (text in p#loader-text)
- `DOOMSDAY · 3D PORTFOLIO` — `index.html:306` (text in p.eyebrow)
- `Prathamesh Kulkarni` — `index.html:307` (text in h1)
- `Full-stack & AI engineer. A walkable 3D CV — click in, then walk to the glowing note.` — `index.html:309` (text in p.sub)
- `Click to enter` — `index.html:312` (text in button#start-btn)
- `Read the CV as text, without the 3D scene` — `index.html:313` (aria-label on button#read-btn)
- `Read the CV` — `index.html:313` (text in button#read-btn)
- `WASD to move · mouse to look · E to open a station` — `index.html:315` (text in p.small)
- `Classic portfolio ↗` — `index.html:317` (text in a)
- `Download résumé ↗` — `index.html:319` (text in a)
- `Waking the ruins…` — `src/main.js:136` (loading line)
- `Lighting the fog…` — `src/main.js:174` (loading line)
- `Raising the monument…` — `src/main.js:231` (loading line)
- `Compiling physics…` — `src/main.js:345` (loading line)
- `Warming the engine…` — `src/main.js:366` (loading line)
- `Enter the ruins` — `src/main.js:667` (loading line)
- `Tap to enter` — `src/ui/controls.js:242` (textContent assignment (startBtn.textContent))
- `Full-stack & AI engineer. A walkable 3D CV — tap in, then walk to the glowing note.` — `src/ui/controls.js:245` (textContent assignment (sub.textContent))
- `Raising the towers…` — `src/world/city.js:433` (loading line)
- `Setting the stations…` — `src/world/city.js:562` (loading line)

### HUD — 42

- `PK` — `index.html:114` (text in div.brand)
- `3D` — `index.html:114` (text in div.brand)
- `STONES` — `index.html:116` (text in span)
- `0 / 6` — `index.html:116` (text in b#stat-stones)
- `TIME` — `index.html:117` (text in span)
- `0:00` — `index.html:117` (text in b#stat-time)
- `BEST` — `index.html:118` (text in span)
- `WEATHER` — `index.html:119` (text in span)
- `Clear` — `index.html:119` (text in b#stat-weather)
- `CLOCK` — `index.html:120` (text in span)
- `06:00` — `index.html:120` (text in b#stat-clock)
- `NOTES` — `index.html:121` (text in span)
- `0 / 8` — `index.html:121` (text in b#stat-notes)
- `LAMPS` — `index.html:122` (text in span)
- `3` — `index.html:122` (text in b#stat-lamps)
- `OIL` — `index.html:123` (text in span)
- `60` — `index.html:123` (text in b#stat-oil)
- `Collect the six stones` — `index.html:126` (text in div#objective)
- `SENTINEL` — `index.html:128` (text in span)
- `Minimap showing the stations, the car and you` — `index.html:132` (aria-label on canvas#minimap)
- `N` — `index.html:133` (text in span.minimap-n)
- `WASD move · mouse look · E interact · T torch · G weather · H help · Esc release` — `index.html:139` (text in div.hint)
- `left thumb moves · drag to look · E acts` — `index.html:143` (text in div#gesture-hint)
- `Landscape works — turn the phone upright for one-thumb play` — `index.html:148` (text in span#rotate-hint-text)
- `Dismiss the rotate hint` — `index.html:149` (aria-label on button#rotate-hint-close)
- `How to play` — `index.html:151` (aria-label on button#help-btn)
- `Blast` — `index.html:157` (aria-label on button#btn-blast)
- `Dash` — `index.html:158` (aria-label on button#btn-dash)
- `Jump` — `index.html:159` (aria-label on button#btn-jump)
- `Plant a lamp` — `index.html:160` (aria-label on button#btn-plant)
- `Fullscreen` — `index.html:164` (aria-label on button#btn-fullscreen)
- `Interact` — `index.html:166` (aria-label on button#act)
- `E` — `index.html:166` (text in button#act)
- `PHOTO MODE · P to exit` — `index.html:184` (text in div#photo-hint)
- `Clear` — `src/config.js:132` (weather name (shown in the HUD))
- `Rain` — `src/config.js:132` (weather name (shown in the HUD))
- `Storm` — `src/config.js:132` (weather name (shown in the HUD))
- `Fog` — `src/config.js:132` (weather name (shown in the HUD))
- `Snow` — `src/config.js:132` (weather name (shown in the HUD))
- `${game.stones} / ${game.total}` — `src/game/game.js:285` (textContent assignment (hud.stones.textContent))
- `${Math.round(dist)} m` — `src/ui/minimap.js:76` (textContent assignment (markerDist.textContent))
- `${found} / ${noteItems.length}` — `src/world/notes.js:150` (textContent assignment (noteStatEl.textContent))

### Panels and overlays — 120

- `DOOMSDAY CLEARED` — `index.html:171` (text in p.eyebrow)
- `The sentinel falls.` — `index.html:172` (text in h2#victory-title)
- `Play again` — `index.html:174` (text in button#victory-btn)
- `Fast travel` — `index.html:179` (text in h2#travel-title)
- `Press M or Esc to close` — `index.html:181` (text in p.travel-hint)
- `Close help` — `index.html:192` (aria-label on button#help-close)
- `How to play` — `index.html:193` (text in h2#help-title)
- `Follow the ▲ marker: it points at the nearest glowing note until you have one, then at the six stones round the plaza.…` — `index.html:194` (text in p.help-lead)
- `W A S D` — `index.html:198` (text in kbd)
- `Walk` — `index.html:198` (text in span)
- `Mouse` — `index.html:199` (text in kbd)
- `Look around` — `index.html:199` (text in span)
- `Shift` — `index.html:200` (text in kbd)
- `Sprint · car boost` — `index.html:200` (text in span)
- `Space` — `index.html:201` (text in kbd)
- `Jump (stone 1) · brake in the car` — `index.html:201` (text in span)
- `E` — `index.html:202` (text in kbd)
- `Read a station · enter or leave the car · close a panel · light a post or draw oil on Lamplighter's Lane` — `index.html:202` (text in span)
- `F` — `index.html:203` (text in kbd)
- `Repulsor blast (stone 3)` — `index.html:203` (text in span)
- `Q` — `index.html:204` (text in kbd)
- `Portal hop to the next station (stone 4)` — `index.html:204` (text in span)
- `T` — `index.html:205` (text in kbd)
- `Torch on / off (comes on by itself after dark)` — `index.html:205` (text in span)
- `G` — `index.html:206` (text in kbd)
- `Weather: clear → rain → storm → fog → snow` — `index.html:206` (text in span)
- `L` — `index.html:207` (text in kbd)
- `Plant a lamp where you stand (you carry three)` — `index.html:207` (text in span)
- `Lamplighter's Lane` — `index.html:208` (text in kbd)
- `Out in ring 3, wedge 4 — the amber LANE dot on the minimap. Oil is the only money there: 10 oil lights a post, a lamp b…` — `index.html:208` (text in span)
- `M` — `index.html:209` (text in kbd)
- `Fast travel to a station` — `index.html:209` (text in span)
- `P` — `index.html:210` (text in kbd)
- `Photo mode (freeze, hide the HUD)` — `index.html:210` (text in span)
- `N` — `index.html:211` (text in kbd)
- `Mute / unmute all sound` — `index.html:211` (text in span)
- `V` — `index.html:212` (text in kbd)
- `Fullscreen` — `index.html:212` (text in span)
- `R` — `index.html:213` (text in kbd)
- `Copy a replay link — the address bar becomes a run you can share` — `index.html:213` (text in span)
- `Gamepad` — `index.html:214` (text in kbd)
- `Left stick moves · A interact · B jump · X dash · Y blast · RB torch` — `index.html:214` (text in span)
- `Read the CV` — `index.html:215` (text in kbd)
- `The same content as plain text, no walking — the button on the start screen, or add ?read to the URL` — `index.html:215` (text in span)
- `H` — `index.html:216` (text in kbd)
- `This help` — `index.html:216` (text in span)
- `Esc` — `index.html:217` (text in kbd)
- `Release the mouse` — `index.html:217` (text in span)
- `Look sensitivity` — `index.html:221` (text in span)
- `Reduce motion (no camera bob or shake)` — `index.html:226` (text in span)
- `Bigger text` — `index.html:230` (text in span)
- `Floating stick (on a phone, the stick appears under your thumb; off keeps it in the corner)` — `index.html:234` (text in span)
- `Quality` — `index.html:237` (text in span)
- `Low — 8 point lights, 512 shadow map, half-resolution bloom, no depth of field` — `index.html:239` (text in option)
- `Medium — every point light, 1024 shadow map, no depth of field` — `index.html:240` (text in option)
- `High — everything, including depth of field` — `index.html:241` (text in option)
- `Save a screenshot` — `index.html:245` (text in button#share-shot)
- `Reset progress` — `index.html:246` (text in button#reset-progress)
- `Close panel` — `index.html:250` (aria-label on button#panel-close)
- `A` — `index.html:252` (text in div#panel-emblem)
- `About` — `src/config.js:37` (station label)
- `The Chronicler` — `src/config.js:38` (station guide)
- `8.74` — `src/config.js:43` (station panel html — text in b)
- `CGPA` — `src/config.js:43` (station panel html — text in span)
- `2025` — `src/config.js:44` (station panel html — text in b)
- `GATE qualified` — `src/config.js:44` (station panel html — text in span)
- `200+` — `src/config.js:45` (station panel html — text in b)
- `LeetCode solved` — `src/config.js:45` (station panel html — text in span)
- `10` — `src/config.js:46` (station panel html — text in b)
- `projects shipped` — `src/config.js:46` (station panel html — text in span)
- `Software Engineer at Xperate, Pune. B.Tech CSE (2026).` — `src/config.js:48` (station panel html — text in p.lead)
- `I build full-stack products with the MERN stack and wire in AI where it earns its place — currently building bespoke so…` — `src/config.js:49` (station panel html — text in p)
- `Projects` — `src/config.js:56` (station label)
- `The Architect` — `src/config.js:57` (station guide)
- `RoomBuddy` — `src/config.js:62` (station panel html — text in span.project-name)
- `PG room booking — Socket.IO availability, JWT roles, Razorpay webhook` — `src/config.js:63` (station panel html — text in span.project-desc)
- `TiffinSplit` — `src/config.js:66` (station panel html — text in span.project-name)
- `Shared meal-cost splitter on Next.js + Supabase` — `src/config.js:67` (station panel html — text in span.project-desc)
- `CineMatch` — `src/config.js:70` (station panel html — text in span.project-name)
- `Content-based movie recommender, 4,806 titles` — `src/config.js:71` (station panel html — text in span.project-desc)
- `flakeguard` — `src/config.js:74` (station panel html — text in span.project-name)
- `CLI that finds and ranks flaky tests` — `src/config.js:75` (station panel html — text in span.project-desc)
- `See all ten projects →` — `src/config.js:77` (station panel html — text in a)
- `Skills` — `src/config.js:82` (station label)
- `The Smith` — `src/config.js:83` (station guide)
- `Languages` — `src/config.js:87` (station panel html — text in p.group-label)
- `TypeScript` — `src/config.js:88` (station panel html — text in span.pill)
- `JavaScript` — `src/config.js:88` (station panel html — text in span.pill)
- `Java` — `src/config.js:89` (station panel html — text in span.pill)
- `Python` — `src/config.js:89` (station panel html — text in span.pill)
- `C++` — `src/config.js:89` (station panel html — text in span.pill)
- `SQL` — `src/config.js:89` (station panel html — text in span.pill)
- `Frontend` — `src/config.js:90` (station panel html — text in p.group-label)
- `React` — `src/config.js:91` (station panel html — text in span.pill)
- `Next.js` — `src/config.js:91` (station panel html — text in span.pill)
- `Angular` — `src/config.js:92` (station panel html — text in span.pill)
- `Tailwind CSS` — `src/config.js:92` (station panel html — text in span.pill)
- `Vite` — `src/config.js:92` (station panel html — text in span.pill)
- `Backend & data` — `src/config.js:93` (station panel html — text in p.group-label)
- `Node.js` — `src/config.js:94` (station panel html — text in span.pill)
- `Express` — `src/config.js:94` (station panel html — text in span.pill)
- `.NET` — `src/config.js:94` (station panel html — text in span.pill)
- `MongoDB` — `src/config.js:95` (station panel html — text in span.pill)
- `PostgreSQL` — `src/config.js:95` (station panel html — text in span.pill)
- `Supabase` — `src/config.js:95` (station panel html — text in span.pill)
- `Socket.IO` — `src/config.js:96` (station panel html — text in span.pill)
- `Mobile, AI & tooling` — `src/config.js:97` (station panel html — text in p.group-label)
- `Flutter` — `src/config.js:98` (station panel html — text in span.pill)
- `Rust` — `src/config.js:98` (station panel html — text in span.pill)
- `LLM APIs` — `src/config.js:99` (station panel html — text in span.pill)
- `GitHub Actions` — `src/config.js:99` (station panel html — text in span.pill)
- `Contact` — `src/config.js:104` (station label)
- `The Herald` — `src/config.js:105` (station guide)
- `Open to full-stack and AI engineering roles.` — `src/config.js:109` (station panel html — text in p.lead)
- `Email me` — `src/config.js:111` (station panel html — text in a.cta)
- `Download resume ↗` — `src/config.js:112` (station panel html — text in a.cta)
- `GitHub` — `src/config.js:115` (station panel html — text in a)
- `LinkedIn` — `src/config.js:116` (station panel html — text in a)
- `LeetCode` — `src/config.js:117` (station panel html — text in a)
- `Time ${fmtTime(ms)} · best ${fmtTime(game.best)}` — `src/game/game.js:566` (textContent assignment (hud.victoryStats.textContent))

### Notes — 16

- `TiffinSplit` — `src/content.js:12` (note title)
- `A calculator-only tiffin splitter. Supabase and Vercel, no payments, built because splitting a mess bill should not nee…` — `src/content.js:13` (note text)
- `RoomBuddy` — `src/content.js:16` (note title)
- `Student room booking around PCMC and Pune — listings, map, booking flow, modelled on Stanza Living and Zolo.` — `src/content.js:17` (note text)
- `DigiPanchayat` — `src/content.js:20` (note title)
- `A panchayat portal: grievances with NLP, scheme eligibility, OCR form filling, a voice assistant and tax payments.` — `src/content.js:21` (note text)
- `This ruin` — `src/content.js:24` (note title)
- `three.js, Rapier physics in WASM, a day-night cycle, weather, a boss fight — built free and deployed on GitHub Pages.` — `src/content.js:25` (note text)
- `Lamplighter` — `src/content.js:28` (note title)
- `A Rust and Bevy roguelike. You carry a lamp and plant it to hold back shadows; oil is the only currency.` — `src/content.js:29` (note text)
- `Wanderer` — `src/content.js:32` (note title)
- `A GTA-like Lohagad fort game in Rust and Bevy, compiled to WASM and played in the browser.` — `src/content.js:33` (note text)
- `Freefall` — `src/content.js:36` (note title)
- `An open-source Windows automation agent. I work on the Rust port and the Windows verification path.` — `src/content.js:37` (note text)
- `The plain portfolio` — `src/content.js:40` (note title)
- `The fast, recruiter-first site — the escape hatch from this ruin. Add ?classic to the URL to jump to it.` — `src/content.js:41` (note text)

### Prompts and the objective pill — 21

- `super jump` — `src/config.js:124` (power name (read out in the objective pill))
- `dash` — `src/config.js:125` (power name (read out in the objective pill))
- `repulsor blast` — `src/config.js:126` (power name (read out in the objective pill))
- `portal hop` — `src/config.js:127` (power name (read out in the objective pill))
- `car boost` — `src/config.js:128` (power name (read out in the objective pill))
- `the gate` — `src/config.js:129` (power name (read out in the objective pill))
- `Find the glowing note` — `src/config.js:140` (objective pill (first step: note))
- `Collect the six stones` — `src/config.js:141` (objective pill (first step: stones))
- `Light the posts on Lamplighter's Lane` — `src/config.js:142` (objective pill (first step: lane))
- `Destroy the sentinel at the castle` — `src/game/game.js:416` (objective pill)
- `Stone ${game.stones}/6 — unlocked: ${POWERS[game.stones - 1]}` — `src/game/game.js:418` (objective pill)
- `Aegis shield armed — destroy the sentinel at the castle` — `src/game/game.js:443` (objective pill)
- `Stone ${game.stones}/6 — unlocked: ${POWERS[game.stones - 1]}` — `src/game/game.js:445` (objective pill)
- `${eVerb} E — drive` — `src/game/loop.js:525` (textContent assignment (promptEl.textContent))
- `${eVerb} E — ${state.nearStation.label}` — `src/game/loop.js:528` (textContent assignment (promptEl.textContent))
- `E — draw oil at the wick font` — `src/game/wick.js:313` (text literal)
- `E — light this post (${WICK.plantCost} oil)` — `src/game/wick.js:317` (text literal)
- `Replay link copied` — `src/main.js:478` (prompt flash)
- `Tap` — `src/ui/controls.js:483` (prompt verb (E_VERB))
- `Press` — `src/ui/controls.js:483` (prompt verb (E_VERB))
- `Secret found — the relic answers only to fog and snow` — `src/world/secret.js:61` (objective pill)

### Errors and setbacks — 3

- `Aegis shield absorbed the hit — recharging` — `src/game/game.js:334` (objective pill)
- `You were overwhelmed — back at the plaza` — `src/game/game.js:345` (objective pill)
- `No oil — draw some at a wick font` — `src/game/wick.js:318` (text literal)

### Read mode — 23

- `Read the CV` — `index.html:327` (aria-label on div#read-mode)
- `READ MODE · THE RECRUITER'S DOOR` — `index.html:330` (text in p.eyebrow)
- `Print or save the CV as a PDF` — `index.html:332` (aria-label on button#read-print)
- `Print / save as PDF` — `index.html:332` (text in button#read-print)
- `Close Read mode and play the 3D scene` — `index.html:333` (aria-label on button#read-play)
- `Play ▶` — `index.html:333` (text in button#read-play)
- `Prathamesh Kulkarni` — `src/ui/readMode.js:22` (Read mode profile field (name))
- `Software Engineer` — `src/ui/readMode.js:23` (Read mode profile field (role))
- `Xperate, Pune` — `src/ui/readMode.js:24` (Read mode profile field (employer))
- `Intern from Dec 2025 · full-time from Apr 2026` — `src/ui/readMode.js:25` (Read mode profile field (employerNote))
- `PCMC, Pune` — `src/ui/readMode.js:26` (Read mode profile field (city))
- `B.Tech CSE, DKTE Ichalkaranji` — `src/ui/readMode.js:27` (Read mode profile field (education))
- `GitHub` — `src/ui/readMode.js:35` (Read mode link label)
- `LinkedIn` — `src/ui/readMode.js:36` (Read mode link label)
- `LeetCode` — `src/ui/readMode.js:37` (Read mode link label)
- `Classic portfolio` — `src/ui/readMode.js:38` (Read mode link label)
- `Role` — `src/ui/readMode.js:172` (template literal — text in dt)
- `Employer` — `src/ui/readMode.js:173` (template literal — text in dt)
- `City` — `src/ui/readMode.js:174` (template literal — text in dt)
- `Education` — `src/ui/readMode.js:175` (template literal — text in dt)
- `Three projects` — `src/ui/readMode.js:181` (template literal — text in h2)
- `Also in the ruins` — `src/ui/readMode.js:187` (template literal — text in h2)
- `Contact` — `src/ui/readMode.js:193` (template literal — text in h2)

### The lane (Lamplighter's Lane) — 14

- `LAMPLIGHTER` — `src/content.js:49` (LANE_LORE title)
- `I made a game where the only money is oil and the only thing to buy with it is light.` — `src/content.js:51` (LANE_LORE note)
- `You carry one lamp. You can put it down on a post and it burns for a while and pushes the shadows back. Then it goes ou…` — `src/content.js:53` (LANE_LORE note)
- `Oil is the only currency. There is no health bar, no coins, no score. You lose by running out of oil, which means you l…` — `src/content.js:55` (LANE_LORE note)
- `It is a roguelike, so the run is meant to end. That was the part I had to get used to: the light is supposed to run out.` — `src/content.js:57` (LANE_LORE note)
- `This lane is the same game, laid out flat. Nine posts. Forty oil in the big lamp at the end. If you light the lane, the…` — `src/content.js:59` (LANE_LORE note)
- `— [date: not stated; the owner must confirm]` — `src/content.js:61` (LANE_LORE note)
- `Rust · Bevy · roguelike` — `src/content.js:64` (LANE_LORE station)
- `Carry a lamp. Plant it to hold back the shadows. Oil is the only currency.` — `src/content.js:66` (LANE_LORE station)
- `The district rule: oil is the only money here too. Ten oil plants a lamp. A lamp burns forty-five seconds. Shadows move…` — `src/content.js:68` (LANE_LORE station)
- `Nine posts. One lamp at the end that takes forty oil.` — `src/content.js:70` (LANE_LORE station)
- `Built: not stated — the owner must confirm.` — `src/content.js:72` (LANE_LORE station)
- `${LANE_LORE.note} ${LANE_LORE.station}` — `src/game/wick.js:290` (textContent assignment (noteText.textContent))
- `LANE` — `src/ui/minimap.js:192` (minimap canvas label)

### World text (carved into the monument) — 4

- `PRATHAMESH KULKARNI` — `src/world/city.js:112` (monument inscription (carveArc))
- `PRATHAMESH KULKARNI` — `src/world/city.js:113` (monument inscription (carveArc))
- `DOOMSDAY 3D PORTFOLIO` — `src/world/city.js:115` (monument inscription (carveArc))
- `DOOMSDAY 3D PORTFOLIO` — `src/world/city.js:116` (monument inscription (carveArc))

## What the script reads, and what it does not

It reads, by regex, the patterns the repo uses for player-facing copy:

- the visible text and the `aria-label` / `alt` / `placeholder` / `title` attributes of `index.html`, plus the `<title>`
- `textContent` and `innerHTML` assignments in `src/**/*.js`, and any template literal that is markup
- `STATIONS` (`label`, `guide`, `html`) and `FIRST_STEPS`, `POWERS`, `WEATHERS` in `src/config.js`
- `NOTES` and `LANE_LORE` in `src/content.js`
- `PROFILE` and `LINKS` in `src/ui/readMode.js`
- `setLoading(...)`, `setObjective(...)`, `promptFlash`, `fillText(...)`, `E_VERB`
- `carveArc(...)` — the inscription cut into the monument's texture in `src/world/city.js`

It does not read: HTML comments, the `<script>` blocks (including the JSON-LD), the
SEO `<meta>` descriptions and the `console.warn` fallbacks — a player never sees
them — CSS, the numbers and keys in the code, or any string a file builds at runtime
out of parts (a template literal that interpolates `${…}` is skipped, since the words
are not a literal). Files it cannot parse are skipped rather than thrown on.

The `errors` group is every string that reports a setback rather than a step forward
(the prompt and objective copy that names a loss, an empty oil reserve or a blocked
action). The game has no crash or WebGL-unsupported message today: when the renderer
cannot start, nothing is shown to the player. Not stated anywhere in the repo —
there is simply no such string.
