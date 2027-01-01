# Backlog

Ideas that are not scheduled and not started. Nothing here is a promise — it is
a place to put the thought down so it stops competing with the work in front.

- **Split `src/main.js`.** It is 1191 lines and the only file with the whole
  assembly in it. Candidate seams: the minimap (~line 780 onwards) and the
  accessibility settings block (~line 1028). Both are self-contained and would
  be the first two modules to move out.
- **Fix the stale hero comment.** `src/game/hero.js` and `src/main.js` still
  call the hero "three.js Soldier, MIT"; the shipped `public/models/hero.glb`
  is the Carve Lanternhill archaeologist under CC0 (see `ATTRIBUTION.md`).
  Docs-only change.
- **A test count in CI.** `npm test` prints `# pass 166`; nothing checks that
  the count only goes up. A one-line grep in `test.yml` would catch a
  accidentally-deleted test file.
- **Prefers-reduced-motion.** The intro fly-in, the screen shake and the bloom
  all ignore it today. `matchMedia("(prefers-reduced-motion: reduce)")` is
  already the pattern used for `(pointer: coarse)` in `src/core/engine.js`.
- **`test/terrain.test.js` is 31 lines.** It covers `terrainHeight()` but not
  the heightfield collider built from it in `main.js` — the one pair that must
  agree (see `ARCHITECTURE.md`, rule 7).
