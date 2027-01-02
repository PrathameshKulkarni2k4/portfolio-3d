// ---------------------------------------------------------------------------
// M2 — the floating stick.
//
// The phone stick no longer lives only in its bottom-left corner: a touch
// anywhere in the left half of the screen puts the ring under the thumb and
// steers from there, a resting thumb inside the dead zone does not move the
// player, and a thumb that slides off the ring keeps steering. The fixed stick
// is still there as a setting, and it is the opt-out.
//
// All of it is DOM: the elements, window and localStorage are stubbed the same
// way test/safe-areas.test.js and test/controls.test.js do it. Nothing here
// starts a browser.
// ---------------------------------------------------------------------------

import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

function stubElement(id, extra = {}) {
  const handlers = new Map();
  const classes = new Set();
  return {
    id,
    textContent: "",
    value: "",
    checked: false,
    style: {},
    classes,
    addEventListener(type, fn) {
      if (!handlers.has(type)) handlers.set(type, []);
      handlers.get(type).push(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of handlers.get(type) || []) fn({ type, ...event });
    },
    click() {
      this.dispatch("click");
    },
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
      toggle: (c, force) => {
        const on = force === undefined ? !classes.has(c) : !!force;
        if (on) classes.add(c);
        else classes.delete(c);
        return on;
      },
    },
    // the ring, as the stylesheet lays it out in the fixed corner: 120 px at
    // (40, 500), so its centre is (100, 560) and the travel is 120/2 - 14 = 46
    getBoundingClientRect: () => ({ left: 40, top: 500, width: 120, height: 120 }),
    setPointerCapture: () => {},
    ...extra,
  };
}

const elements = new Map();
const docHandlers = new Map();
const docListeners = {
  addEventListener(type, fn) {
    if (!docHandlers.has(type)) docHandlers.set(type, []);
    docHandlers.get(type).push(fn);
  },
  removeEventListener() {},
  exitPointerLock() {},
};

const body = stubElement("body");
body.ownerDocument = docListeners;
body.requestPointerLock = () => {};

globalThis.document = {
  body,
  getElementById: (id) => {
    if (!elements.has(id)) elements.set(id, stubElement(id));
    return elements.get(id);
  },
  querySelector: () => null,
  createElement: (tag) => stubElement(tag),
  addEventListener: docListeners.addEventListener,
  removeEventListener: docListeners.removeEventListener,
};

const winHandlers = new Map();
globalThis.window = {
  innerWidth: 1280,
  innerHeight: 720,
  addEventListener(type, fn) {
    if (!winHandlers.has(type)) winHandlers.set(type, []);
    winHandlers.get(type).push(fn);
  },
  removeEventListener() {},
  // a phone: coarse pointer, so controls.js takes the touch path
  matchMedia: () => ({ matches: true }),
};

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
};
globalThis.location = { reload() {} };

const { createControls, stickVector, stickTravel, STICK_DEAD_ZONE } = await import(
  "../src/ui/controls.js"
);
const { createState } = await import("../src/game/state.js");
const { createSettings } = await import("../src/ui/settings.js");

const canvas = stubElement("canvas");

