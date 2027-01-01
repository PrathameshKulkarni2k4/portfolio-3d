# The counter was one frame behind the pickup

*Milestone M6 — Read mode. The eight lore notes moved into `src/content.js` so
the ruins and the CV overlay read one list; the HUD counter lives in
`src/world/notes.js`.*

Walk onto a note: the card opens, the pickup sound plays, the page disappears
from the plaza — and for one frame the HUD still says "0 / 8".

## What broke

The counter line was written before the loop that takes the notes ran:

```js
if (noteStatEl) noteStatEl.textContent = `${found} / ${noteItems.length}`;
// ... then the pickup loop, where a note actually becomes taken
```

So the number on screen was always the previous frame's total — about 16 ms of
the wrong number at 60 Hz. Small enough to miss for weeks, obvious the moment
you look for it.

## Why it got out

Because a HUD write is one line, and it is tempting to put it at the top of the
function where the count is already in scope. But the count only becomes
*correct* after the loop that takes the note you are standing on. Order of
statements was the whole bug.

## The fix

`found` is counted inside the loop — a note already taken increments it, and a
note taken this frame increments it in the same iteration — and the stat line is
written once, after the loop closes. The counter shows the pickup in the frame
the pickup happens, and a restore from a save reads correctly on the first frame
that runs.

## The guard

`test/notes.test.js` has *regression: the notes counter catches up in the same
frame, never a frame behind*. It steps the update once with the player away and
asserts `0 / 8`, moves onto the first note and asserts `1 / 8` after that single
call, then onto the second and asserts `2 / 8` with two notes actually taken.
The comment above it records why it exists.

It runs in Node, no browser: a stub `document` is installed before the module is
imported, so `#stat-notes` is just an object with a `textContent`. That is the
pattern for all 298 cases, and why a test that pins the exact frame a DOM write
happens is cheap enough to keep.

The DOM path is covered too: the browser smoke test collects a note through the
`window.__p3d` hook and asserts the counter reads `1 / 8` before the reload and
`1 / 8` after it.

The live game: <https://prathameshkulkarni2k4.github.io/portfolio-3d/> ·
Source: <https://github.com/PrathameshKulkarni2k4/portfolio-3d>
