## 5. The economy of time

A collectible is not paid for in points. There is no score in this build. What
a collectible costs is **seconds** — of walking, of holding a key, of standing
at a basin, of reading a panel that will not wait — and every one of those
costs is a number in the source. This section takes the four real time costs
the code implements (travel, the note panel, the lamp burn, the oil drip and
lockout) and reduces them to exchange rates: seconds of play per stone, per
note, per lamp lit, per oil unit.

Two rules apply throughout. **Where the code fixes a number, the number is
quoted with its line** — no figure here is a playtest value, because the
playtest has not been run (`docs/playtest.md`). **Where a rate is a design
choice the code merely enacts, it is marked:** `not stated` means the constant
exists but no document, comment or test says why it has that value; `proposed`
means the figure is this chapter's suggestion and is not in the build.

### 5.1 The five clocks

The build keeps five clocks, and they are not synchronised. Three of them are
driven by the frame's `dt`, one by `performance.now()`, and one by the player's
reading speed.

| clock | what it measures | driven by | where | resolution |
| --- | --- | --- | --- | --- |
| **run clock** | the whole run, start button to win | `performance.now()` difference | `src/game/game.js:268`–`270` | floored to whole seconds for the HUD (`fmtTime`, `game.js:258`–`263`) |
| **simulation clock** | physics and every timer in the table below | `dt`, clamped to 0.05 s | `src/game/loop.js:165` | 1/60 s fixed steps (`loop.js:211`–`221`) |
| **panel clock** | how long a note or a lore card stays on screen | `dt` | `src/world/notes.js:150`–`153`; `src/game/wick.js:291`–`294` | 8 s and 14 s |
| **lamp clock** | the burn of a lane lamp | `dt` | `src/game/lamps.js:97`–`112` | 45 s, dimming over the last 8 |
| **oil clock** | the drip and the draw lockout | `dt` | `src/game/wick.js:171`–`180`, `:337` | 0.5 oil/s; 3 s |

The run clock is the only one the player sees, and it is the only one that does
**not** slow down. `dt = Math.min(raw, 0.05)` (`loop.js:165`) means that below
20 fps the world advances at most 50 ms per rendered frame while the HUD keeps
counting real seconds from `game.startAt` (`src/ui/controls.js:90`). Every
timer in the lamp, oil and panel clocks therefore stretches under load and the
time-trial does not. On the sandbox this chapter was written on, which renders
at about 0.4 fps, the stretch is twentyfold; on a 60 fps machine the clamp never
bites. The asymmetry is a fact of the code, not a claim about intent.

### 5.2 The travel clock

Three numbers set what a second of movement is worth, and one easing curve
sets what a burst is worth.

| how you move | speed | where |
| --- | --- | --- |
| walk | 5.5 u/s | `loop.js:334` (`keys.has("ShiftLeft") ? 9 : 5.5`) |
| sprint (`ShiftLeft`) | 9 u/s | `loop.js:334` |
| dash | ×3 while `now < game.dashUntil` | `loop.js:333`–`334`, `game.js:445`–`452` |
| car | 24 u/s | `src/game/car.js:28` (`maxSpeed: 24`) |
| car boost (`ShiftLeft`, ≥ 5 stones) | ×1.5, so 36 u/s | `car.js:314`, `:317` |

The dash is not the 3 × 0.3 s its constants suggest. The velocity is eased into
its target every frame with `ease = 1 - Math.pow(0.0009, dt)`
(`loop.js:392`–`394`), a time constant of 0.143 s at 60 fps, and the dash
window is only 0.3 s (`game.js:450`) with a 1.2 s cooldown (`game.js:449`).
Simulating the loop's own easing over one 1.2 s cycle — 0.3 s of dash target 27
then 0.9 s of target 9, starting from 9 — the hero peaks at **23.06 u/s**, not
27, and covers **16.2 u** in the cycle against **10.8 u** for sprinting alone:
a 50 % gain, not a 200 % one. The dash also requires two stones (`game.js:446`),
so this is the speed a player has after their second pickup, not before it.