function makeControls(overrides = {}) {
  const state = createState();
  const camera = new THREE.PerspectiveCamera(90, 1280 / 720, 0.1, 1000);
  camera.position.set(0, 10, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  const calls = {};
  const bump = (name) => () => void (calls[name] = (calls[name] || 0) + 1);
  const deps = {
    camera,
    canvas,
    state,
    sfx: { torch: bump("sfx.torch") },
    initAudio: bump("initAudio"),
    INTRO_LEN: 3.6,
    ghost: { reset: bump("ghost.reset") },
    game: { started: false, startAt: 0 },
    getWeather: () => 0,
    getPanelOpen: () => false,
    tryInteract: bump("tryInteract"),
    closePanel: bump("closePanel"),
    setWeather: bump("setWeather"),
    placeLamp: bump("placeLamp"),
    blast: bump("blast"),
    portalHop: bump("portalHop"),
    jump: bump("jump"),
    dash: bump("dash"),
    toggleHelp: bump("toggleHelp"),
    toggleTravel: bump("toggleTravel"),
    togglePhoto: bump("togglePhoto"),
    toggleFullscreen: bump("toggleFullscreen"),
    toggleMute: bump("toggleMute"),
    ...overrides,
  };
  deps.camera.updateMatrixWorld();

  const mod = createControls(deps);
  // the phone start button: wakes the touch layer, no pointer lock
  elements.get("start-btn").click();
  return { mod, state, calls };
}

test.beforeEach(() => {
  elements.clear();
  store.clear();
});

/* ------------------------------------------------------------------ */
/* the floating stick                                                  */
/* ------------------------------------------------------------------ */

test("a touch at an arbitrary left-half point puts the stick origin there", () => {
  const { mod } = makeControls();
  assert.equal(mod.getMobileActive(), true, "the phone start button should wake the touch layer");

  const stick = elements.get("stick");
  assert.equal(stick.classList.contains("floating"), true, "the floating stick is the default");

  // 140, 300 is nowhere near the fixed corner at the bottom left
  canvas.dispatch("pointerdown", { pointerId: 3, clientX: 140, clientY: 300 });

  assert.deepEqual(mod.getStickOrigin(), { x: 140, y: 300 }, "the origin is the touch point");
  // the ring is centred on it: 120 px wide, so left = 140 - 60, top = 300 - 60
  assert.equal(stick.style.left, "80px");
  assert.equal(stick.style.top, "240px");
  assert.equal(stick.classList.contains("live"), true, "the ring should be shown under the thumb");

  // and it steers from there: 46 px of travel for a 120 px ring
  assert.equal(mod.getStickTravel(), 46);
  canvas.dispatch("pointermove", { pointerId: 3, clientX: 140 + 46, clientY: 300 });
  assert.ok(Math.abs(mod.getMoveX() - 1) < 1e-6, `moveX was ${mod.getMoveX()}`);
  assert.ok(Math.abs(mod.getMoveZ()) < 1e-6);

  canvas.dispatch("pointermove", { pointerId: 3, clientX: 140, clientY: 300 - 46 });
  assert.ok(Math.abs(mod.getMoveZ() - 1) < 1e-6, `moveZ was ${mod.getMoveZ()}`);

  canvas.dispatch("pointerup", { pointerId: 3, clientX: 140, clientY: 300 - 46 });
  assert.equal(mod.getMoveX(), 0);
  assert.equal(mod.getMoveZ(), 0);
  assert.equal(stick.classList.contains("live"), false, "the ring should hide again");
});

test("a 6 px wobble around the stick centre does not move the player", () => {
  const { mod } = makeControls();
  canvas.dispatch("pointerdown", { pointerId: 4, clientX: 200, clientY: 400 });

  assert.equal(STICK_DEAD_ZONE, 6, "the dead zone is 6 px");

  for (const [dx, dy] of [
    [0, 0],
    [6, 0],
    [-6, 0],
    [0, 6],
    [0, -6],
    [4, 4], // 5.66 px
  ]) {
    canvas.dispatch("pointermove", { pointerId: 4, clientX: 200 + dx, clientY: 400 + dy });
    assert.equal(mod.getMoveX(), 0, `moveX should be 0 at (${dx}, ${dy})`);
    assert.equal(mod.getMoveZ(), 0, `moveZ should be 0 at (${dx}, ${dy})`);
  }

  // just outside the dead zone the player does move — the zone is a floor,
  // not a hole
  canvas.dispatch("pointermove", { pointerId: 4, clientX: 200 + 12, clientY: 400 });
  assert.ok(mod.getMoveX() > 0, "a thumb 12 px out should steer");
});

test("the fixed stick keeps its dead zone too", () => {
  store.set("p3d-settings", JSON.stringify({ floatingStick: false }));
  const { mod } = makeControls();
  const stick = elements.get("stick");

  // the fixed ring's centre is (100, 560) in the stub's rect; (5, -3) is
  // 5.83 px out, inside the dead zone
  stick.dispatch("pointerdown", { pointerId: 1, clientX: 100 + 5, clientY: 560 - 3 });
  assert.equal(mod.getMoveX(), 0);
  assert.equal(mod.getMoveZ(), 0);

  stick.dispatch("pointermove", { pointerId: 1, clientX: 100 + 46, clientY: 560 });
  assert.ok(Math.abs(mod.getMoveX() - 1) < 1e-6, `moveX was ${mod.getMoveX()}`);
});

/* ------------------------------------------------------------------ */
/* tracking past the rim                                               */
/* ------------------------------------------------------------------ */

test("the thumb keeps steering when it slides outside the ring", () => {
  const { mod } = makeControls();
  canvas.dispatch("pointerdown", { pointerId: 5, clientX: 300, clientY: 350 });

  // far outside the 46 px travel: still full speed, not zero and not lost
  canvas.dispatch("pointermove", { pointerId: 5, clientX: 300 + 400, clientY: 350 });
  assert.ok(Math.abs(mod.getMoveX() - 1) < 1e-6, `moveX was ${mod.getMoveX()}`);
  assert.ok(Math.abs(mod.getMoveZ()) < 1e-6);

  // slide back in and it is proportional again — the pointer was never dropped
  canvas.dispatch("pointermove", { pointerId: 5, clientX: 300 + 26, clientY: 350 });
  const mid = mod.getMoveX();
  assert.ok(mid > 0 && mid < 1, `moveX should be partial back inside the ring, was ${mid}`);

  // and up out of the top of the ring still steers forward
  canvas.dispatch("pointermove", { pointerId: 5, clientX: 300, clientY: 350 - 300 });
  assert.ok(Math.abs(mod.getMoveZ() - 1) < 1e-6, `moveZ was ${mod.getMoveZ()}`);

  canvas.dispatch("pointercancel", { pointerId: 5 });
  assert.equal(mod.getMoveX(), 0);
  assert.equal(mod.getMoveZ(), 0);
});

test("the clamp maths gives full range at the ring edge", () => {
  const max = stickTravel(120);
  assert.equal(max, 46, "a 120 px ring has 46 px of travel (60 - 14)");

  // at the rim: full speed in the direction of the thumb
  assert.deepEqual(
    [stickVector(max, 0, max).x, stickVector(0, max, max).y],
    [1, 1],
    "the ring edge should be full range"
  );
  // the axes keep the sign of the offset: screen y-down, so a thumb above the
  // centre is negative y and the caller flips it for moveZ
  assert.equal(stickVector(0, -max, max).y, -1);
  // past the rim: still full, and the knob is clamped to the rim
  const over = stickVector(400, 0, max);
  assert.equal(over.x, 1);
  assert.equal(over.knobX, max);
  // diagonally: the magnitude is clamped, the direction is kept
  const diag = stickVector(max, max, max);
  assert.ok(Math.abs(Math.hypot(diag.knobX, diag.knobY) - max) < 1e-9);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 1e-9);
  // inside the dead zone: nothing
  assert.equal(stickVector(6, 0, max).x, 0);
  assert.equal(stickVector(0, 0, max).strength, 0);
  // and it rises from the dead-zone edge to the rim, never above 1
  let last = 0;
  for (let d = 6; d <= max; d += 1) {
    const v = stickVector(d, 0, max).x;
    assert.ok(v >= last, `not monotonic at ${d} px`);
    assert.ok(v <= 1, `over 1 at ${d} px`);
    last = v;
  }
});

