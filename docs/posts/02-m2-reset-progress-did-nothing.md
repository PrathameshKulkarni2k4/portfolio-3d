# "Reset progress" did nothing, and my own try/catch hid it

*Milestone M2 — one save that survives a reload.*

A friend clicked "reset progress" to start the game fresh and show me
something. The page reloaded. His eight notes were still there.

## What broke

The button's handler was this:

```js
try {
  localStorage.removeItem(SAVE_KEY);
} catch {
  /* ignore */
}
location.reload();
```

`SAVE_KEY` had been a constant in `main.js`. After the module extraction it
lived in `src/game/save.js`, and `main.js` never imported it. So
`removeItem(SAVE_KEY)` threw a `ReferenceError` on every single click — and the
empty `catch` ate it. Then `location.reload()` ran, the page came back with the
save intact, and the button looked like it had worked. A wipe that wiped
nothing, with a `catch` comment telling me everything was fine.

## Why it got out

A `ReferenceError` from a bare identifier is a runtime failure, not a syntax
error: the build was happy, `npm test` was happy, and the only way to see it was
to click the button in a browser with a save in storage. No test clicked it.

## The fix

M2 replaced the scattered keys with one store: `createSave()` in
`src/game/save.js`, one `localStorage` key (`p3d-save`), a version number, and a
`parseSave()` that never throws. The button now calls `save.clear()` and reloads
— no `try`/`catch` around it. `clear()` also wipes the keys older builds left
behind (`p3d-save-v1`, the standalone best time, the ghost run), so "reset
progress" is a real wipe.

## The guard

`test/settings.test.js` has *the reset button clears the save and reloads the
page*: it dispatches a real click on a stub element and asserts the store was
asked to clear and that `location.reload` was called. `test/save.test.js` has
*clear wipes the save and the keys older builds left behind*. The store is also
tested against what a `localStorage` file actually contains: corrupt JSON, a
blob from another version, fields of the wrong type, an array with ten thousand
entries, and storage that throws when you touch it. Each falls back to a fresh
profile instead of throwing — a save must never be the reason the game does not
boot.

The lesson I keep re-learning: an empty `catch` is a lie you tell yourself at
3 a.m. If it is worth catching, it is worth a line in a test.

The live game: <https://prathameshkulkarni2k4.github.io/portfolio-3d/> ·
Source: <https://github.com/PrathameshKulkarni2k4/portfolio-3d>
