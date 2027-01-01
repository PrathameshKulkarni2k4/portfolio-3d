import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

// ---------------------------------------------------------------------------
// Controls talks to the DOM on three fronts: the HUD buttons, window-level
// keyboard events and the touch stick. All of it is stubbed here; the pointer
// lock itself is a fake document.body, because the real thing needs a browser.
// ---------------------------------------------------------------------------

function stubElement(id) {
  const handlers = new Map();
  const classes = new Set();
  return {
    id,
    textContent: "",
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
  exitPointerLock() {
    pointerLock.unlocked += 1;
  },
};

const pointerLock = { requested: 0, unlocked: 0 };
const body = {
  ownerDocument: docListeners,
  requestPointerLock() {
    pointerLock.requested += 1;
  },
};

globalThis.document = {
  body,
  getElementById: (id) => {
    if (!elements.has(id)) elements.set(id, stubElement(id));
    return elements.get(id);
  },
  querySelector: () => null,
  addEventListener: docListeners.addEventListener,
  removeEventListener: docListeners.removeEventListener,
};

// window: an event target plus the two globals the module reads
const winHandlers = new Map();
globalThis.window = {
  innerWidth: 1280,
  innerHeight: 720,
  addEventListener(type, fn) {
    if (!winHandlers.has(type)) winHandlers.set(type, []);
    winHandlers.get(type).push(fn);
  },
  removeEventListener() {},
  matchMedia: () => ({ matches: false }),
};
function pressWindow(type, event) {
  for (const fn of winHandlers.get(type) || []) fn(event);
}

// the gamepad the tests hand to navigator.getGamepads()
let pads = [];
globalThis.navigator = { getGamepads: () => pads };

const { createControls } = await import("../src/ui/controls.js");
const { createState } = await import("../src/game/state.js");
const { createReplay } = await import("../src/game/replay.js");

const canvas = stubElement("canvas");

function makeControls(overrides = {}) {
  const state = createState();
  // a run opened from a link is already replaying before the controls exist,
  // so the replay has to be on the state the module is handed
  if (overrides.replay) state.replay = overrides.replay;
  const camera = new THREE.PerspectiveCamera(90, 1280 / 720, 0.1, 1000);
  camera.position.set(0, 10, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  const calls = {};
  const bump = (name) => () => void (calls[name] = (calls[name] || 0) + 1);
  const game = { started: false, startAt: 0 };
  const state2 = { torchOn: true };

  const deps = {
    camera,
    canvas,
    state,
    sfx: { torch: bump("sfx.torch") },
    initAudio: bump("initAudio"),
    INTRO_LEN: 3.6,
    ghost: { reset: bump("ghost.reset") },
    game,
    getWeather: () => 2,
    getPanelOpen: () => false,
    tryInteract: bump("tryInteract"),
    closePanel: bump("closePanel"),
    setWeather: (i) => (calls.setWeather = i),
    placeLamp: bump("placeLamp"),
    blast: bump("blast"),
    portalHop: bump("portalHop"),
    jump: bump("jump"),
    dash: bump("dash"),
    toggleHelp: (force) => {
      calls.toggleHelp = (calls.toggleHelp || 0) + 1;
      calls.toggleHelpForce = force === undefined ? "toggle" : force;
    },
    toggleTravel: bump("toggleTravel"),
    togglePhoto: bump("togglePhoto"),
    toggleFullscreen: bump("toggleFullscreen"),
    toggleMute: bump("toggleMute"),
    ...overrides,
  };

  // the tap raycast reads the camera's world matrix, which the engine would
  // have updated for us by now
  deps.camera.updateMatrixWorld();

  const mod = createControls(deps);
  return { mod, state, camera: deps.camera, calls, game, deps };
}

test.beforeEach(() => {
  pointerLock.requested = 0;
  pointerLock.unlocked = 0;
  pads = [];
  // fresh DOM stubs per test: the module hangs listeners on the elements it
  // looks up, and stale ones would fire for the previous instance
  elements.clear();
});

/* ------------------------------------------------------------------ */
/* the keyboard                                                        */
/* ------------------------------------------------------------------ */

test("keydown adds to the key set and keyup takes it out again", () => {
  const { mod, state } = makeControls();
  assert.equal(state.keys, mod.keys, "the shared state should hold the same set");

  pressWindow("keydown", { code: "KeyW" });
  assert.equal(mod.keys.has("KeyW"), true);

  pressWindow("keydown", { code: "KeyD" });
  assert.equal(mod.keys.size, 2);

  pressWindow("keyup", { code: "KeyW" });
  assert.equal(mod.keys.has("KeyW"), false);
  assert.equal(mod.keys.has("KeyD"), true);
});

test("every shortcut key maps to the action it is documented as", () => {
  const cases = [
    ["KeyE", "tryInteract"],
    ["KeyH", "toggleHelp"],
    ["KeyM", "toggleTravel"],
    ["KeyP", "togglePhoto"],
    ["KeyN", "toggleMute"],
    ["KeyV", "toggleFullscreen"],
    ["KeyL", "placeLamp"],
    ["KeyF", "blast"],
    ["KeyQ", "portalHop"],
    ["Space", "jump"],
    ["ShiftLeft", "dash"],
  ];
  for (const [code, action] of cases) {
    const { calls } = makeControls();
    pressWindow("keydown", { code });
    assert.ok(calls[action] >= 1, `${code} did not call ${action}()`);
  }
});

test("G steps the weather on from the current one", () => {
  const { calls } = makeControls();
  pressWindow("keydown", { code: "KeyG" });
  assert.equal(calls.setWeather, 3, "G should ask for the next weather after 2");
});

test("T toggles the torch and plays the click", () => {
  const { state, calls } = makeControls();
  assert.equal(state.torchOn, true);
  pressWindow("keydown", { code: "KeyT" });
  assert.equal(state.torchOn, false);
  assert.equal(calls["sfx.torch"], 1);
  pressWindow("keydown", { code: "KeyT" });
  assert.equal(state.torchOn, true);
  assert.equal(calls["sfx.torch"], 2);
});

test("Escape closes a panel and hides the help", () => {
  const { calls } = makeControls();
  pressWindow("keydown", { code: "Escape" });
  assert.equal(calls.closePanel, 1);
  assert.equal(calls.toggleHelp, 1);
  assert.equal(calls.toggleHelpForce, false, "Escape should force the help closed");
});

test("Space and Shift do nothing while you are driving", () => {
  const { calls, state } = makeControls();
  state.driving = true;
  pressWindow("keydown", { code: "Space" });
  pressWindow("keydown", { code: "ShiftLeft" });
  assert.equal(calls.jump, undefined);
  assert.equal(calls.dash, undefined);

  state.driving = false;
  pressWindow("keydown", { code: "Space" });
  assert.equal(calls.jump, 1);
});

test("an unrelated key only records the keypress", () => {
  const { calls } = makeControls();
  pressWindow("keydown", { code: "KeyW" });
  assert.deepEqual(calls, {});
});

/* ------------------------------------------------------------------ */
/* the start button                                                    */
/* ------------------------------------------------------------------ */

test("the start button wakes the audio, starts the timer and locks the pointer", () => {
  const { mod, state, calls, game } = makeControls();
  assert.equal(mod.E_VERB, "Press", "a desktop browser should say Press");
  assert.equal(mod.isTouch, false);

  elements.get("start-btn").click();

  assert.equal(calls.initAudio, 1);
  assert.equal(game.started, true);
  assert.ok(Number.isFinite(game.startAt) && game.startAt > 0);
  assert.equal(state.introT, 3.6);
  assert.equal(calls["ghost.reset"], 1);
  assert.equal(pointerLock.requested, 1);
});

test("a second click on start does not restart the timer", () => {
  const { game, calls } = makeControls();
  elements.get("start-btn").click();
  const startedAt = game.startAt;
  elements.get("start-btn").click();
  assert.equal(game.startAt, startedAt, "the run was restarted");
  assert.equal(calls["ghost.reset"], 1, "the ghost was reset twice");
  assert.equal(pointerLock.requested, 2, "the pointer should still be asked for");
});

test("losing the pointer brings the start card back unless a panel is open", () => {
  const { mod } = makeControls();
  mod.startEl.classList.add("hidden"); // as if the pointer had just been locked

  mod.controls.dispatchEvent({ type: "unlock" });
  assert.equal(mod.startEl.classList.contains("hidden"), false, "the start card did not come back");

  // an open panel keeps the card away
  mod.startEl.classList.add("hidden");
  const withPanel = makeControls({ getPanelOpen: () => true });
  withPanel.mod.controls.dispatchEvent({ type: "unlock" });
  assert.equal(
    withPanel.mod.startEl.classList.contains("hidden"),
    true,
    "the start card came back over an open station panel"
  );
});

/* ------------------------------------------------------------------ */
/* tap to move                                                         */
/* ------------------------------------------------------------------ */

test("a tap at the middle of the screen walks to where the camera is looking", () => {
  const { mod, state } = makeControls();
  mod.tapToMove(640, 360);
  assert.ok(state.moveTarget, "the tap did not set a move target");
  assert.ok(Math.abs(state.moveTarget.x) < 0.01, `x was ${state.moveTarget.x}`);
  assert.ok(Math.abs(state.moveTarget.z) < 0.01, `z was ${state.moveTarget.z}`);
  assert.deepEqual(Object.keys(state.moveTarget).sort(), ["x", "z"], "moveTarget is a ground point, x and z only");
});

test("a tap right of centre walks right, and a tap below centre walks towards you", () => {
  const camera = new THREE.PerspectiveCamera(90, 1280 / 720, 0.1, 1000);
  camera.position.set(0, 10, 0);
  camera.lookAt(0, 0, 0);

  const right = makeControls({ camera });
  right.mod.tapToMove(840, 360); // 200 px right of centre
  assert.ok(Math.abs(right.state.moveTarget.x - 5.5556) < 0.01, `x was ${right.state.moveTarget.x}`);
  assert.ok(Math.abs(right.state.moveTarget.z) < 0.01);

  const near = makeControls({ camera });
  near.mod.tapToMove(640, 510); // 150 px below centre
  assert.ok(Math.abs(near.state.moveTarget.x) < 0.01);
  assert.ok(Math.abs(near.state.moveTarget.z - 4.1655) < 0.01, `z was ${near.state.moveTarget.z}`);

  // a corner tap lands diagonally: left and away from the camera
  const corner = makeControls({ camera });
  corner.mod.tapToMove(0, 0);
  assert.ok(corner.state.moveTarget.x < -1, "a top-left tap should walk left");
  assert.ok(corner.state.moveTarget.z < -1, "a top-left tap should walk away");
});

test("the tap target does not depend on the last one", () => {
  const { mod, state } = makeControls();
  mod.tapToMove(840, 360);
  const first = { ...state.moveTarget };
  mod.tapToMove(440, 360);
  assert.ok(state.moveTarget.x < 0, "tapping left of centre should walk left");
  assert.ok(Math.abs(state.moveTarget.x + first.x) < 0.01, "the two taps should mirror each other");
});

test("a tap does nothing until the mobile controls are started", () => {
  const { mod, state } = makeControls();
  // desktop: the canvas drag/look handler ignores the pointerdown entirely
  canvas.dispatch("pointerdown", { pointerId: 7, clientX: 640, clientY: 360 });
  canvas.dispatch("pointerup", { pointerId: 7, clientX: 640, clientY: 360 });
  assert.equal(state.moveTarget, null, "a desktop click should not order a walk");
  assert.equal(mod.getMobileActive(), false);
});

/* ------------------------------------------------------------------ */
/* the touch stick                                                     */
/* ------------------------------------------------------------------ */

test("the touch stick maps a thumb offset to moveX / moveZ", () => {
  const { mod } = makeControls();
  const stick = elements.get("stick");

  // the stub rect is 120 × 120 at (40, 500), so the centre is (100, 560) and
  // the travel is 120 / 2 - 14 = 46 px
  stick.dispatch("pointerdown", { pointerId: 1, clientX: 100 + 46, clientY: 560 });
  assert.ok(Math.abs(mod.getMoveX() - 1) < 1e-6, `moveX was ${mod.getMoveX()}`);
  assert.ok(Math.abs(mod.getMoveZ()) < 1e-6);

  // pushing up (smaller clientY) walks forwards, which is +Z in moveZ
  stick.dispatch("pointermove", { pointerId: 1, clientX: 100, clientY: 560 - 46 });
  assert.ok(Math.abs(mod.getMoveZ() - 1) < 1e-6, `moveZ was ${mod.getMoveZ()}`);
  assert.ok(Math.abs(mod.getMoveX()) < 1e-6);

  // a thumb further out than the travel is clamped to the rim
  stick.dispatch("pointermove", { pointerId: 1, clientX: 100, clientY: 560 - 400 });
  assert.ok(Math.abs(mod.getMoveZ() - 1) < 1e-6, "the stick was not clamped to the rim");

  stick.dispatch("pointerup", { pointerId: 1 });
  assert.equal(mod.getMoveX(), 0);
  assert.equal(mod.getMoveZ(), 0);
});

test("a second finger moving does not steal the stick", () => {
  const { mod } = makeControls();
  const stick = elements.get("stick");
  stick.dispatch("pointerdown", { pointerId: 1, clientX: 100 + 23, clientY: 560 });
  const held = mod.getMoveX();
  stick.dispatch("pointermove", { pointerId: 2, clientX: 100 - 46, clientY: 560 });
  assert.equal(mod.getMoveX(), held, "another pointer moved the stick");
});

/* ------------------------------------------------------------------ */
/* the gamepad                                                         */
/* ------------------------------------------------------------------ */

function pad({ axes = [0, 0, 0, 0], buttons = [] } = {}) {
  return {
    connected: true,
    axes,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: !!buttons[i] })),
  };
}

