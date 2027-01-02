import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createState } from "../src/game/state.js";
import { createLoop, INTRO_LEN } from "../src/game/loop.js";

// the loop drives itself with requestAnimationFrame — in node we just let the
// frame run once and never ask for the next one
globalThis.requestAnimationFrame = () => 0;

function makePlayer() {
  let t = { x: 0, y: 1.1, z: 0 };
  return {
    translation: () => t,
    setNextKinematicTranslation: (p) => {
      t = { ...p };
    },
  };
}

function makeCarBody() {
  let t = { x: 5.5, y: 1, z: 8.5 };
  return {
    translation: () => t,
    setTranslation: (p) => {
      t = p;
    },
  };
}

function makeLoop({ dt = 1 / 60, weather = 0, reduceMotion = false } = {}) {
  const state = createState();
  // the loop destructures its deps once, so anything a test wants to change
  // mid-run has to go through a flag the dep closure reads
  const flags = {
    weather,
    photo: false,
    panelOpen: false,
    guide: null,
    stations: [],
  };
  state.scene = new THREE.Scene();
  state.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 500);
  state.camera.position.set(0, 2, 10);
  state.renderer = { shadowMap: { enabled: true } };
  state.keys = new Set();
  state.controls = { isLocked: true };
  state.game = { dashUntil: 0 };
  state.playerBody = makePlayer();
  state.carBody = makeCarBody();
  state.playerCollider = { name: "collider" };
  state.world = {
    steps: 0,
    step() {
      this.steps += 1;
    },
  };
  state.clock = { getDelta: () => dt, elapsedTime: 0 };
  state.heroSpeed = 0;

  const calls = {
    stepped: [],
    rendered: 0,
    updaters: 0,
    minimap: 0,
    marker: 0,
    sentinelBar: 0,
    dayNight: 0,
    footsteps: [],
    engine: [],
    walked: 0,
    driven: 0,
    synced: 0,
  };

  // the walker asks the character controller how far it may move; hand back
  // exactly what it asked for
  let lastMove = { x: 0, y: 0, z: 0 };
  state.charCtrl = {
    computeColliderMovement: (_collider, move) => {
      lastMove = move;
      calls.stepped.push(move);
    },
    computedMovement: () => lastMove,
    computedGrounded: () => true,
  };

  const promptEl = {
    textContent: "",
    classes: new Set(),
    classList: {
      add(c) {
        promptEl.classes.add(c);
      },
      remove(c) {
        promptEl.classes.delete(c);
      },
      contains(c) {
        return promptEl.classes.has(c);
      },
    },
  };

  const skyState = { hemiBase: 1, moonBase: 0.4, nightFactor: 0 };
  const sky = { targetX: 0, targetZ: 0 };
  const hemi = { intensity: 1 };
  const moon = { intensity: 0.4 };
  const bloom = { strength: 1, enabled: true };
  const bokehPass = { enabled: false, uniforms: { focus: { value: 0 } } };

  const deps = {
    pollGamepad: () => {},
    isPhotoMode: () => flags.photo,
    driftEmbers: () => {},
    driftDebris: () => {},
    driftDust: () => {},
    updateGame: () => (calls.updaters += 1),
    updateGuides: () => (calls.updaters += 1),
    updateBirds: () => (calls.updaters += 1),
    updateSecret: () => (calls.updaters += 1),
    updateNotes: () => (calls.updaters += 1),
    updateChase: () => (calls.updaters += 1),
    drawMinimap: () => (calls.minimap += 1),
    updateMarker: () => (calls.marker += 1),
    updateSentinelBar: () => (calls.sentinelBar += 1),
    updateDayNight: () => (calls.dayNight += 1),
    formatClock: () => "12:00",
    blip: () => {},
    updateFootsteps: (_dt, walking) => calls.footsteps.push(walking),
    updateEngine: (_on, speed) => calls.engine.push(speed),
    updateHero: () => {},
    capeUniforms: { uTime: { value: 0 }, uSpeed: { value: 0 } },
    ghost: { record: () => {}, replay: () => {} },
    driveCar: () => (calls.driven += 1),
    syncCarMesh: () => (calls.synced += 1),
    settings: { reduceMotion },
    skyState,
    sky,
    hemi,
    moon,
    bokehPass,
    bloom,
    clockEl: { textContent: "" },
    STATIONS: flags.stations, // the same array for the whole run
    promptEl,
    eVerb: "Press",
    getWeather: () => flags.weather,
    getPanelOpen: () => flags.panelOpen,
    getActiveGuide: () => flags.guide,
    getMobileActive: () => false,
    getMoveX: () => 0,
    getMoveZ: () => 0,
    getPadMoveX: () => 0,
    getPadMoveZ: () => 0,
    getLookYaw: () => 0,
    getLookPitch: () => 0,
  };
  state.composer = {
    render() {
      calls.rendered += 1;
    },
  };

  const loop = createLoop(state, deps);
  return { state, loop, calls, flags, promptEl, skyState, sky, hemi, moon, bokehPass };
}