/* ------------------------------------------------------------------ */
/* the setting                                                         */
/* ------------------------------------------------------------------ */

test("the fixed/floating toggle is written with the other settings and read back", () => {
  store.clear();
  const seen = [];
  const controls = { pointerSpeed: 1 };
  const mod = createSettings({
    getControls: () => controls,
    composer: { render() {} },
    canvas: { toDataURL: () => "data:image/png;base64,AAAA" },
    clearSave() {},
    setFloatingStick: (on) => seen.push(on),
  });
  const floatEl = document.getElementById("set-floating");

  // default: floating
  assert.equal(mod.settings.floatingStick, true);
  assert.equal(floatEl.checked, true);
  assert.deepEqual(seen, [true], "the toggle should reach the controls on load");
  assert.equal(JSON.parse(store.get("p3d-settings")).floatingStick, true);

  // the player picks the fixed stick
  floatEl.checked = false;
  floatEl.dispatch("change");
  assert.equal(mod.settings.floatingStick, false);
  assert.equal(JSON.parse(store.get("p3d-settings")).floatingStick, false);
  assert.equal(seen[seen.length - 1], false);

  // a fresh controls module reads it back out of the same key
  const { mod: fixed } = makeControls();
  assert.equal(fixed.isFloatingStick(), false, "the fixed stick should be the one in use");

  // …and it behaves like the fixed stick: a touch in the left half is a look
  // drag, not a stick, and the ring stays in its corner
  const stick = elements.get("stick");
  assert.equal(stick.classList.contains("floating"), false);
  canvas.dispatch("pointerdown", { pointerId: 9, clientX: 140, clientY: 300 });
  canvas.dispatch("pointermove", { pointerId: 9, clientX: 160, clientY: 300 });
  assert.equal(fixed.getMoveX(), 0, "the fixed stick must not follow a touch outside the ring");
  assert.notEqual(fixed.getLookYaw(), 0, "the drag should have turned the camera");
  canvas.dispatch("pointerup", { pointerId: 9, clientX: 160, clientY: 300 });

  // toggle back and a new instance floats again
  floatEl.checked = true;
  floatEl.dispatch("change");
  assert.equal(JSON.parse(store.get("p3d-settings")).floatingStick, true);
  const { mod: floating } = makeControls();
  assert.equal(floating.isFloatingStick(), true);
});