Distances come from the seeded placement code, not from a map. The six stones
sit on a ring of radius `13 + sr() * 12`, i.e. **13–25 u** from the plaza centre
(`game.js:82`), 60° apart with up to ±0.275 rad of jitter (`game.js:81`). The
eight notes sit on a ring of `15 + nr() * 9`, i.e. **15–24 u** (`notes.js:83`),
45° apart with up to 0.6 rad of jitter (`notes.js:82`), each pulled inward in
1 m steps until its pickup circle clears every tower (`notes.js:45`–`59`). The
player spawns at **(0, 1.1, 12)** (`src/core/physics.js:76`).

A 20,000-seed sweep of those two generators, with a nearest-neighbour tour
starting from the spawn, gives the walking distances below. The note figures are
an **upper bound**: `clearOfTowers` only ever moves a note inward, toward the
spawn, and the sweep does not apply it. Both figures are straight-line: the
tower ring is r 22–44 (`notes.js:14`–`16`), which the outer stones at r 22–25
overlap, so the real path is longer.

| route | min | p10 | median | p90 | max |
| --- | --- | --- | --- | --- | --- |
| spawn → nearest note | 3.0 | 5.1 | **8.2 u** | 11.3 | 15.4 |
| spawn → nearest stone | 1.0 | 3.9 | **8.3 u** | 12.3 | 16.9 |
| spawn → all 8 notes (tour) | 85.9 | 103.0 | **111.7 u** | 120.1 | 134.7 |
| spawn → all 6 stones (tour) | 68.3 | 90.9 | **102.7 u** | 113.7 | 141.4 |
| spawn → the Wicket Gate (fixed) | — | — | **53.75 u** | — | — |
| gate → Lamplighter's Lamp (fixed) | — | — | **21.35 u** | — | — |

The gate is at r 48, θ 202.5° (`config.js:167`, `:170`), i.e. (−44.35, −18.37);
the lane's own spine runs 20.53 u from r 50 to r 68 (`config.js:182`–`190`,
summed by `lane.js:147`–`152`). The nearest-note median of 8.2 u agrees with the
4–13 m range `docs/first-minute.md` records over 50 seeds.

### 5.3 Seconds per stone

The stone pickup radius is 1.9 u (`game.js:545`), so the last 1.9 u of every
leg need not be walked. With a median tour of 102.7 u over six stones:

```
travel per stone  = 102.7 / 6                  = 17.1 u
walking per stone = (17.1 - 1.9) / 5.5         = 2.8 s
sprinting per stone = (17.1 - 1.9) / 9         = 1.7 s
```

So **one stone is worth about 17 units of walking, or 2–3 seconds of it**, plus
whatever the bots charge on the way. The four bots patrol rings of 13, 16, 19
and 22 u at 0.22–0.37 rad/s (`game.js:145`–`153`) — the same annulus the stones
and the notes occupy — and a touch costs 12 health (`game.js:561`) with a 0.9 s
damage gate (`game.js:316`). At 0 health the player is put back at the spawn
with full health (`game.js:330`–`334`), which costs the whole walk again. The
sentinel is worth 14 health a touch (`game.js:595`).

The sixth stone is the expensive one, because it opens the gate and arms the
sentinel (`game.js:422`–`431`) and the win then needs four repulsor blasts of
25 damage each against 100 health (`game.js:469`, `:254`) at a 0.55 s cooldown
(`game.js:458`), from within 45 u and inside a 0.82 dot cone (`game.js:468`).
The blasts need three stones to be unlocked (`game.js:455`).

### 5.4 Seconds per note

A note is not free the moment it is picked up. Collection is automatic inside
2.2 u (`notes.js:133`), and the pickup opens the note panel for **8 seconds**
(`notes.js:118`) with the panel text set from `src/content.js`.

| cost | value | where |
| --- | --- | --- |
| walking, per note | (111.7 / 8 − 2.2) / 5.5 = **2.3 s** | §5.2, `notes.js:133` |
| sprinting, per note | (111.7 / 8 − 2.2) / 9 = **1.4 s** | §5.2 |
| panel time, per note | **8.0 s** | `notes.js:118` |
| words per note | 16–21, **150 words for all eight** | `src/content.js` `NOTES` |

