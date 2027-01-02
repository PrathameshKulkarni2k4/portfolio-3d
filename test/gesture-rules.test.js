// ---------------------------------------------------------------------------
// M3 — the gesture rules.
//
// One gesture, one meaning: a tap on the scene walks there, a drag looks, a
// press in the left half is the stick, and a button (or the ring, or a panel)
// is its own action and never also a walk order. A touch counts as a tap only
// when it travels less than TAP_MAX_PX (10 px) and lifts within TAP_MAX_MS
// (400 ms).
//
// DOM stubs, the same way test/floating-stick.test.js and test/safe-areas.test.js
// do it: no browser, no three.js renderer, nothing rendered.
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

// a clock we drive by hand, so the 400 ms tap window is testable
let nowMs = 5000;
globalThis.performance = { now: () => nowMs };

const { createControls, TAP_MAX_PX, TAP_MAX_MS } = await import(
  "../src/ui/controls.js"
);
const { JUMP_BUFFER_MS } = await import("../src/game/game.js");
const { createState } = await import("../src/game/state.js");

const canvas = stubElement("canvas");

function makeControls() {
  const state = createState();
  const camera = new THREE.PerspectiveCamera(90, 1280 / 720, 0.1, 1000);
  camera.position.set(0, 10, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  const calls = {};
  const bump = (name) => () => void (calls[name] = (calls[name] || 0) + 1);
  const mod = createControls({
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
  });
  // the phone start button wakes the touch layer
  elements.get("start-btn").click();
  return { mod, state, calls };
}

test.beforeEach(() => {
  elements.clear();
  store.clear();
  nowMs = 5000;
});

/* ------------------------------------------------------------------ */
/* the thresholds, stated in the code                                  */
/* ------------------------------------------------------------------ */

test("the tap and buffer thresholds are stated in the code", () => {
  assert.equal(TAP_MAX_PX, 10, "a tap travels less than 10 px");
  assert.equal(TAP_MAX_MS, 400, "and lifts within 400 ms");
  assert.equal(JUMP_BUFFER_MS, 200, "an early jump is remembered for 200 ms");
});

/* ------------------------------------------------------------------ */
/* a tap on a button is the button's, never a walk order               */
/* ------------------------------------------------------------------ */

test("tapping the action button does not set a move target", () => {
  const { mod, state, calls } = makeControls();
  const act = document.getElementById("act");

  // the button sits above the canvas, so on a phone the canvas never sees this
  // pointer at all; the guard is for the times the event does reach it — the
  // target says the press was on the button, and the button's gesture is the
  // only one that runs
  canvas.dispatch("pointerdown", {
    pointerId: 21,
    clientX: 1120,
    clientY: 620,
    target: act,
  });
  canvas.dispatch("pointerup", {
    pointerId: 21,
    clientX: 1120,
    clientY: 620,
    target: act,
  });

  assert.equal(state.moveTarget, null, "a tap on the E button must not order a walk");
  assert.equal(mod.getLookYaw(), 0, "and it must not turn the camera either");
  assert.equal(elements.get("stick").classList.contains("live"), false);

  // the button's own action still fires
  act.click();
  assert.equal(calls.tryInteract, 1, "the E button still interacts");
  assert.equal(state.moveTarget, null, "and the click still does not order a walk");
});

test("a tap on the jump button does not set a move target", () => {
  const { state, calls } = makeControls();
  const btnJump = document.getElementById("btn-jump");

  canvas.dispatch("pointerdown", { pointerId: 22, clientX: 1100, clientY: 480, target: btnJump });
  canvas.dispatch("pointerup", { pointerId: 22, clientX: 1100, clientY: 480, target: btnJump });
  assert.equal(state.moveTarget, null, "a tap on the jump button must not order a walk");

  btnJump.click();
  assert.equal(calls.jump, 1, "the jump button still jumps");
  assert.equal(state.moveTarget, null);
});

test("a finger that lands on the scene and lifts over a panel is not a tap", () => {
  const { state } = makeControls();
  const panel = document.getElementById("panel");

  // the press starts on the canvas…
  canvas.dispatch("pointerdown", { pointerId: 23, clientX: 700, clientY: 300, target: canvas });
  // …and the panel opens or slides under the finger before it lifts
  canvas.dispatch("pointerup", { pointerId: 23, clientX: 700, clientY: 300, target: panel });

  assert.equal(state.moveTarget, null, "the gesture ended on a panel, not on the ground");
});

test("a pointerup with no pointerdown on the scene is not a tap", () => {
  const { state } = makeControls();
  // the first real tap is fine
  canvas.dispatch("pointerdown", { pointerId: 24, clientX: 900, clientY: 400, target: canvas });
  canvas.dispatch("pointerup", { pointerId: 24, clientX: 900, clientY: 400, target: canvas });
  assert.ok(state.moveTarget, "the tap on the scene should order a walk");

  // a stray pointerup — a finger that landed on a button, or a capture that
  // came back — must not reuse the old tap's start point
  state.moveTarget = null;
  canvas.dispatch("pointerup", { pointerId: 99, clientX: 900, clientY: 400, target: canvas });
  assert.equal(state.moveTarget, null, "a pointerup with no matching pointerdown is not a tap");
});

/* ------------------------------------------------------------------ */
/* a short tap on the scene walks there                                */
/* ------------------------------------------------------------------ */

test("a short canvas tap sets a move target", () => {
  const { mod, state } = makeControls();
  // right half, so it is a look gesture that never became a drag
  canvas.dispatch("pointerdown", { pointerId: 30, clientX: 900, clientY: 360, target: canvas });
  canvas.dispatch("pointerup", { pointerId: 30, clientX: 903, clientY: 358, target: canvas });

  assert.ok(state.moveTarget, "a 3.6 px tap should order a walk");
  assert.equal(typeof state.moveTarget.x, "number");
  assert.equal(typeof state.moveTarget.z, "number");
  assert.equal(mod.getLookYaw(), 0, "a tap does not turn the camera");

  // the left half is the stick's, and lifting without dragging is still a tap
  state.moveTarget = null;
  canvas.dispatch("pointerdown", { pointerId: 31, clientX: 300, clientY: 360, target: canvas });
  canvas.dispatch("pointerup", { pointerId: 31, clientX: 300, clientY: 360, target: canvas });
  assert.ok(state.moveTarget, "a tap in the stick half still walks there");
  assert.equal(mod.getMoveX(), 0, "and leaves the stick centred");

  // an event with no target at all is the scene too (synthetic events)
  state.moveTarget = null;
  canvas.dispatch("pointerdown", { pointerId: 32, clientX: 950, clientY: 400 });
  canvas.dispatch("pointerup", { pointerId: 32, clientX: 950, clientY: 400 });
  assert.ok(state.moveTarget, "a target-less tap is still a tap on the scene");
});

/* ------------------------------------------------------------------ */
/* a drag past the threshold is a look, not a walk                     */
/* ------------------------------------------------------------------ */

test("a drag past the threshold does not set a move target", () => {
  const { mod, state } = makeControls();
  canvas.dispatch("pointerdown", { pointerId: 40, clientX: 900, clientY: 360, target: canvas });
  canvas.dispatch("pointermove", {
    pointerId: 40,
    clientX: 900 + TAP_MAX_PX + 5,
    clientY: 360,
    target: canvas,
  });
  canvas.dispatch("pointerup", {
    pointerId: 40,
    clientX: 900 + TAP_MAX_PX + 5,
    clientY: 360,
    target: canvas,
  });

  assert.equal(state.moveTarget, null, "a 15 px drag is a look, not a walk order");
  assert.ok(mod.getLookYaw() < 0, "and it turned the camera");

  // the same drag in the stick half steers and never orders a walk
  canvas.dispatch("pointerdown", { pointerId: 41, clientX: 300, clientY: 360, target: canvas });
  canvas.dispatch("pointermove", { pointerId: 41, clientX: 340, clientY: 360, target: canvas });
  canvas.dispatch("pointerup", { pointerId: 41, clientX: 340, clientY: 360, target: canvas });
  assert.equal(state.moveTarget, null, "a stick push is not a walk order");
});

test("the tap threshold is exactly 10 px: 9 is a tap, 10 is a drag", () => {
  const { state } = makeControls();

  canvas.dispatch("pointerdown", { pointerId: 50, clientX: 900, clientY: 360, target: canvas });
  canvas.dispatch("pointerup", {
    pointerId: 50,
    clientX: 900 + TAP_MAX_PX - 1,
    clientY: 360,
    target: canvas,
  });
  assert.ok(state.moveTarget, "9 px is still a tap");

  state.moveTarget = null;
  canvas.dispatch("pointerdown", { pointerId: 51, clientX: 900, clientY: 360, target: canvas });
  canvas.dispatch("pointerup", {
    pointerId: 51,
    clientX: 900 + TAP_MAX_PX,
    clientY: 360,
    target: canvas,
  });
  assert.equal(state.moveTarget, null, "10 px is a drag");
});

test("a hold longer than 400 ms is not a tap", () => {
  const { state } = makeControls();

  canvas.dispatch("pointerdown", { pointerId: 60, clientX: 900, clientY: 360, target: canvas });
  nowMs += TAP_MAX_MS - 1;
  canvas.dispatch("pointerup", { pointerId: 60, clientX: 900, clientY: 360, target: canvas });
  assert.ok(state.moveTarget, "399 ms is still a tap");

  state.moveTarget = null;
  canvas.dispatch("pointerdown", { pointerId: 61, clientX: 900, clientY: 360, target: canvas });
  nowMs += TAP_MAX_MS + 1;
  canvas.dispatch("pointerup", { pointerId: 61, clientX: 900, clientY: 360, target: canvas });
  assert.equal(state.moveTarget, null, "401 ms is a hold, not a tap");
});

/* ------------------------------------------------------------------ */
/* what must not break: the stick, the look drag, tap-to-move          */
/* ------------------------------------------------------------------ */

test("the floating stick and the right-half look drag still work", () => {
  const { mod, state } = makeControls();

  // floating stick on the left half
  canvas.dispatch("pointerdown", { pointerId: 70, clientX: 200, clientY: 400, target: canvas });
  assert.equal(elements.get("stick").classList.contains("live"), true);
  canvas.dispatch("pointermove", { pointerId: 70, clientX: 200 + 46, clientY: 400, target: canvas });
  assert.ok(Math.abs(mod.getMoveX() - 1) < 1e-6, `moveX was ${mod.getMoveX()}`);
  assert.equal(state.moveTarget, null, "steering the stick must not order a walk");
  canvas.dispatch("pointerup", { pointerId: 70, clientX: 200 + 46, clientY: 400, target: canvas });
  assert.equal(mod.getMoveX(), 0);

  // look drag on the right half
  canvas.dispatch("pointerdown", { pointerId: 71, clientX: 1000, clientY: 300, target: canvas });
  canvas.dispatch("pointermove", { pointerId: 71, clientX: 1060, clientY: 300, target: canvas });
  assert.ok(mod.getLookYaw() < 0, "the right half still turns the camera");
  assert.equal(mod.getMoveX(), 0, "the right half never starts the stick");
  canvas.dispatch("pointerup", { pointerId: 71, clientX: 1060, clientY: 300, target: canvas });
  assert.equal(state.moveTarget, null);
});
