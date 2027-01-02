// ---------------------------------------------------------------------------
// M6 — haptics and the audio unlock.
//
// Two things are pinned here, neither of which can be checked without a phone:
//
//   1. the haptics helper — it calls navigator.vibrate with the right duration
//      for a lamp planted, a hit taken and a note picked up, and does nothing
//      at all (no throw, no call) where the Vibration API is missing, which is
//      every iPhone and most desktops;
//   2. the audio unlock — the first pointerdown / touchstart anywhere resumes a
//      suspended AudioContext, and it does it once: a second touch does not
//      call resume() again.
//
// DOM stubs only: a fake window that keeps its listeners in a map, a fake
// context that is just `{ state, resume() }`. No browser, no three.js, no
// AudioContext. The wiring itself (main.js installs the unlock, the three
// game events call the helper) is checked by reading the source.
// ---------------------------------------------------------------------------

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  HAPTIC_MS,
  vibrate,
  hapticPlant,
  hapticHit,
  hapticPickup,
} from "../src/ui/haptics.js";
import { resumeIfSuspended, installAudioUnlock } from "../src/audio.js";

const ROOT = join(import.meta.dirname, "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

/* ------------------------------------------------------------------ */
/* stubbing navigator                                                  */
/* ------------------------------------------------------------------ */

// Node 21+ has a read-only global navigator, so it is replaced by descriptor
// rather than by assignment, and put back the way it was afterwards.
function withNavigator(value, fn) {
  const had = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", {
    value,
    configurable: true,
    writable: true,
  });
  try {
    return fn();
  } finally {
    if (had) Object.defineProperty(globalThis, "navigator", had);
    else delete globalThis.navigator;
  }
}

function recordingVibrate(returns = true) {
  const calls = [];
  const nav = {
    vibrate(ms) {
      calls.push(ms);
      return returns;
    },
  };
  return { nav, calls };
}

/* ------------------------------------------------------------------ */
/* a fake window and a fake AudioContext                               */
/* ------------------------------------------------------------------ */

function stubWindow() {
  const handlers = new Map();
  return {
    handlers,
    addEventListener(type, fn) {
      if (!handlers.has(type)) handlers.set(type, []);
      handlers.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = handlers.get(type) || [];
      const i = list.indexOf(fn);
      if (i >= 0) list.splice(i, 1);
    },
    listenerCount(type) {
      return (handlers.get(type) || []).length;
    },
    dispatch(type) {
      for (const fn of [...(handlers.get(type) || [])]) fn({ type });
    },
  };
}

function stubContext(state) {
  const ctx = { state, resumes: 0, resume() { ctx.resumes += 1; } };
  return ctx;
}

/* ------------------------------------------------------------------ */
/* 1. the vibrate helper                                               */
/* ------------------------------------------------------------------ */

test("the three durations are the short ones chosen for M6", () => {
  assert.equal(HAPTIC_MS.plant, 15);
  assert.equal(HAPTIC_MS.hit, 40);
  assert.equal(HAPTIC_MS.pickup, 25);
  assert.ok(Object.isFrozen(HAPTIC_MS), "HAPTIC_MS is not frozen");
});

test("each event calls navigator.vibrate with its own duration", () => {
  const { nav, calls } = recordingVibrate();
  withNavigator(nav, () => {
    assert.equal(hapticPlant(), true);
    assert.equal(hapticHit(), true);
    assert.equal(hapticPickup(), true);
  });
  assert.deepEqual(calls, [15, 40, 25]);
});

test("vibrate passes the duration straight through", () => {
  const { nav, calls } = recordingVibrate();
  withNavigator(nav, () => vibrate(7));
  assert.deepEqual(calls, [7]);
});

test("no navigator.vibrate: nothing is called and nothing throws", () => {
  const nav = {}; // e.g. iOS Safari — navigator exists, vibrate does not
  withNavigator(nav, () => {
    assert.equal(vibrate(15), false);
    assert.equal(hapticPlant(), false);
    assert.equal(hapticHit(), false);
    assert.equal(hapticPickup(), false);
  });
});

test("no navigator at all: nothing throws", () => {
  withNavigator(undefined, () => {
    assert.equal(vibrate(40), false);
    assert.equal(hapticHit(), false);
  });
});

test("a vibrate that throws is swallowed", () => {
  const nav = {
    vibrate() {
      throw new Error("blocked by policy");
    },
  };
  withNavigator(nav, () => {
    assert.equal(vibrate(25), false);
    assert.equal(hapticPickup(), false);
  });
});

test("a vibrate that refuses returns false", () => {
  const { nav } = recordingVibrate(false);
  withNavigator(nav, () => assert.equal(hapticPlant(), false));
});

/* ------------------------------------------------------------------ */
/* 2. the audio resume path                                            */
/* ------------------------------------------------------------------ */