Reading is the dominant cost, and the code's 8 s is almost exactly a 200 wpm
read of a median 19-word note: 19 / 200 × 60 = 5.7 s. At 200 wpm the eight
notes are 45 s of reading against 12.4 s of sprinting to reach them — **78 % of
the cost of the note economy is the panel, not the walk**. At 300 wpm the
reading drops to 30 s and the ratio is 71 %.

Two facts about the panel matter for the clock, both read from the code.

- **The panel does not pause anything.** `isPanelOpen()` is true only for a
  station panel (`src/ui/interaction.js:34`, `:46`, `:93`), and the note panel
  never sets it. The run clock is `performance.now()` and keeps counting;
  movement is not gated (`loop.js:340` tests `getPanelOpen()`); the bots and the
  sentinel keep updating. Reading is paid for in run time.
- **The panel hides itself after 8 s** (`notes.js:150`–`153`). A slow reader who
  misses it cannot reopen it in the 3D view; the same text is available in Read
  mode (`?read`, `src/ui/readMode.js`), which is outside the run entirely.

The lane's lore card is the outlier. `LANE_LORE` is **251 words** (179 in
`note`, 72 in `station`), it opens within 3.2 u of the landmark
(`config.js:201`, `wick.js:284`), and it hides after **14 s** (`wick.js:289`).
14 s at 251 words is a 1,075 wpm reading rate. A 200 wpm reader needs 75 s. The
card is the one piece of text in the build that the panel clock cannot pay for,
and there is no second chance at it in the same life.

### 5.5 Seconds per lamp lit

The lane's lamps are the only thing oil buys. Every number is in `WICK`
(`config.js:228`–`252`) and `LANE` (`config.js:162`–`202`).

| quantity | value | where |
| --- | --- | --- |
| cost to light one post | 10 oil | `config.js:231` (`plantCost: 10`) |
| hold to light it | 0.35 s | `config.js:232` (`holdTime: 0.35`) |
| burn time | 45 s | `config.js:233` (`burnTime: 45`) |
| light radius | 7.0 u | `config.js:234` (`lampRadius: 7.0`) |
| posts in the lane | 9 | `config.js:179` (`postCount: 9`) |
| reach to plant | 2.2 u | `config.js:200` (`plantRange: 2.2`) |
| reach to draw oil | 2.6 u | `config.js:247` (`refillRange: 2.6`) |
| reach for the drip | 2.2 u | `config.js:250` (`dripRange: 2.2`) |
| dim window before it dies | 8 s | `lamps.js:34` (`DIM_TIME = 8`) |

Posts are at `((i + 0.6) / 9) × laneLength` along the spine, alternating sides by
`postOffset = 2.1` (`lane.js:260`–`266`, `config.js:180`), which puts them
4.78–5.14 u apart — **0.87–0.93 s of walking at 5.5 u/s**. Adding the 0.35 s
hold, one post costs about **1.25 s of player time plus 10 oil**. The nine-post
row is 90 oil and about 11 s of planting, before the walk from the gate.

The oil side of the exchange:

```
drip:   0.5 oil/s                       (config.js:251)
        10 oil / 0.5 oil/s        = 20.0 s standing at a font
draw:   20 oil per press, 3 s lockout   (config.js:248, :249)
        20 / 3                    =  6.7 oil/s while the key is being tapped
        10 oil at that rate       =  1.5 s of lockout
```

So **one lamp lit is 20 s of standing at a wick font, or 1.5 s of key-tapping,
and it buys 45 s of a 7-unit light**. The drip-to-burn ratio is 45 / 20 = 2.25:
the font gives back a little more than twice the time it takes. The
key-tap-to-burn ratio is 30:1, which is the single most generous conversion in
the build. Whether 2.25 or 30 is the intended rate is **not stated**.

