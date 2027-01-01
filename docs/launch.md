# Launch checklist — milestone M7

What has to be true before portfolio-3d is posted anywhere. Ticked boxes are
done and verified in the repo; unticked ones are still open. Nothing here
changes source code — it is all README, capture, tag and posting.

Live URL: <https://prathameshkulkarni2k4.github.io/portfolio-3d/>
Repo: <https://github.com/PrathameshKulkarni2k4/portfolio-3d>

---

## 1. The live link

- [x] **Pages serves the built game.** `.github/workflows/pages.yml` runs
      `npm ci && npm run build` and deploys `dist/` on every push to `main`, so
      the URL above is whatever `main` last built. No manual deploy step.
- [ ] **Open the live URL after this branch merges** and check, in this order:
      the loader reaches "Enter the ruins", the start button enters the plaza,
      WASD moves the hero, **E** opens the About station, **Esc** closes it, the
      NOTES counter in the HUD reads `0 / 8`, `G` cycles the weather, and
      `?read` opens Read mode with the name, the email and three projects.
      (This checklist is written before that check has been done.)
- [ ] **Check the share card on the live URL.** Paste the link into a chat app
      that renders Open Graph previews and confirm the 1200×630 `og.png` card
      appears with the title "Prathamesh Kulkarni — a 3D portfolio you can walk
      through". The tags are absolute and include `/portfolio-3d/`; this is the
      one thing the test suite cannot verify, because it depends on a scraper.
- [ ] **Check the sitemap resolves**: `/portfolio-3d/sitemap.xml` returns one
      `<loc>`, and `/portfolio-3d/robots.txt` points at it.

## 2. The README first screen

The first screen of `README.md` is the whole pitch for anyone who arrives from
a post. Three things to fix there:

- [ ] **The one-line description is stale.** It still reads "A game-like 3D
      portfolio: walk a neon plaza and read four stations (About, Projects,
      Skills, Contact)." The game now has eight lore notes (one per project), a
      Read-the-CV mode at `?read`, a time-trial ghost, a storm chaser car and
      weather. Rewrite it as one or two sentences and mention `?read` — the
      text-first door is the one a recruiter on a phone needs.
- [ ] **The counts in `RECRUITER.md` are one refactor behind.** It says 7,075
      lines across 35 source modules, 5,327 lines of tests in 30 test files and
      `src/main.js` at 528 lines. The tree today is 7,212 lines, 5,644 lines of
      tests, 30 test files, 35 modules and `main.js` at 539 lines. The 298-case
      test count is correct. Fix the numbers, or drop them.
- [ ] **Re-read the "Hiring manager? Start here" path** and confirm it is still
      four steps in five minutes: play it, run the tests, read `RECRUITER.md`,
      read `ARCHITECTURE.md`. Nothing in M1–M6 changed that order.
- [ ] **Fix the stale hero comment** (`src/game/hero.js`, `src/main.js`) that
      calls the hero "three.js Soldier, MIT". It is the Carve Lanternhill
      archaeologist, CC0. It is in `docs/backlog.md` and it is a docs-only
      change — but it is a source file, so it is not part of this PR.

## 3. The capture that still needs recording — MISSING

**There is no screen recording or GIF of this game anywhere in the repo.** No
`.mp4`, `.webm`, `.mov` or `.gif` under `public/` or `docs/`; the only image is
the static 1200×630 share card `public/og.png`. This is the single largest gap
in the launch and it blocks the posts: a 3D portfolio that nobody can see before
clicking is a harder sell than the same thing with a 15-second clip.

- [ ] **Record it.** About 15–20 seconds, no narration, no music: the loader,
      the start button, the intro fly-in, a walk across the plaza to a station,
      **E** opens the panel, a note pickup with the counter going `0 / 8` →
      `1 / 8`, one weather change, and Read mode opening. 720p is enough.
- [ ] **Do not use storm weather in the capture.** Rain, lightning and the
      chaser are heavy; record Clear and change to Rain once, on real hardware
      with a real GPU, never headless — see `docs/perf.md` §5.
- [ ] **Store it** as `docs/capture/portfolio-3d.mp4` (or `.webm`) and link it
      from the top of `README.md` with a static poster frame. Keep it under
      ~5 MB so the repo stays light; do not put it in `public/`, because that
      ships to every visitor.
- [ ] **Take the poster frame from the clip** and use it as the first screen of
      the README, above the "Hiring manager? Start here" block.

Until that box is ticked, post 3 (the smoke test) and post 5 (the share card)
carry the launch, because both of them are worth reading without the video.

## 4. The v1.x release tag, through the release workflow

`.github/workflows/vercel-release.yml` deploys to Vercel **only** on a `v*` tag
or by hand (`workflow_dispatch`). Pages stays the continuous target; Vercel is
the stable release, because its free plan has a small daily build quota.

- [x] `v1.0.0` exists and points at `ebbda81` ("ci: Vercel deploys only on a
      release tag or by hand"), 12 commits behind `main`. Leave it there.
- [ ] **After this branch merges to `main`, tag the release.** `v1.1.0` — not
      another `v1.0.x` — because M1–M6 changed the save format
      (`p3d-save-v1` → `p3d-save`, version 2) and added Read mode, the SEO block
      and the a11y pass:

      ```bash
      git checkout main && git pull
      git tag -a v1.1.0 -m "v1.1.0 — one save, a budget, a Read mode, and the wiring paid off"
      git push origin v1.1.0
      ```

- [ ] **Watch the workflow run** (Actions → "Deploy to Vercel (release only)").
      It needs the `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`
      secrets to still be set on the repo; if the run fails on `vercel pull`,
      that is the missing piece, not the tag.
- [ ] **Check the Vercel URL** once it is green, and add it to `README.md`
      under Deploy next to the Pages URL. If the Vercel project is not wanted
      any more, say so in the release notes and leave the workflow alone rather
      than deleting it — Pages is still the link every post points at.
- [ ] **Write the release notes on the tag** (GitHub → Releases → Draft a new
      release → pick `v1.1.0`): the save store, the perf budget check, the
      accessibility pass, SEO and the share card, Read mode, the wiring debt,
      and the six build-in-public posts under `docs/posts/`.

## 5. The three places to post first

From `docs/posts/README.md`, the first three, in this order and on three
different days:

1. **dev.to — post 1**, *The save file that turned the whole game blank*
   (`docs/posts/01-m1-the-save-that-blanked-the-game.md`). The easiest channel
   and the one that indexes longest. Cross-post to LinkedIn a day later.
2. **r/webdev — post 2**, *"Reset progress" did nothing, and my own try/catch
   hid it* (`docs/posts/02-m2-reset-progress-did-nothing.md`). Text post, not a
   link post. Cross-post to dev.to.
3. **Hacker News — Show HN**, with the live link in the URL field and the post
   from `docs/posts/03-m3-the-smoke-test-at-0-4-fps.md` as the first comment.
   Weekday morning IST, one shot, and nothing else posted that day.

Then LinkedIn (post 4), dev.to (post 5) and r/webdev (post 6), a few days
apart.

- [ ] Do not post any of the six before the live link check in §1 is ticked.
- [ ] Do not post the Show HN while the capture in §3 is missing if the
      capture is going to land the same week — the clip is worth more than the
      early slot.
