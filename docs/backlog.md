# Backlog

Ideas that are not scheduled and not started. Nothing here is a promise — it is
a place to put the thought down so it stops competing with the work in front.

- **Fix the stale hero comment.** `src/game/hero.js` and `src/main.js` still
  call the hero "three.js Soldier, MIT"; the shipped `public/models/hero.glb`
  is the Carve Lanternhill archaeologist under CC0 (see `ATTRIBUTION.md`).
  Docs-only change.
- **A test count in CI.** `npm test` prints `# pass 315`; nothing checks that
  the count only goes up. A one-line grep in `test.yml` would catch a
  accidentally-deleted test file.
- **Prefers-reduced-motion.** Done at startup: the game reads
  `matchMedia("(prefers-reduced-motion: reduce)")` and uses it as the default
  for the reduce-motion setting; the intro fly-in, the camera bob, the screen
  shake and the CSS animations now respect it. **Still open:** bloom, the
  lightning flash (no flash-rate cap) and the weather particles ignore it. See
  `docs/accessibility.md`.
- **The M5 acceptance wording says "CC0 or MIT" for every asset.** Four files
  under `public/draco/` are Apache-2.0 (that is what upstream Draco is) and
  three the owner wrote himself are all-rights-reserved. Every file does have a
  row and a stated licence, and `test/content.test.js` enforces that. The
  criterion itself needs restating — see `docs/content-audit.md`.
- **`test/terrain.test.js` is 31 lines.** It covers `terrainHeight()`, and
  `test/physics.test.js` now samples the heightfield collider built from it —
  the one pair that must agree (see `ARCHITECTURE.md`, rule 7). The visual
  terrain mesh itself is still untested.
- **Lamplighter's Lane is a vertical slice, not the whole chapter.** What is
  built (Volume 2, district 1 — ring 3, wedge 4): the pad, the lane ribbon, the
  building rows, the nine dead posts, the Shadow Well rim, the Wicket Gate and
  the landmark lamp, with their colliders; the oil counter; the 0.35 s plant
  hold for 10 oil; the 45 s burn with its 8 s dim; 4 of the chapter's 9 shadow
  volumes (advance 1.2, recede 2.0, −5 oil and a 3-unit push, snuff at 0 oil
  with a respawn at the gate on 20 oil); the lore card at the landmark.
  **Still open:** the 8-oil burn-off payout, the Oil Stair, Wick & Tallow
  Stall, Keeper's Hut, Tally Post, the Bell of Third Watch, the 40-oil pour and
  its 1.2 s relight sweep, the long wick, the 4-point-light cap and the glow
  sprites, the audio voices, the shadow volumes' scrolling front-edge shader
  (the front is a flat violet plate for now), the oil ring at the hero's feet,
  and the mobile pass. See `src/world/lane.js` and `src/game/wick.js`.