test("resumeIfSuspended resumes a suspended context once", () => {
  const ctx = stubContext("suspended");
  assert.equal(resumeIfSuspended(ctx), true);
  assert.equal(ctx.resumes, 1);
});

test("resumeIfSuspended leaves a running context alone", () => {
  const ctx = stubContext("running");
  assert.equal(resumeIfSuspended(ctx), false);
  assert.equal(ctx.resumes, 0);
});

test("resumeIfSuspended tolerates a missing or broken context", () => {
  assert.equal(resumeIfSuspended(null), false);
  assert.equal(resumeIfSuspended(undefined), false);
  assert.equal(resumeIfSuspended({ state: "suspended" }), false);
  assert.equal(
    resumeIfSuspended({
      state: "suspended",
      resume() {
        throw new Error("nope");
      },
    }),
    false
  );
});

test("the first touch resumes the context, the second does not", () => {
  const win = stubWindow();
  const ctx = stubContext("suspended");
  let ensures = 0;

  installAudioUnlock(win, () => {
    ensures += 1;
    resumeIfSuspended(ctx);
  });

  assert.equal(win.listenerCount("pointerdown"), 1);
  assert.equal(win.listenerCount("touchstart"), 1);

  // first gesture: the resume goes through
  win.dispatch("pointerdown");
  assert.equal(ensures, 1);
  assert.equal(ctx.resumes, 1);

  // the touchstart that follows the same tap, and a later tap, do nothing
  win.dispatch("touchstart");
  win.dispatch("pointerdown");
  win.dispatch("touchstart");
  assert.equal(ensures, 1);
  assert.equal(ctx.resumes, 1);

  // and the listeners are off the window, so nothing is left holding on
  assert.equal(win.listenerCount("pointerdown"), 0);
  assert.equal(win.listenerCount("touchstart"), 0);
});

test("the first touch also unlocks when the context was already running", () => {
  const win = stubWindow();
  const ctx = stubContext("running");
  let ensures = 0;

  installAudioUnlock(win, () => {
    ensures += 1;
    resumeIfSuspended(ctx);
  });

  win.dispatch("touchstart");
  assert.equal(ensures, 1);
  assert.equal(ctx.resumes, 0, "a running context must not be resumed again");
  assert.equal(win.listenerCount("touchstart"), 0);
});

test("installAudioUnlock survives a window without listeners, and a throwing ensure", () => {
  assert.doesNotThrow(() => installAudioUnlock(null));
  assert.doesNotThrow(() => installAudioUnlock({}));

  const win = stubWindow();
  installAudioUnlock(win, () => {
    throw new Error("no audio here");
  });
  assert.doesNotThrow(() => win.dispatch("pointerdown"));
});

test("installAudioUnlock returns a disposer that removes both listeners", () => {
  const win = stubWindow();
  const dispose = installAudioUnlock(win, () => {});
  assert.equal(win.listenerCount("pointerdown"), 1);
  dispose();
  dispose(); // calling it twice is harmless
  assert.equal(win.listenerCount("pointerdown"), 0);
  assert.equal(win.listenerCount("touchstart"), 0);
});

/* ------------------------------------------------------------------ */
/* 3. the wiring — read from the source                                */
/* ------------------------------------------------------------------ */

test("main.js installs the audio unlock on the window", () => {
  const main = read("src/main.js");
  assert.match(main, /import\s*\{[^}]*installAudioUnlock[^}]*\}\s*from\s*"\.\/audio\.js"/);
  assert.match(main, /installAudioUnlock\(window\)/);
});

test("the three haptic events are wired to the game", () => {
  const wick = read("src/game/wick.js");
  const game = read("src/game/game.js");
  const notes = read("src/world/notes.js");

  // a lamp planted — in completePlant, right after the ignite sound
  assert.match(wick, /hapticPlant\(\)/);
  assert.match(wick, /sfx\.ignite[\s\S]{0,120}hapticPlant\(\)|hapticPlant\(\)[\s\S]{0,120}sfx\.ignite/);
  // a hit taken — the shadow front (wick) and the bots/sentinel (game)
  assert.match(wick, /sfx\?\.hurt[\s\S]{0,40}hapticHit\(\)/);
  assert.match(game, /sfx\.hurt\(\);\s*\n\s*hapticHit\(\);/);
  // a note picked up — in the pickup branch
  assert.match(notes, /sfx\.pickup\(\);\s*\n\s*hapticPickup\(\);/);
});

test("every haptic call sits in the module that owns the moment", () => {
  for (const [file, name] of [
    ["src/game/wick.js", "hapticPlant"],
    ["src/game/wick.js", "hapticHit"],
    ["src/game/game.js", "hapticHit"],
    ["src/world/notes.js", "hapticPickup"],
  ]) {
    const text = read(file);
    assert.match(text, new RegExp(`import\\s*\\{[^}]*${name}[^}]*\\}\\s*from\\s*"\\.\\./ui/haptics\\.js"`), file);
  }
});
