# portfolio-3d

A game-like 3D portfolio: walk a neon plaza and read four stations (About, Projects, Skills, Contact).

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
npm run test:browser  # loads the built game in headless chromium (slow, ~1 min)
```

## Controls

WASD to move, mouse to look, E to open the station you are standing on, Esc to release the cursor, Shift to sprint.

## Deploy

Static site — `dist/` deploys to Vercel, GitHub Pages or any static host.