test("the gamepad stick has a dead zone", () => {
  const { mod } = makeControls();

  pads = [pad({ axes: [0.1, -0.17] })];
  mod.pollGamepad();
  assert.equal(mod.getPadMoveX(), 0, "0.1 should be inside the dead zone");
  assert.equal(mod.getPadMoveZ(), 0, "-0.17 should be inside the dead zone");

  pads = [pad({ axes: [0.18, -0.18] })];
  mod.pollGamepad();
  assert.equal(mod.getPadMoveX(), 0.18, "the dead zone should be exclusive at 0.18");
  assert.equal(mod.getPadMoveZ(), -0.18);

  pads = [pad({ axes: [0.75, -1] })];
  mod.pollGamepad();
  assert.equal(mod.getPadMoveX(), 0.75);
  assert.equal(mod.getPadMoveZ(), -1);
});

test("an unplugged gamepad leaves the stick centred", () => {
  const { mod } = makeControls();
  pads = [pad({ axes: [0.9, 0.9] })];
  mod.pollGamepad();
  assert.equal(mod.getPadMoveX(), 0.9);

  pads = [];
  mod.pollGamepad();
  assert.equal(mod.getPadMoveX(), 0);
  assert.equal(mod.getPadMoveZ(), 0);

  pads = [null, { connected: false, axes: [1, 1], buttons: [] }];
  mod.pollGamepad();
  assert.equal(mod.getPadMoveX(), 0, "a disconnected pad should be ignored");
});