The burn is a real 45 s of light and an irreversible 10 oil. `wick.js` sets
`post.lit = true` when the post is planted (`:216`) and resets it in exactly
one place: `respawn()` (`:261`). `lamps.js` sets the *lamp's* `lit` false when
the burn runs out (`:103`) — which is what stops the light and stops the shadow
volumes being held (`wick.js:27`–`33` tests `l.lit === false`) — but the post
stays `lit` in `wick.js` for the rest of the life. `nearestPost` skips lit posts
(`wick.js:190`), so **a burnt-out post cannot be re-lit until the player is
snuffed**, and `respawn()` is the only thing that clears the row. That makes
the nine posts a one-way spend of 90 oil per life rather than a 90-oil-per-45-
seconds upkeep bill, and it makes the snuff the only reset button in the
district.

The three lamps the player carries (`MAX_LAMPS = 3`, `lamps.js:17`) are outside
this economy entirely. They are planted with no `burn` option, so `burn` is `0`
(`lamps.js:50`), they go into `placedLamps` rather than `timedLamps`
(`lamps.js:91`–`92`), `updateLamps` never touches them (`:97`), they cost no
oil and they are written into the save (`:134`). They are permanent and free, and
they do not hold a shadow volume — `volumeLit` is called on `planted` only
(`wick.js:137`–`139`).

### 5.6 Seconds per oil unit

Taking the drip as the base unit of oil income:

| one oil is worth | arithmetic | where |
| --- | --- | --- |
| 0.5 s of dripping | 1 / 0.5 | `config.js:251` |
| 0.15 s of key-tap lockout | 3 s / 20 oil | `config.js:248`–`249` |
| 4.5 s of lane lamp light | 45 s / 10 oil | `config.js:231`, `:233` |
| 0.2 of a shadow hit | 1 / 5 | `config.js:237` (`hitCost: 5`) |
| 0.5 s of a snuff | 1.0 s fade, all oil gone | `config.js:243`, `wick.js:373` |

| the reserve | oil | buys | where |
| --- | --- | --- | --- |
| start of a life | 60 | 6 posts = 270 s of light | `config.js:230` |
| after a snuff | 20 | 2 posts = 90 s of light | `config.js:242` |
| cap | 100 | 10 posts = 450 s of light — more than the lane has | `config.js:229` |
| the whole row | 90 | 9 posts; 1.5 reserves, so two draws from a cold start | `config.js:179`, `:231` |

A shadow hit is 5 oil (`config.js:237`) and a 3 u push over 0.25 s
(`config.js:238`–`239`) with a 0.8 s cooldown (`:240`) and a 1.2 u touch radius
(`:241`) — 10 s of dripping per hit. A snuff is a 1.0 s fade (`:243`) and then
`respawn()` (`wick.js:254`–`275`): every post dark, every front back to 0, oil
set to 20, player back at the gate. **Oil is not persisted.** `createWick`'s
deps carry no `save` (`wick.js:44`), so a reload restores 60 oil whatever the
lane was doing. The carried lamps are persisted; the oil is not.

The shadow fronts the oil is spent against advance at 1.2 u/s in the dark and
recede at 2.0 u/s under a lit lamp, capped at 16 u (`config.js:235`–`236`,
`:244`, `wick.js:38`–`41`). The four volume stations sit at 0.32, 0.5, 0.66 and
0.82 of the lane's length (`config.js:192`), and each front runs toward the
gate (`lane.js:403`–`409`). Their straight-line distance to the gate, and the
time a front left alone needs to reach it:

| volume | at s = | distance to gate | time to reach the gate | nearest post | posts within 7.0 u |
| --- | --- | --- | --- | --- | --- |
| 0 | 6.57 u | 8.46 u | **7.0 s** | post 2, 2.50 u | 0, 1, 2, 3, 4, 5 |
| 1 | 10.27 u | 11.76 u | **9.8 s** | post 4, 2.11 u | 1, 2, 3, 4, 5, 6 |
| 2 | 13.55 u | 14.88 u | **12.4 s** | post 5, 2.14 u | 3, 4, 5, 6, 7, 8 |
| 3 | 16.84 u | 17.91 u | **14.9 s** | post 7, 2.16 u | 4, 5, 6, 7, 8 |

