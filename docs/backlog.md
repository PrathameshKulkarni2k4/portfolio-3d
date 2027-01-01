# Backlog

Ideas that are not scheduled and not started. Nothing here is a promise — it is
a place to put the thought down so it stops competing with the work in front.

- **Fix the stale hero comment.** `src/game/hero.js` and `src/main.js` still
  call the hero "three.js Soldier, MIT"; the shipped `public/models/hero.glb`
  is the Carve Lanternhill archaeologist under CC0 (see `ATTRIBUTION.md`).
  Docs-only change.
- **A test count in CI.** `npm test` prints `# pass 268`; nothing checks that
  the count only goes up. A one-line grep in `test.yml` would catch a
  accidentally-deleted test file.
- **Prefers-reduced-motion.** Done at startup: the game reads
  `matchMedia("(prefers-reduced-motion: reduce)")` and uses it as the default
  for the reduce-motion setting; the intro fly-in, the camera bob, the screen
  shake and the CSS animations now respect it. **Still open:** bloom, the
  lightning flash (no flash-rate cap) and the weather particles ignore it. See
  `docs/accessibility.md`.
- **`test/terrain.test.js` is 31 lines.** It covers `terrainHeight()`, and
  `test/physics.test.js` now samples the heightfield collider built from it —
  the one pair that must agree (see `ARCHITECTURE.md`, rule 7). The visual
  terrain mesh itself is still untested.
- **Run the M6 playtest.** `docs/first-minute.md` and `docs/playtest.md` are
  written, and the first-minute fixes are in, but nobody has sat five strangers
  down yet. The results table in `docs/playtest.md` is empty — the 4-of-5
  acceptance test is unproven until it is filled in. Needs a human facilitator.
