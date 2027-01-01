# portfolio-3d

A game-like 3D portfolio: walk a neon plaza and read four stations (About, Projects, Skills, Contact).

## Hiring manager? Start here

You have about five minutes. In that order:

1. **Play it** — <https://prathameshkulkarni2k4.github.io/portfolio-3d/>
2. **Run the tests** — `npm install && npm test` → **312 node:test cases, all
   passing**, in about two seconds, with no browser and no GPU.
3. **Read the one-pager** — [RECRUITER.md](RECRUITER.md): what this is, what to
   click, and four things worth noticing.
4. **Read the design rules** — [ARCHITECTURE.md](ARCHITECTURE.md): the boundary
   rules and why each exists, a "where does new code go" table, the fake-deps
   test pattern, and a review checklist.

Also: [ATTRIBUTION.md](ATTRIBUTION.md) for every asset under `public/` and its
licence, [docs/perf.md](docs/perf.md) for the performance budget (frame budget,
quality tiers, and the gzip size CI enforces), [docs/accessibility.md](docs/accessibility.md)
for the accessibility audit, [docs/first-minute.md](docs/first-minute.md) for
what a stranger sees in the first sixty seconds, [docs/playtest.md](docs/playtest.md)
for the five-tester protocol that measures it, and [docs/backlog.md](docs/backlog.md)
for what is not built yet.

## Stack

- **three.js** — WebGL renderer, UnrealBloomPass post-processing
- **Rapier** (`@dimforge/rapier3d-compat`) — WASM physics: capsule character controller, building colliders, autostep and snap-to-ground
- **Vite** — build

## Run

```bash
npm install
npm run dev      # local dev
npm run build    # static site in dist/
```

## Tests

```bash
npm test           # node:test unit and regression tests (no browser)
npm run check:budget  # after a build: the gzip budget for the JS bundle
npm run test:browser  # loads the built game in headless chromium (slow, ~1 min)
```

## Controls

WASD to move, mouse to look, E to open the station you are standing on, Esc to release the cursor, Shift to sprint.

## Deploy

Static site — `dist/` deploys to Vercel, GitHub Pages or any static host.
