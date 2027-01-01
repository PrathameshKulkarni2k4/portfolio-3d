# Build-in-public posts

Six short posts, one per milestone (M1–M6). Each one is built around a single
real failure from this repository's history and the guard that now stops it
coming back. 367–399 words each, plain voice, no emoji.

## The posts, in posting order

| # | File | Milestone | The failure | Guard it points at |
| --- | --- | --- | --- | --- |
| 1 | [01-m1-the-save-that-blanked-the-game.md](01-m1-the-save-that-blanked-the-game.md) | M1 — wiring debt | `restoreProgress()` ran above the ability-button `const`s it reaches through `syncPowerButtons()`; a returning player got a TDZ crash and a black screen | `test/game.test.js`, *a saved run does not blow up createGame* |
| 2 | [02-m2-reset-progress-did-nothing.md](02-m2-reset-progress-did-nothing.md) | M2 — the save | "reset progress" called `removeItem(SAVE_KEY)` with `SAVE_KEY` undefined; the empty `catch` hid the `ReferenceError` | `test/settings.test.js` reset-button case, `test/save.test.js` clear case |
| 3 | [03-m3-the-smoke-test-at-0-4-fps.md](03-m3-the-smoke-test-at-0-4-fps.md) | M3 — perf budget | the browser smoke test on software WebGL ran at ~0.4 fps and the headless Chromium process wedged the sandbox | smoke test kept out of `npm test`, hermetic requests, explicit timeouts, 10-minute CI cap; `npm run check:budget` |
| 4 | [04-m4-no-focus-ring-and-two-greys.md](04-m4-no-focus-ring-and-two-greys.md) | M4 — accessibility | no focus rule in `src/style.css` at all, and three colour pairs under 4.5:1 | `PALETTE_PAIRS` + `test/a11y.test.js` (including a known-bad pair) |
| 5 | [05-m5-the-title-that-read-as-a-game-name.md](05-m5-the-title-that-read-as-a-game-name.md) | M5 — SEO | the title read as a game name; no description, canonical, share card or sitemap | `test/seo.test.js`, 9 cases |
| 6 | [06-m6-the-counter-a-frame-behind.md](06-m6-the-counter-a-frame-behind.md) | M6 — Read mode | the HUD notes counter was written before the pickup loop, so it lagged a frame | `test/notes.test.js`, *the notes counter catches up in the same frame* |

## Where each one goes

One channel per post, a few days apart, so the same repo is not on three
front pages in one morning. The order below is also the order of the table.

| # | First place | Why there | Cross-post |
| --- | --- | --- | --- |
| 1 | **dev.to** | A clean, self-contained bug story with a code snippet. The easiest place to start and the one that indexes for the longest. | LinkedIn (shortened, link at the end) |
| 2 | **r/webdev** | The "my own `try/catch` hid the bug" angle is the kind of thing that subreddit argues about in a good way. Post the text, not a link. | dev.to |
| 3 | **Hacker News — Show HN** | "Show HN: A 3D portfolio you walk through, and the smoke test that wedged the sandbox" — the project is playable in a tab, which is what Show HN rewards. One shot; use the live link, put the post in the first comment. | — |
| 4 | **LinkedIn** | The accessibility post is the one a hiring manager reads without needing to care about three.js. | dev.to |
| 5 | **dev.to** | An SEO post with a concrete sub-path trap (`/og.png` on GitHub Pages) is genuinely useful to other people on the same host. | r/webdev |
| 6 | **r/webdev** | A one-frame DOM ordering bug; short, funny, recognisable. | dev.to |

Order, in one line: **dev.to (1) → r/webdev (2) → Show HN (3) → LinkedIn (4) →
dev.to (5) → r/webdev (6)**.

Show HN is the one that has to be timed: post it on a weekday morning IST, and
do not post anything else the same day. Everything else is a normal weekday
evening IST.

## Rules for all six

- Lead with the failure, not the project. The live link
  (<https://prathameshkulkarni2k4.github.io/portfolio-3d/>) goes at the end of
  every post and in the first comment on Show HN.
- No hype, no "excited to announce", no emoji, no thread emojis.
- Every claim is a fact that can be checked in the repo at the commit named in
  the post. If a number changes, change the number in the post.
- Answer the comments for the first two hours. The questions are better than
  the post.

## Not written yet

Two more real failures from this repo's history that would make good posts if
the series continues:

- **The clip alias** (`a7231c5`, #56). The clip alias table only knew the
  KayKit names, so the cartographer hero slid along the ground with no walk
  clip bound. Guard: `test/hero.test.js` — `pickClip()` is exported and
  asserted against both naming schemes, and the browser smoke test asserts
  `heroActions` has Idle, Walk and Run.
- **The flaky rain test** (`d76a187`, #75). The rain and snow drift tests picked
  a random drop and asserted it fell; a drop at the bottom of the box wraps to
  the top, so the test failed about one run in thirteen. Guard: the test now
  sets the first drop's height first and adds an explicit wrap check.