test("INTRO_LEN is the 3.6 s fly-in over the ruins", () => {
  assert.equal(INTRO_LEN, 3.6);
});

test("skipIntro ends the fly-in immediately", () => {
  const { state, loop } = makeLoop();
  state.introT = INTRO_LEN;
  loop.skipIntro();
  assert.equal(state.introT, 0);
});

test("the fly-in starts high above the plaza and comes down", () => {
  const { state, loop } = makeLoop({ dt: 1 / 60 });
  state.introT = INTRO_LEN;
  loop.animate();
  assert.ok(state.introT < INTRO_LEN, "the intro timer did not run down");
  // the first frame is still almost at the opening shot (46, 30, 58)
  assert.ok(state.camera.position.x > 40, `x = ${state.camera.position.x}`);
  assert.ok(state.camera.position.y > 25, `y = ${state.camera.position.y}`);
});

// M4: the fly-in is motion, so it respects the reduce-motion setting — which
// main.js now defaults from prefers-reduced-motion at startup
test("reduce motion skips the intro fly-in", () => {
  const { state, loop } = makeLoop({ dt: 1 / 60, reduceMotion: true });
  state.introT = INTRO_LEN;
  loop.animate();
  assert.equal(state.introT, 0, "the intro should be cancelled outright");
  assert.ok(
    state.camera.position.y < 25,
    `the camera should not have flown up, y = ${state.camera.position.y}`
  );
});

test("the intro still plays when reduce motion is off", () => {
  const { state, loop } = makeLoop({ dt: 1 / 60, reduceMotion: false });
  state.introT = INTRO_LEN;
  loop.animate();
  assert.ok(state.introT > 0, "the intro timer should still be running");
});

test("a frame calls every updater once and renders once", () => {
  const { loop, calls } = makeLoop();
  loop.animate();
  assert.equal(calls.updaters, 6, "the six per-frame updaters should each run");
  assert.equal(calls.rendered, 1);
});

test("the simulation advances in fixed 1/60 s slices, not per frame", () => {
  const { state, loop, calls } = makeLoop({ dt: 1 / 30 });
  loop.animate();
  assert.equal(state.world.steps, 2, "a 1/30 s frame should step physics twice");
  assert.equal(calls.stepped.length, 2, "the walker should have run twice");
});

test("a very long frame is clamped to at most five physics steps", () => {
  const { state, loop } = makeLoop({ dt: 10 });
  loop.animate();
  assert.ok(state.world.steps <= 5, `ran ${state.world.steps} steps`);
  assert.ok(state.world.steps >= 1);
});

test("photo mode renders the frame but does not step the world", () => {
  const { state, loop, flags, calls } = makeLoop();
  flags.photo = true;
  loop.animate();
  assert.equal(state.world.steps, 0);
  assert.equal(calls.rendered, 1);
});

test("the minimap and the sentinel bar update every other frame", () => {
  const { loop, calls } = makeLoop();
  loop.animate(); // frame 1
  assert.equal(calls.minimap, 0);
  loop.animate(); // frame 2
  assert.equal(calls.minimap, 1);
  assert.equal(calls.marker, 1);
  assert.equal(calls.sentinelBar, 1);
});

test("the field of view eases toward its target instead of snapping", () => {
  const { state, loop } = makeLoop();
  state.keys.add("ShiftLeft"); // sprinting asks for a 74 degree field of view
  loop.animate();
  assert.equal(state.fovTarget, 74);
  assert.ok(state.camera.fov > 70, "the field of view did not move");
  assert.ok(state.camera.fov < 74, "the field of view snapped");
});