Every volume's nearest post is 2.11–2.50 u away, well inside the 7.0 u radius,
and each post covers four to six of the four volumes — the light radius is
generous enough that a single well-placed lamp holds more than one front. The
16 u cap is reached in 13.3 s, so a front that is ignored parks at the cap
rather than running forever.

### 5.7 What a minute of play buys

Sixty seconds of wall clock on the HUD, at the rates above:

| the minute spent | what 60 s buys | arithmetic |
| --- | --- | --- |
| walking | 330 u | 60 × 5.5 |
| sprinting | 540 u — 5.3 stone tours | 60 × 9 |
| sprinting with a dash each 1.2 s (≥ 2 stones) | 810 u | 60 × 13.5 (§5.2) |
| reading notes | 7.5 note panels; all eight need 64 s | 8 × 8 s (`notes.js:118`) |
| standing at a wick font | 30 oil = 3 posts = 135 s of light | 60 × 0.5; 30 / 10 × 45 |
| tapping the draw key | 400 oil of demand against a 100 cap | 60 / 3 × 20 |
| in the car | 1,440 u | 60 × 24 |
| in the car, boosted (≥ 5 stones) | 2,160 u | 60 × 36 |

The two statements the numbers will support:

- **A minute is more than a stone tour.** The whole six-stone tour is 102.7 u,
  11.4 s at a sprint. A minute of travel is 5.3 of those. What makes the run
  long is not distance; it is the sentinel, the bots, the reading and the
  player's own navigation.
- **A minute is not enough to read the game.** All eight note panels at their
  own 8 s are 64 s, and the lane's lore card alone would be 75 s at 200 wpm.
  The text is the only part of the build whose cost the code does not control.

The arithmetic floor for a win — every leg at a sprint, straight lines, no
obstacles, no bots, the sentinel taken the moment it appears:

```
stone tour, p10           90.9 / 9            = 10.1 s
approach to blast range   (75 - 45) / 9       =  3.3 s   (worst case, §5.3)
three blast cooldowns     3 × 0.55            =  1.7 s
                                            ----------
                                              ~15.1 s
```

The 3.6 s fly-in (`loop.js:12`) is inside the run clock (`controls.js:90`–`91`)
but is not a movement lock: `walk()` runs every fixed step regardless
(`loop.js:211`–`221`). So the floor is about 15 s, a clean run is nearer a
minute, and a first-timer is several minutes. **The last two figures are
estimates**; they rest on the geometry above and on nothing else.

### 5.8 Which of these rates is a design choice

Everything in `WICK` and `LANE` is a constant with no stated rationale — the
chapter can say what the rates are and not why they were chosen.

| rate | value | status |
| --- | --- | --- |
| 10 oil per post | `config.js:231` | **not stated** — no comment, no test pins it |
| 45 s burn | `config.js:233` | **not stated** |
| 0.5 oil/s drip | `config.js:251` | **not stated** |
| 20 oil per draw, 3 s lockout | `config.js:248`–`249` | **not stated** |
| 60 start oil, 100 cap, 20 respawn oil | `config.js:230`, `:229`, `:242` | **not stated** |
| 7.0 u lamp radius | `config.js:234` | **not stated** |
| 1.2 / 2.0 u/s shadow front | `config.js:235`–`236` | **not stated** |
| 5 oil a hit | `config.js:237` | **not stated** |
| 8 s note panel, 14 s lore card | `notes.js:118`, `wick.js:289` | **not stated** |
| target session length | — | **not stated** — no figure anywhere in the tree |
| target rate of stones or notes per minute | — | **not stated** |
| "one stone per 20 s of travel, one note per 8 s of reading" | — | **proposed** by this chapter as a way to state the budget; not in the build |
| a 90-oil row that can be re-lit | — | **proposed**; today a post is consumed for the life (§5.5) |
| a lore card sized to its 14 s panel | — | **proposed**; today 251 words against 14 s |

---

## 6. The session-shape table

What can a player actually reach in a session of a given length, in the build as
it stands? Every cell below is either a number read from the source or an
explicit estimate. The estimate column says what the estimate rests on.

