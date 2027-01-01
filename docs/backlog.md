# Backlog

Ideas that are not scheduled and not started. Nothing here is a promise — it is
a place to put the thought down so it stops competing with the work in front.

- **Fix the stale hero comment.** `src/game/hero.js` and `src/main.js` still
  call the hero "three.js Soldier, MIT"; the shipped `public/models/hero.glb`
  is the Carve Lanternhill archaeologist under CC0 (see `ATTRIBUTION.md`).
  Docs-only change.
- **A test count in CI.** `npm test` prints `# pass 235`; nothing checks that
  the count only goes up. A one-line grep in `test.yml` would catch a
  accidentally-deleted test file.
- **Prefers-reduced-motion.** The intro fly-in, the screen shake and the bloom
  all ignore it today. `matchMedia("(prefers-reduced-motion: reduce)")` is
  already the pattern used for `(pointer: coarse)` in `src/core/engine.js`.
- **`test/terrain.test.js` is 31 lines.** It covers `terrainHeight()`, and
  `test/physics.test.js` now samples the heightfield collider built from it —
  the one pair that must agree (see `ARCHITECTURE.md`, rule 7). The visual
  terrain mesh itself is still untested.