test("a hit shakes the camera and the shake wears off", () => {
  const { state, loop } = makeLoop();
  state.shake = 0.5;
  loop.animate();
  assert.ok(state.shake < 0.5, "the shake did not decay");
});

test("the shadow box follows the hero", () => {
  const { state, loop, sky } = makeLoop();
  state.playerBody.setNextKinematicTranslation({ x: 0, y: 1.1, z: 0 });
  loop.animate();
  assert.equal(sky.targetX, state.playerBody.translation().x);
  assert.equal(sky.targetZ, state.playerBody.translation().z);
});

test("the walker eases the hero up to walking speed", () => {
  const { state, loop } = makeLoop();
  state.keys.add("KeyW");
  loop.animate();
  const first = state.heroSpeed;
  assert.ok(first > 0, "the hero did not start moving");
  assert.ok(first < 1, `the hero snapped to ${first} m/s in one step`);

  for (let i = 0; i < 60; i++) loop.animate();
  assert.ok(
    Math.abs(state.heroSpeed - 5.5) < 0.2,
    `walking speed settled at ${state.heroSpeed}`
  );
});

test("the walker does not move the hero while a panel is open", () => {
  const { state, loop, flags } = makeLoop();
  flags.panelOpen = true;
  state.keys.add("KeyW");
  loop.animate();
  assert.equal(state.heroSpeed, 0);
});

test("dashing triples the speed and widens the field of view", () => {
  const { state, loop } = makeLoop();
  state.keys.add("KeyW");
  state.game.dashUntil = performance.now() / 1000 + 5;
  for (let i = 0; i < 90; i++) loop.animate();
  assert.ok(state.heroSpeed > 9, `dash speed was ${state.heroSpeed}`);
  assert.equal(state.fovTarget, 78);
});

test("the prompt offers the station you are standing next to", () => {
  const { state, loop, promptEl, flags } = makeLoop();
  const station = { id: "about", label: "About me", pos: [0, 0, 0] };
  flags.stations.push(station); // the loop holds on to the array, so fill it in place
  state.playerBody.setNextKinematicTranslation({ x: 0, y: 1.1, z: 0 });
  loop.animate();
  assert.equal(state.nearStation, station);
  assert.equal(promptEl.textContent, "Press E — About me");
  assert.equal(promptEl.classList.contains("hidden"), false);
});

test("the walker keeps the car mesh in sync with the physics", () => {
  const { loop, calls } = makeLoop();
  loop.animate();
  assert.ok(calls.synced >= 1);
});

test("driving hands the fixed step to the car instead of the walker", () => {
  const { state, loop, calls } = makeLoop();
  state.driving = true;
  loop.animate();
  assert.ok(calls.driven >= 1);
  assert.equal(calls.synced, 0, "the walker should not have run while driving");
});

test("the cinematic camera stays put until a station panel is open", () => {
  const { state, loop } = makeLoop();
  const before = state.camera.position.clone();
  loop.cinematicCamera(0.016);
  assert.deepEqual(state.camera.position.toArray(), before.toArray());
});

test("the cinematic camera frames the guide while a panel is open", () => {
  const { state, loop, flags } = makeLoop();
  flags.panelOpen = true;
  flags.guide = { mesh: { position: new THREE.Vector3(6, 1, 0) } };
  state.playerBody.setNextKinematicTranslation({ x: 0, y: 1.1, z: 0 });
  const before = state.camera.position.clone();
  loop.cinematicCamera(0.5);
  assert.notDeepEqual(state.camera.position.toArray(), before.toArray());
  // it stands off to one side of the guide at eye height
  assert.equal(state.camDesired.y, 2.35);
  assert.equal(state.camTarget.y, 1.45);
});

// ---------------------------------------------------------------------------
// M7 — pause and resume.
//
// A background tab gets no frames, so the clock keeps its old timestamp and
// the first frame back would hand the whole hidden stretch over as one delta.
// These tests drive a document stub and a fake clock to check both halves: the
// frame steps nothing while hidden, and the visibility change resets the clock
// so the first dt back is small.
// ---------------------------------------------------------------------------