test("the setting reaches a live controls module through setFloatingStick", () => {
  const { mod } = makeControls();
  assert.equal(mod.isFloatingStick(), true);

  mod.setFloatingStick(false);
  assert.equal(mod.isFloatingStick(), false);
  assert.equal(elements.get("stick").classList.contains("floating"), false);

  // a touch in the left half is a look drag again
  canvas.dispatch("pointerdown", { pointerId: 11, clientX: 140, clientY: 300 });
  assert.equal(mod.getMoveX(), 0);
  canvas.dispatch("pointerup", { pointerId: 11, clientX: 140, clientY: 300 });

  mod.setFloatingStick(true);
  assert.equal(elements.get("stick").classList.contains("floating"), true);
  canvas.dispatch("pointerdown", { pointerId: 12, clientX: 140, clientY: 300 });
  canvas.dispatch("pointermove", { pointerId: 12, clientX: 140 + 46, clientY: 300 });
  assert.ok(Math.abs(mod.getMoveX() - 1) < 1e-6);
});

/* ------------------------------------------------------------------ */
/* what must not break                                                 */
/* ------------------------------------------------------------------ */

test("a short tap in the stick half still walks there", () => {
  const { mod, state } = makeControls();
  canvas.dispatch("pointerdown", { pointerId: 6, clientX: 300, clientY: 360 });
  canvas.dispatch("pointerup", { pointerId: 6, clientX: 300, clientY: 360 });
  assert.ok(state.moveTarget, "a tap with no drag should order a walk");
  assert.equal(mod.getMoveX(), 0, "and it should leave the stick centred");

  // a drag in the same half is a stick push, not a walk order
  state.moveTarget = null;
  canvas.dispatch("pointerdown", { pointerId: 7, clientX: 300, clientY: 360 });
  canvas.dispatch("pointermove", { pointerId: 7, clientX: 340, clientY: 360 });
  canvas.dispatch("pointerup", { pointerId: 7, clientX: 340, clientY: 360 });
  assert.equal(state.moveTarget, null, "a drag must not also set a walk target");
});

test("drag-to-look on the right half still turns the camera", () => {
  const { mod } = makeControls();
  canvas.dispatch("pointerdown", { pointerId: 8, clientX: 900, clientY: 360 });
  canvas.dispatch("pointermove", { pointerId: 8, clientX: 960, clientY: 360 });
  assert.ok(mod.getLookYaw() < 0, "a rightward drag should turn the view");
  assert.equal(mod.getMoveX(), 0, "the right half must not start the stick");
  canvas.dispatch("pointerup", { pointerId: 8, clientX: 960, clientY: 360 });

  // the right half of the screen is not the stick's even when floating
  const stick = elements.get("stick");
  assert.equal(stick.classList.contains("live"), false);
});

test("the action buttons still fire and do not start the stick", () => {
  const { mod, calls } = makeControls();
  elements.get("act").click();
  assert.equal(calls.tryInteract, 1);
  elements.get("btn-jump").click();
  assert.equal(calls.jump, 1);
  assert.equal(mod.getMoveX(), 0);
  assert.equal(elements.get("stick").classList.contains("live"), false);
});

test("a second finger does not steal the floating stick", () => {
  const { mod } = makeControls();
  canvas.dispatch("pointerdown", { pointerId: 1, clientX: 200, clientY: 300 });
  canvas.dispatch("pointermove", { pointerId: 1, clientX: 200 + 46, clientY: 300 });
  const held = mod.getMoveX();
  assert.ok(Math.abs(held - 1) < 1e-6);

  // another finger lands elsewhere on the left half and moves
  canvas.dispatch("pointerdown", { pointerId: 2, clientX: 100, clientY: 600 });
  canvas.dispatch("pointermove", { pointerId: 2, clientX: 100 - 46, clientY: 600 });
  assert.equal(mod.getMoveX(), held, "another pointer moved the stick");
  assert.deepEqual(mod.getStickOrigin(), { x: 200, y: 300 });
});