test("gamepad face buttons fire once per press, not once per frame", () => {
  const { mod, calls, state } = makeControls();

  pads = [pad({ buttons: [1] })]; // A — interact
  mod.pollGamepad();
  mod.pollGamepad();
  mod.pollGamepad();
  assert.equal(calls.tryInteract, 1, "the A button repeated while held");

  pads = [pad({ buttons: [] })];
  mod.pollGamepad();
  pads = [pad({ buttons: [1] })];
  mod.pollGamepad();
  assert.equal(calls.tryInteract, 2, "the A button did not fire again after a release");
});

test("the other gamepad buttons map to jump, dash, blast, torch and help", () => {
  const mapping = [
    [1, "jump"],
    [2, "dash"],
    [3, "blast"],
  ];
  for (const [index, action] of mapping) {
    const { mod, calls } = makeControls();
    pads = [pad({ buttons: { [index]: true } })];
    mod.pollGamepad();
    assert.equal(calls[action], 1, `gamepad button ${index} did not call ${action}()`);
  }

  const torch = makeControls();
  pads = [pad({ buttons: { 5: true } })];
  torch.mod.pollGamepad();
  assert.equal(torch.state.torchOn, false);
  assert.equal(torch.calls["sfx.torch"], 1);

  const help = makeControls();
  pads = [pad({ buttons: { 9: true } })];
  help.mod.pollGamepad();
  assert.equal(help.calls.toggleHelp, 1);
  assert.equal(help.calls.toggleHelpForce, "toggle", "the pad should just flip the help");
});