// the smallest document the loop talks to: a hidden flag and a listener list
function makeDocument() {
  const listeners = new Map();
  return {
    hidden: false,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type) || [];
      const i = list.indexOf(fn);
      if (i >= 0) list.splice(i, 1);
    },
    fire(type) {
      for (const fn of listeners.get(type) || []) fn({ type });
    },
    listenerCount(type) {
      return (listeners.get(type) || []).length;
    },
  };
}

// a clock that behaves like THREE.Clock: getDelta is the time since the last
// read, stop() freezes it, start() puts its timestamp at now and zeroes
// elapsedTime. `deltas` records what the loop was actually handed.
function makeFakeClock() {
  let now = 0;
  const clock = {
    running: true,
    elapsedTime: 0,
    _last: 0,
    reads: 0,
    deltas: [],
    getDelta() {
      clock.reads += 1;
      if (!clock.running) return 0;
      const d = (now - clock._last) / 1000;
      clock._last = now;
      clock.elapsedTime += d;
      clock.deltas.push(d);
      return d;
    },
    stop() {
      clock.running = false;
    },
    start() {
      clock.running = true;
      clock._last = now;
      clock.elapsedTime = 0;
    },
  };
  return {
    clock,
    advance(ms) {
      now += ms;
    },
  };
}

test("M7: the loop steps nothing while document.hidden is true", () => {
  const doc = makeDocument();
  globalThis.document = doc;
  try {
    const { state, loop, calls } = makeLoop({ dt: 1 / 60 });
    doc.hidden = true;
    loop.animate();
    assert.equal(state.world.steps, 0, "physics must not step in a hidden tab");
    assert.equal(calls.updaters, 0, "no per-frame updater should run");
    assert.equal(calls.stepped.length, 0, "the walker must not run");
    assert.equal(calls.rendered, 0, "a hidden frame must not render");

    // …and it steps again the moment the tab is back
    doc.hidden = false;
    loop.animate();
    assert.ok(state.world.steps > 0, "the loop should resume once visible");
    assert.equal(calls.rendered, 1);
  } finally {
    delete globalThis.document;
  }
});

test("M7: the loop listens for visibilitychange when there is a document", () => {
  const doc = makeDocument();
  globalThis.document = doc;
  try {
    makeLoop({ dt: 1 / 60 });
    assert.equal(doc.listenerCount("visibilitychange"), 1);
  } finally {
    delete globalThis.document;
  }
});

test("M7: becoming visible resets the clock, so the first dt back is small", () => {
  const doc = makeDocument();
  globalThis.document = doc;
  try {
    const { state, loop } = makeLoop({ dt: 1 / 60 });
    const fake = makeFakeClock();
    state.clock = fake.clock;

    // a normal 60 fps frame first, so the clock has a timestamp to be stale
    fake.advance(16.7);
    loop.animate();
    assert.ok(fake.clock.deltas.at(-1) > 0.01, "the first frame should have a real dt");

    // the tab goes away for 30 s: the listener fires, no frames run
    doc.hidden = true;
    doc.fire("visibilitychange");
    assert.equal(fake.clock.running, false, "the clock should be stopped while hidden");
    fake.advance(30000);

    // …and comes back
    doc.hidden = false;
    doc.fire("visibilitychange");
    const before = fake.clock.elapsedTime;
    loop.animate();
    const dt = fake.clock.deltas.at(-1);
    assert.ok(dt < 0.05, `the first dt back was ${dt} s — the hidden 30 s leaked in`);
    // elapsedTime (the shader time) carries on rather than jumping back to 0
    assert.ok(
      fake.clock.elapsedTime >= before,
      "elapsedTime should not have been reset to zero"
    );
    // the fixed-step accumulator did not burst: one small frame, at most one step
    assert.ok(state.world.steps <= 2, `the resume frame ran ${state.world.steps} steps`);
  } finally {
    delete globalThis.document;
  }
});

test("M7: the clock is not read while the tab is hidden", () => {
  const doc = makeDocument();
  globalThis.document = doc;
  try {
    const { state, loop } = makeLoop({ dt: 1 / 60 });
    const fake = makeFakeClock();
    state.clock = fake.clock;
    doc.hidden = true;
    doc.fire("visibilitychange");
    fake.advance(5000);
    loop.animate();
    loop.animate();
    assert.equal(fake.clock.reads, 0, "a hidden frame must not read the clock");
    assert.equal(fake.clock.deltas.length, 0);
  } finally {
    delete globalThis.document;
  }
});
