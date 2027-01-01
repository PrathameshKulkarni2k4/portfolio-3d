# The smoke test that ran at 0.4 frames per second

*Milestone M3 — the performance budget.*

I wrote a browser smoke test to prove the built game boots. It did boot. Then it
sat there so long that the headless Chromium process wedged the sandbox and I
killed the run by hand.

## What broke

The test loads `dist/` over a throwaway HTTP server in headless Chromium with
software WebGL — SwiftShader, no GPU rasteriser. On that path the 1024² shadow
map alone costs more than the whole 16.6 ms frame budget. The run measured about
0.4 fps: one frame every two and a half seconds. `waitForFunction` polled every
250 ms, but the game only changes state when it renders, so the test waited on a
page that barely moved.

## Why it got out

Nothing was wrong with the game. The test asked a software renderer to do
something only a GPU does, with no upper bound on how long it could sit there. A
test that never fails and never finishes is the worst kind.

## The fix

- The engine reads `UNMASKED_RENDERER_WEBGL` at startup and turns shadows and
  depth of field off before the first frame when it sees
  `swiftshader|llvmpipe|software`.
- The test is out of `npm test`. It is `npm run test:browser`, about a minute.
- It is hermetic: request interception aborts anything not on `127.0.0.1`, so a
  Google webfont cannot hang the run.
- Every wait has an explicit timeout — 180 s for the hero clips, 90 s for the
  E → panel → Escape round trip, 300 s for the test — and CI caps the step at
  ten minutes.
- It never sets storm weather, and asserts the weather label still reads
  "Clear".
- `skipIntro` is on the `window.__p3d` hook so a headless check does not sit
  through the 3.6 s intro fly-in.

## The guard

The smoke test is a boot test and says so: no page errors, the loader reaches
"Enter the ruins", the hero's Idle, Walk and Run clips are bound. It asserts
nothing about frame time, because `docs/perf.md` records that a frame-time
number taken on software GL is meaningless. The enforced half of the budget is
the other check — `npm run check:budget` gzips every `.js` under `dist/assets`
and fails the pull request over 1,000,000 bytes (960,816 today, 39 kB of
headroom), right after the build, before the slow step.

The live game: <https://prathameshkulkarni2k4.github.io/portfolio-3d/> ·
Source: <https://github.com/PrathameshKulkarni2k4/portfolio-3d>
