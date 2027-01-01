# Volume 2, Chapter 1 — Lamplighter's Lane

District C2. Ring 3, wedge 4. The first district of Volume 2, and the first
place where the lamp you have been carrying is the only money you have. Every
number below is read from the code that ships: `LANE` and `WICK` in
`src/config.js`, `src/world/lane.js`, `src/game/wick.js`, `src/game/lamps.js`.
Anything the code does not settle is written "not stated".

## 1. Placement

θ is the bearing from the +X axis in the XZ plane — `atan2(z, x)`, in degrees —
so a point at radius `r` and bearing `θ` is `x = cos θ · r`, `z = sin θ · r`.
`bearingDeg()` and `inLaneWedge()` in `src/config.js` are the one place that
convention is written down in code.

Wedge 4 is the 45° sector from **180° to 225°**, which puts the district in the
`-x/-z` quarter, across the plaza from the camp at θ ≈ 52°. Ring 3 is the outer
ring, **r 48 to r 72**: 48 clears the ring road at r 46 and the city towers,
which stop at r 44; 72 stays inside the 120 half-extent of the ground slab in
`src/core/physics.js`.

The pad is cut flat at **y = 2.0**. `terrainHeight()` over this wedge runs from
−0.01 to 3.38, so the chapter's proposed pad height of 8.0 would have floated;
2.0 sits just above the ring road at the gate, with a 2-unit ramp from r 46 up
to the gate at r 48 and a retaining verge at r 70–72 where the hill is higher
than the pad. The lane's colliders are plain data, built by `core/physics.js`.

Named points: the **Wicket Gate** at r 48, θ 202.5° (−44.35, −18.37), an empty
iron bracket at 2.9 above it — no lamp in it, which is the point; the
**Lamplighter's Lamp**, the landmark and the lore card, at r 68, θ 210°
(−58.89, −34.00); and the **Shadow Well** at r 60.16, θ 209.75°, a sunken circle
7 units across.

The lane runs along a seven-point spine from r 50, θ 202.5° to r 68, θ 210°,
measuring **20.53 units**; the chapter's waypoint table calls it 22. It is **6
units wide** (`laneHalfWidth` 3.0), walled 5.8 high and 1.1 thick either side.

## 2. The Wick Rule

Oil is the only currency. There is no health bar, no coins, no score.

**The reserve.** The player carries between **0 and 100** oil and starts with
**60** — the `oil` number in `src/game/wick.js` and the `#stat-oil` counter in
the HUD, which sits next to `#stat-lamps` and reads a whole number.

**Planting.** Standing within **2.2 units** of one of the nine dead posts and
pressing the interact key (`E`, or the touch plant button) starts a **0.35 s**
hold; when it completes the plant costs **10 oil**, and with under 10 nothing
happens at all. A planted lamp is asked for a **45 s** burn, the pad height, a
warm point light (`0xffb65c`, intensity 6, distance 14) and a floor pool of
radius 7. It is not one of the three lamps you carry: it is not counted in
`#stat-lamps` and not saved across reloads.

**Burning down.** The burn timer lives in `src/game/lamps.js`: over the last
**8 s** of its 45 the glass dims from emissive 2.4 to 0.3 and the light falls
with it, then at zero the lamp goes dark and the dark comes back.

**Being hit.** A shadow front that touches the player (within **1.2 units**)
costs **5 oil**, pushes them **3.0 units** away over **0.25 s** and locks out
for **0.8 s**. **Being snuffed.** At 0 oil: a **1.0 s** fade, every lane lamp
out, every shadow front reset, and a respawn at the Wicket Gate with **20 oil**.

## 3. The oil economy

Oil comes from the lane's three **wick fonts** — stone basins of radius 0.5 at
0.122, 0.456 and 0.789 of the lane's length, 2.1 units to one side, each midway
between two posts and away from the nearer one (the closest font–post pair is
1.13 units apart). Two ways to fill the reserve, and only these two:

| source | value |
| --- | --- |
| a draw — the interact key at a font (within 2.6 units) | **+20 oil**, then a **3 s** lockout |
| a drip — standing at a font (within 2.2 units) | **+0.5 oil a second** |

Both stop at the 100 cap, and a draw at a full reserve does nothing. Nothing in
the plaza fills the reserve. So 60 oil is six lamps, or ninety seconds of light.

## 4. The shadow volumes

Four volumes are seeded along the lane at 0.32, 0.5, 0.66 and 0.82 of its
length. Each is a dark shell — a 6-wide, 2.6-tall box with a hard edge plate —
whose front is the boundary between the lane and the dark, recomputed **per
frame** from the lamp list:

- a lit lamp within the **7.0-unit** lamp radius of the volume's origin makes
  the front **recede at 2.0 u/s**;
- otherwise it **advances at 1.2 u/s**, capped at 16 units — the lane's own
  length is the real limit;
- the front never goes below 0, so a volume collapses onto its origin and hides
  when fully pushed back.

A front that reaches the player is the hit above. That is what "planting a lamp
pushes the dark back" means literally: the boundary is a number that moves with
lamp state, every frame.

## 5. What the player sees walking in

The minimap carries an amber **LANE** dot clamped to its rim — the map is 42
units across, so the lane is an edge marker until you are in it. Walk to the dot
and the hill rises to a 2-unit ramp, the Wicket Gate at the top, and beyond it
the lane: six units wide, wall-high buildings either side, nine iron posts with
empty cages, three oil fonts in stone basins, four dark shells standing in the
road with a violet edge on each front.

The prompt does the rest: inside the wedge, the first-step hint "Light the
posts on Lamplighter's Lane" until the first lamp is lit; at a dead post, "E —
light this post (10 oil)" or "No oil — draw some at a wick font"; at a font, "E
— draw oil at the wick font". The Lamplighter's Lamp opens the LAMPLIGHTER lore
card; the help panel carries the lane on the interact row and on a row of its
own.

## 6. Acceptance test

1. **"Walking out to wedge 4 shows the lane."** `test/lane.test.js` builds the
   district with no DOM and no Rapier: the gate and landmark at the points
   above, every spine point, post, font, volume and collider inside r 48–72 and
   θ 180–225°, the pad never more than 2.5 above the hill nor buried by more
   than 1.2. The minimap test asserts the LANE dot is clamped to the rim.
2. **"Planting a lamp pushes the dark back."** `test/wick.test.js` plants a lamp
   at a dead post and asserts the front goes from 1.2 to 0 at 2.0 u/s under it,
   then advances again at 1.2 u/s when the lamp's `lit` goes false; `stepFront()`
   and `volumeLit()` are tested alone at 6.9 and 7.1 units.
3. **"The oil counter is visible."** `#stat-oil` sits in `index.html` next to
   `#stat-lamps`, which keeps its own text and its own tests. The wick tests
   assert the counter reads 60 at the start, 50 after a plant, 30 after a draw
   and 100 at the cap.

Run them with `npm run build && npm test`; the build comes first because one
SEO test reads `dist/`.

## 7. What is not stated

Who lights the first lamp, what the people on the lane call it, and the lore
card's date — the card itself reads "not stated; the owner must confirm".