/* ------------------------------------------------------------------ */
/* the replay wiring                                                   */
/* ------------------------------------------------------------------ */

// a replay object that is mid-replay: the controls only ever ask it whether
// the run is being replayed
function replayingState() {
  const replay = createReplay(createState(), {});
  assert.equal(replay.load({ v: 1, seed: 12, log: [[0, 0, 0, 0]] }), true);
  return replay;
}

test("R asks for a replay link", () => {
  let shared = 0;
  const { mod } = makeControls({ shareReplay: () => (shared += 1) });
  pressWindow("keydown", { code: "KeyR" });
  assert.equal(shared, 1, "R should call shareReplay()");
  assert.equal(mod.keys.has("KeyR"), true, "R is still an ordinary key");
});

test("no gameplay key fires while a replay is running", () => {
  const codes = [
    "KeyE",
    "Space",
    "KeyF",
    "KeyQ",
    "KeyL",
    "KeyT",
    "KeyG",
    "KeyM",
    "KeyP",
    "KeyN",
    "KeyV",
    "KeyR",
    "KeyH",
    "ShiftLeft",
  ];
  let shared = 0;
  const { calls, mod } = makeControls({
    replay: replayingState(),
    shareReplay: () => (shared += 1),
  });
  for (const code of codes) pressWindow("keydown", { code });

  assert.deepEqual(calls, {}, `a live key reached the game: ${JSON.stringify(calls)}`);
  assert.equal(shared, 0, "R shared a link during a replay");
  assert.equal(mod.keys.size, 0, "a live key landed in the key set during a replay");
});

