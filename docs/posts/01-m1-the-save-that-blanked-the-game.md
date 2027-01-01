# The save file that turned the whole game blank

*Milestone M1 — the wiring debt. `src/main.js` went from 1191 lines to 539 and
the suite from 173 tests to 268. The refactor was the easy part.*

A returning player got a black screen. A first-time visitor got the game. Same
URL, same build, same browser.

## What broke

`restoreProgress()` ran inside `createGame()`, above the three `const`
declarations for the ability buttons — `btnJump`, `btnDash`, `btnBlast`. The
restore does not touch them directly; it calls `syncPowerButtons()`, which
does. A `const` is hoisted but not initialised, so reading one before its
declaration line throws a `ReferenceError` — the temporal dead zone. With a
save in `localStorage`, `createGame()` threw before the render loop ever
started. With no save, the restore path never ran, `syncPowerButtons()` was
never reached, and nothing threw.

## Why it got out

`npm test` was green. The browser smoke test was green too — it boots a fresh
profile on every run, so it never executed the line that was broken. Nothing
was wrong with the code that the two green ticks could see. The only person who
hit it was someone who had played before, which is the person you least want to
show a black screen.

## The fix

The call moved below `syncPowerButtons()`, with a comment that says what has to
be declared first: the save key, the stones, the notes, the gate, the sentinel
and the ability buttons. Nothing else in the function changed.

## The guard

`test/game.test.js` now has a case called *a saved run does not blow up
createGame*. It plays three stones, calls `saveProgress()`, then builds a
second game inside `assert.doesNotThrow` and checks that three stones came back
and that the three buttons have the right `display` value. The fake `deps`
object and a stub `document` are installed before the module is imported, so
the whole thing runs in Node with no browser and no GPU, in about two seconds.

The suite is 298 cases now, and the refactor that caused this is what paid for
them. The wiring rules are guarded too: `test/wiring.test.js` reads the source
tree and fails if `main.js` grows past 700 lines or a module starts importing a
sibling.

The live game: <https://prathameshkulkarni2k4.github.io/portfolio-3d/> ·
Source: <https://github.com/PrathameshKulkarni2k4/portfolio-3d>