The world is seeded from the date and hour — `worldSeed` is
`Number(new Date().toISOString().slice(0, 13).replace(/\D/g, "")) % 100000`
(`config.js:23`–`24`) — so **two sessions in the same hour are the same map**,
and the distances in §5.2 hold for the whole hour.

| session | the HUD reads | what is plausibly reached | the numbers behind it | confidence |
| --- | --- | --- | --- | --- |
| **1 min** | `TIME 0:59` | the first note; one to three stones; the walk to the gate and the first lamp lit | nearest note 8.2 u median → 1.5 s walk + 8 s panel; nearest stone 8.3 u → 1.5 s; spawn → gate 53.75 u → 9.8 s at 5.5 u/s; 60 start oil lights 6 posts without any drawing | **measured** (distances) + **estimate** (a stranger's pace; `docs/first-minute.md` puts the first note at 1–3 s of walking) |
| **3 min** | `TIME 2:59` | all six stones; the gate opens and the sentinel arms; a win is on the table | 6-stone tour 102.7 u → 11.4 s sprint; sentinel 100 hp / 25 per blast = 4 blasts at 0.55 s; blast needs 3 stones (`game.js:455`), 45 u range and a 0.82 cone (`game.js:468`) | **measured** (arithmetic floor ~15 s) + **estimate** (a first run will not be clean) |
| **5 min** | `TIME 4:59` | a win, the eight notes, and one pass down the lane | 8-note tour 111.7 u → 12.4 s sprint + 8 × 8 s of panels = 76 s; lane: 53.75 u in + 11 s of planting 9 posts + 90 oil (60 start + 2 draws at 3 s lockout) | **estimate** — rests on the sums, not on a playtest |
| **10 min** | `TIME 9:59` | the same content, replayed — but only after a page reload | `game.finished` is never cleared (`game.js:514`–`531`); "Play again" is `location.reload()` (`src/main.js:497`). Within the same hour the reload gives the same seeded map | **measured** (the reload rule) + **estimate** (whether a player bothers) |
| **20 min** | `TIME 19:59` | nothing new. The build has no system that generates content: six stones, eight notes, nine posts, four shadow volumes, one sentinel | the full inventory is the sum of the constants in `config.js:162`–`202` and `game.js:52`; oil is not persisted (`wick.js:44`), the posts reset only on a snuff, the lamps persist in the save | **measured** |

Three things the table makes visible.

1. **The build is a five-minute experience with a fifteen-second floor.** The
   whole of the content is a 102.7 u stone tour, a 111.7 u note tour, a 20.53 u
   lane and one sentinel. Five minutes is where the sums land.
2. **The lane is not a win.** There is no completion state for it: nothing
   checks whether all nine posts are lit, and `win()` (`game.js:514`) is
   reachable only through the sentinel. The district's only exit is the snuff.
3. **A second run costs a reload**, and inside the same hour it is the same
   map. The session that exceeds five minutes is a session of repetition, not
   of new content.

---

## 7. Acceptance test

Steps a tester can run by hand in a browser, in order, with no test runner and
no screenshots. Each step names what to look for; a failure of any check means
the collectible economy has changed and this chapter needs re-reading. The
console is the only tool used, and every value read from it is a value the code
exposes on `window.__p3d` (`src/main.js:586`).

**Setup.** `npm ci && npm run build && npm run preview`, or `npm run dev`, and
open the page in a desktop browser with the console available. Start from a
clean profile: DevTools → Application → Local Storage → delete every `p3d-*`
key, then reload. Confirm the console shows no errors on load.

1. **The counters are the ones this chapter describes.** Before pressing start,
   the HUD reads `STONES 0 / 6`, `TIME 0:00`, `BEST —`, `NOTES 0 / 8`,
   `LAMPS 3`, `OIL 60` (`index.html:103`–`110`). In the console,
   `__p3d.wick.getOil()` returns `60` — the `startOil` of `config.js:230`.
2. **Oil is not in the save.** `JSON.parse(localStorage.getItem("p3d-save"))`
   has the five keys `version`, `stones`, `notes`, `lamps`, `best` and no oil
   field (`save.js:28`). Plant a lamp, reload, and `OIL` is back to `60`.
3. **The walking speed is 5.5, and 9 with Shift.** Stand in the open plaza.
   In the console: `const a = __p3d.playerBody.translation()`; hold `W` for a
   full three seconds; `const b = __p3d.playerBody.translation()`;
   `Math.hypot(b.x - a.x, b.z - a.z)` should read about 15.7 units — 5.5 × 3
   less the 0.143 s easing ramp (`loop.js:392`). Repeat with `ShiftLeft` held
   and it should read about 25.7 (`loop.js:334`).
4. **The first note is the cheap win.** Walk into the nearest note (the `▲`
   marker points at it until one is taken, `src/ui/minimap.js:54`–`55`). The
   note panel appears, `NOTES` ticks to `1 / 8`, and
   `__p3d.noteItems.filter((n) => n.taken).length` is `1`. The marker's distance
   readout before the walk should be a single digit — the median is 8 m
   (`minimap.js:76`).
5. **The panel is on a clock and the run clock is not.** With the note panel
   open, watch `TIME`: it keeps counting. The panel disappears on its own about
   8 s after the pickup (`notes.js:118`). `TIME` must be 8 s further on than it
   was at the pickup.
6. **The stone radius is 1.9.** Walk to within about two metres of a stone and
   it is taken; `__p3d.stones.filter((s) => s.taken).length` increments
   (`game.js:545`). No key press is needed.
7. **The lane's start oil lights six posts.** Walk, or use the console to place
   the hero at the gate: `__p3d.playerBody.setTranslation({ x: -44.35, y: 3.1,
   z: -18.37 }, true)`. Read `OIL 60`. Hold `E` at each post for about half a
   second (`WICK.holdTime` is 0.35 s, `config.js:232`). After each, `OIL` drops
   by 10 and `__p3d.wick.posts.filter((p) => p.lit).length` goes up by one. The
   seventh post must refuse: `OIL` reads `0` after six, and the prompt switches
   to `No oil — draw some at a wick font` (`wick.js:315`).
8. **The drip is 0.5 a second.** Stand within 2.2 u of a wick font and press
   nothing. Note `__p3d.wick.getOil()` at a known moment and again 10 s later:
   it should have risen by about 5 (`config.js:251`). Read the counter: it is
   rounded for display (`wick.js:75`), so use the console value for the rate.
9. **The draw is 20 with a 3 s lockout.** Press `E` at the font twice within
   one second. The first press adds 20; the second does nothing. Wait 3 s and
   press again: another 20 (`config.js:248`–`249`).
10. **The burn is 45 s and the post does not come back.** Light one post and
    start a stopwatch. The lamp's light and its bulb dim over the last 8 s
    (`lamps.js:34`, `:108`–`110`) and it is dark at 45 s. Then, in the console,
    `__p3d.wick.planted[0].lit` is `false` but
    `__p3d.wick.posts.find((p) => p.lit)` is still a post — the post stays
    consumed for the life (§5.5). Stand at that post: there is no
    `E — light this post (10 oil)` prompt.
11. **The row is 90 oil.** Nine posts at 10 each. From the gate's 60 oil, two
    draws are needed: `60 + 20 + 20 = 100`, leaving 10.
12. **A snuff is the only reset.** Let the oil run to 0 (or draw it to 0 and
    stand still). After a 1.0 s fade (`config.js:243`) the hero is back at the
    gate, `OIL` reads `20`, every post is dark and
    `__p3d.wick.posts.filter((p) => p.lit).length` is `0` (`wick.js:254`–`275`).
    `TIME` has not stopped at any point.
13. **A win is four blasts.** Take all six stones: the gate disappears, the
    sentinel appears at (0, 5, −56) (`game.js:210`), the objective reads
    `Aegis shield armed — destroy the sentinel at the castle` (`game.js:431`).
    Four `F` presses aimed at it, 0.55 s apart, within 45 u, end the run
    (`game.js:469`, `:474`). The victory line reads `Time m:ss · best m:ss`
    (`game.js:529`).
14. **The note panel does not appear in the lane's lore card window.** Walk to
    within 3.2 u of the landmark at r 68, θ 210°: the panel opens for 14 s with
    a 251-word text (`wick.js:284`–`289`). Time it. A 200 wpm reader will not
    finish it — that is the finding, not a failure of the test.
15. **The lane has no completion state.** Light all nine posts. Nothing on
    screen changes, no objective is set, and `win()` is not reachable from the
    lane: a grep of `src/` for a check on the post count returns nothing.

A failure of any check above means one of the constants in §5 has moved. The
values to compare against are the tables in §5.1–§5.6, all of which carry the
file and line they were read from.

---

## 8. What is not stated

- **What a minute of play is supposed to buy.** There is no target anywhere in
  the tree: no comment, no test, no line in `docs/plan-queue.md` (the V4.4 entry
  at `:71`–`:72` says "what a minute of play should buy, the session-shape
  table" and nothing more), and no figure in `docs/playtest.md`. **Not stated.**
- **A target session length.** Nothing in the code or the docs says whether the
  game is meant to be a three-minute run or a twenty-minute one. **Not stated.**
- **Any target economy rate** — stones per minute, notes per minute, oil per
  minute. **Not stated.**
- **Why 10 oil plants a lamp, and why a lamp burns 45 s.** The two numbers set
  the whole of the lane's economy and neither carries a comment. **Not stated.**
- **Why the drip is 0.5 oil/s and the draw is 20 with a 3 s lockout** — a 30:1
  ratio between the two ways of getting oil. **Not stated.**
- **Whether the two oil incomes are meant to differ that much**, or whether the
  drip is a fallback for a player who cannot find the key. **Not stated.**
- **Whether a burnt-out post is meant to be re-lightable.** `post.lit` is set
  at `wick.js:216` and cleared only in `respawn()` at `:261`; no comment says
  whether that is the design or an oversight, and no test asserts either.
  **Not stated.**
- **Whether the 8 s note panel is meant to be a reading budget.** 8 s is very
  close to a 200 wpm read of the median note (5.7 s) but nothing says the
  number was chosen that way. **Not stated.**
- **Whether the lane's 251-word lore card is meant to be read in 14 s.** The
  text and the timeout are in two different files (`src/content.js:48`,
  `wick.js:289`) and neither refers to the other. **Not stated.**
- **Whether oil is meant to persist.** It does not (`wick.js:44` carries no
  `save`), while the three carried lamps do (`lamps.js:134`) and the best time
  does (`game.js:525`). **Not stated.**
- **Whether the lane is meant to have a completion state.** Nothing checks the
  nine posts, and there is no objective string for finishing the district.
  **Not stated.**
- **What the Lamplighter's Lamp at r 68, θ 210° is for.** Its glass has
  `emissiveIntensity: 0` (`lane.js:346`) and nothing in `wick.js` ever lights
  it. The lore card in `content.js` says "One lamp at the end that takes forty
  oil" — there is no 40-oil mechanic anywhere in `src/`: `WICK` (`config.js:228`
  –`252`) has no such cost and no code path subtracts 40 oil. **Not stated**
  which of the two is correct.
- **Whether the shadow volumes are meant to be held by the lamps the player
  carries.** They are not: `litLampNear` reads `planted` only
  (`wick.js:137`–`139`), which holds the lane's own timed lamps. **Not stated**
  whether that is deliberate.
- **Whether the note ring's tower-clearance rule is meant to keep the notes
  where they are.** `clearOfTowers` moves a note inward only (`notes.js:45`
  –`59`), so a note can end up at the same radius as another. No test pins the
  distribution. **Not stated.**
- **Whether the 0.05 s `dt` clamp is known to stretch the lamp and oil timers
  below 20 fps** while the run clock keeps real time (`loop.js:165`). Nothing
  in `docs/perf.md` or the suite mentions it. **Not stated.**

---

Line numbers above were read at commit `726f497` of `volumes/end-to-end` on
2 January 2027. Distances in §5.2, §5.5 and §6 were computed from the placement
code in `src/config.js`, `src/game/game.js`, `src/world/notes.js` and
`src/world/lane.js` over 20,000 seeds; the arithmetic in §5.3–§5.7 is shown in
full so it can be re-run by hand.
