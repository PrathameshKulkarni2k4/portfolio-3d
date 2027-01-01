# For hiring managers — portfolio-3d in one screen

**What this is.** A playable 3D portfolio. You walk a neon plaza in the browser
and read four stations (About, Projects, Skills, Contact). It is built with
three.js + Rapier physics (WASM), bundled by Vite, and it is a real codebase:
7,280 lines across 35 source modules, 6,003 lines of tests in 32 test files,
plus CI, a browser smoke test and two deploy targets.

**What to click.**

1. **Play it:** <https://prathameshkulkarni2k4.github.io/portfolio-3d/>
   (Click the start button, then **WASD** to move, mouse to look, **E** to open
   the station you are standing on, **Esc** to release the cursor, **Shift** to
   sprint.)
2. **Read the code:** `src/main.js` is the wiring (541 lines); `src/core/`,
   `src/game/`, `src/world/`, `src/ui/` hold the modules.
3. **Run the tests** (about 2 seconds, no browser):

   ```bash
   npm install
   npm test        # 329 node:test cases, all passing
   npm run check:budget  # after a build: the gzip budget for the JS bundle
   ```

4. **Run the slow one** (about a minute, needs a build first):

   ```bash
   npm run build && npm run test:browser
   ```

**Four things worth noticing.**

1. **Boundary rules that hold.** Only `src/main.js` imports the engine, the
   physics and the loaders. Every other module is a factory —
   `createLoop(state, deps)`, `createCar(state, deps)`, `createWeather(scene, deps)` —
   that receives what it needs as arguments instead of importing it. The result
   is a dependency graph with no cycles: apart from `config.js` and `audio.js`,
   no module under `src/` imports another. See
   [ARCHITECTURE.md](ARCHITECTURE.md#boundary-rules).

2. **Tests that don't need a browser or a GPU.** `npm test` runs
   `node --test test/` — **329 cases, 329 pass, 0 fail** on Node 20. No test
   touches WebGL. Each one hands the module under test a fake `deps` object and
   a stub `document`, and stubs are installed *before* a dynamic
   `await import(...)` so the module sees them at load time. See
   [ARCHITECTURE.md](ARCHITECTURE.md#the-fake-deps-test-pattern).

3. **A headless smoke test that boots the real bundle.**
   `scripts/smoke.browser.test.js` builds `dist/`, serves it over a throwaway
   `node:http` server, loads it in headless Chromium (software WebGL) and
   asserts the game actually comes up — no page errors, the loader reaches
   "Enter the ruins", the hero clips are bound. It is deliberately kept out of
   `npm test` because it takes about a minute, and it never sets storm weather
   because that spawns rain, lightning and the chaser and is too heavy for a
   headless run.

4. **A release pipeline with a reason behind it.** Three workflows in
   `.github/workflows/`: `test.yml` runs `npm test`, `npm run build` and then
   `npm run test:browser` on every push to `main` and every pull request;
   `pages.yml` deploys `dist/` to GitHub Pages on every push to `main`;
   `vercel-release.yml` deploys to Vercel **only** on a `v*` tag or by hand,
   because the Vercel free plan has a small daily build quota — so Pages is the
   continuous target and Vercel is the stable release.

**Where to look next:** [ARCHITECTURE.md](ARCHITECTURE.md) for the rules and
the review checklist, [ATTRIBUTION.md](ATTRIBUTION.md) for asset licences,
[docs/backlog.md](docs/backlog.md) for what is not built yet.

**Contact:** Prathamesh Kulkarni — prathameshkulkarni22092004@gmail.com —
<https://github.com/PrathameshKulkarni2k4>