test("Escape still works during a replay", () => {
  const { calls } = makeControls({ replay: replayingState() });
  pressWindow("keydown", { code: "Escape" });
  assert.equal(calls.closePanel, 1);
  assert.equal(calls.toggleHelp, 1);
});

test("a run opened from a link starts the game by itself", () => {
  const { game, state, mod } = makeControls({ replay: replayingState() });
  assert.equal(game.started, true, "the start button was still required");
  assert.ok(Number.isFinite(game.startAt) && game.startAt > 0, "the timer did not start");
  assert.equal(state.introT, 0, "the fly-in should be skipped");
  assert.equal(mod.startEl.classList.contains("hidden"), true, "the start card should be gone");
});

test("with no run in the URL the game still waits for the start button", () => {
  const replay = createReplay(createState(), {}); // live, nothing loaded
  const { game, mod } = makeControls({ replay });
  assert.equal(game.started, false);
  assert.equal(mod.startEl.classList.contains("hidden"), false);
});

test("the start button starts the recording", () => {
  let started = 0;
  const { game } = makeControls({ startRun: () => (started += 1) });
  elements.get("start-btn").click();
  assert.equal(started, 1, "the start button should call startRun()");
  assert.equal(game.started, true);

  // a second click is not a new run, so it must not restart the recording
  elements.get("start-btn").click();
  assert.equal(started, 1, "the run was restarted on a second click");
});
