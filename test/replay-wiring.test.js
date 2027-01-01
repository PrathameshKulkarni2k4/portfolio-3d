import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import { createState } from "../src/game/state.js";
import { createLoop } from "../src/game/loop.js";
import { createReplay, maskOf, keysOf, encodeRun } from "../src/game/replay.js";

// ---------------------------------------------------------------------------
// The replay wiring: the loop writes the input of every fixed step into the
// run log and reads it back out again, so a run is its seed plus its input.
// No browser and no WebGL — the loop runs on the same fake deps the loop tests
// use, with a real replay object driving it.
// ---------------------------------------------------------------------------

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

// one fixed step per animate() call, because dt is exactly 1/60 s
function makeLoop({ dt = 1 / 60 } = {}) {
  const state = createState();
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
  state.world = { steps: 0, step() { this.steps += 1; } };
  state.clock = { getDelta: () => dt, elapsedTime: 0 };
  state.heroSpeed = 0;

  let lastMove = { x: 0, y: 0, z: 0 };
  state.charCtrl = {
    computeColliderMovement: (_collider, move) => {
      lastMove = move;
    },
    computedMovement: () => lastMove,
    computedGrounded: () => true,
  };

  const promptEl = {
    textContent: "",
    classes: new Set(),
    classList: {
      add(c) { promptEl.classes.add(c); },
      remove(c) { promptEl.classes.delete(c); },
      contains(c) { return promptEl.classes.has(c); },
    },
  };

  const calls = { jump: 0, dash: 0 };
  const replay = createReplay(state, {});

  const deps = {
    pollGamepad: () => {},
    isPhotoMode: () => false,
    driftEmbers: () => {},
    driftDebris: () => {},
    driftDust: () => {},
    updateGame: () => {},
    updateGuides: () => {},
    updateBirds: () => {},
    updateSecret: () => {},
    updateNotes: () => {},
    updateChase: () => {},
    drawMinimap: () => {},
    updateMarker: () => {},
    updateSentinelBar: () => {},
    updateDayNight: () => {},
    formatClock: () => "12:00",
    blip: () => {},
    updateFootsteps: () => {},
    updateEngine: () => {},
    updateHero: () => {},
    capeUniforms: { uTime: { value: 0 }, uSpeed: { value: 0 } },
    ghost: { record: () => {}, replay: () => {} },
    driveCar: () => {},
    syncCarMesh: () => {},
    settings: { reduceMotion: true },
    skyState: { hemiBase: 1, moonBase: 0.4, nightFactor: 0 },
    sky: { targetX: 0, targetZ: 0 },
    hemi: { intensity: 1 },
    moon: { intensity: 0.4 },
    bokehPass: { enabled: false, uniforms: { focus: { value: 0 } } },
    bloom: { strength: 1, enabled: true },
    clockEl: { textContent: "" },
    STATIONS: [],
    promptEl,
    eVerb: "Press",
    getWeather: () => 0,
    getPanelOpen: () => false,
    getActiveGuide: () => null,
    getMobileActive: () => false,
    getMoveX: () => 0,
    getMoveZ: () => 0,
    getPadMoveX: () => 0,
    getPadMoveZ: () => 0,
    getLookYaw: () => 0,
    getLookPitch: () => 0,
    replay,
    jump: () => (calls.jump += 1),
    dash: () => (calls.dash += 1),
  };

  state.composer = { render: () => {} };

  const loop = createLoop(state, deps);
  return { state, loop, replay, calls, promptEl };
}

// run n fixed steps and hand back the hero's position after each one
function runSteps(env, n) {
  const positions = [];
  for (let i = 0; i < n; i++) {
    env.loop.animate();
    const t = env.state.playerBody.translation();
    positions.push({ x: t.x, y: t.y, z: t.z });
  }
  return positions;
}

/* ------------------------------------------------------------------ */
/* recording                                                           */
/* ------------------------------------------------------------------ */

test("the loop records the input of every fixed step while recording", () => {
  const env = makeLoop({ dt: 1 / 30 }); // two fixed steps per frame
  env.replay.start(1234);
  env.loop.resetReplaySteps();
  env.state.keys.add("KeyW");

  env.loop.animate();
  assert.equal(env.state.world.steps, 2, "the frame should have stepped twice");

  // W held from the first step: one keyframe at step 0, nothing after it
  const run = env.replay.toRun();
  assert.equal(run.seed, 1234);
  assert.equal(run.log.length, 1, `expected one keyframe, got ${run.log.length}`);
  assert.equal(run.log[0][0], 0, "the keyframe should sit on the first fixed step");
  assert.equal(run.log[0][1], maskOf(["KeyW"]), "the key mask should hold W");
});

test("the log is change-only: holding W for ten steps is one keyframe", () => {
  const env = makeLoop();
  env.replay.start(7);
  env.loop.resetReplaySteps();
  env.state.keys.add("KeyW");
  runSteps(env, 10);

  const run = env.replay.toRun();
  assert.equal(run.log.length, 1, `holding W logged ${run.log.length} keyframes`);

  // let go of W and press D: exactly one more keyframe, on the step it changed
  env.state.keys.delete("KeyW");
  env.state.keys.add("KeyD");
  runSteps(env, 3);
  const after = env.replay.toRun();
  assert.equal(after.log.length, 2, "the change should add one keyframe");
  assert.equal(after.log[1][0], 10, "the keyframe belongs to the step it changed on");
  assert.equal(after.log[1][1], maskOf(["KeyD"]));
});

test("the recorder keeps a turn of the head, not only the keys", () => {
  const env = makeLoop();
  env.replay.start(99);
  env.loop.resetReplaySteps();
  env.state.camera.rotation.set(0.25, 1.1, 0);
  runSteps(env, 1);

  const [, , yawDeg, pitchDeg] = env.replay.toRun().log[0];
  assert.ok(Math.abs(yawDeg - (1.1 * 180) / Math.PI) < 0.01, `yaw was ${yawDeg}`);
  assert.ok(Math.abs(pitchDeg - (0.25 * 180) / Math.PI) < 0.01, `pitch was ${pitchDeg}`);
});

test("the log records nothing once the run has stopped", () => {
  const env = makeLoop();
  env.replay.start(5);
  env.loop.resetReplaySteps();
  env.state.keys.add("KeyW");
  runSteps(env, 2);
  env.replay.stop();
  assert.equal(env.replay.mode, "live");
  env.state.keys.add("KeyD");
  runSteps(env, 4);
  assert.equal(env.replay.toRun().log.length, 1, "a stopped run kept recording");
});

/* ------------------------------------------------------------------ */
/* replaying                                                           */
/* ------------------------------------------------------------------ */

test("a recorded run replays the same movement with no keys held", () => {
  const recorded = makeLoop();
  recorded.replay.start(1234);
  recorded.loop.resetReplaySteps();
  recorded.state.camera.rotation.set(0.2, 0.9, 0);
  recorded.state.keys.add("KeyW");
  const before = runSteps(recorded, 24);

  const run = recorded.replay.toRun();
  assert.ok(run.log.length >= 1);

  const played = makeLoop();
  assert.equal(played.replay.load(run), true, "the run should load");
  assert.equal(played.replay.mode, "replay");
  played.loop.resetReplaySteps();
  assert.equal(played.state.keys.size, 0, "nothing is held down in the replay");
  const after = runSteps(played, 24);

  // the log stores the look to a hundredth of a degree, so the replay starts
  // from a yaw that is a hair off the recorded one and the paths part by
  // micrometres — the same path, to a tolerance
  assert.equal(after.length, before.length);
  for (let i = 0; i < before.length; i++) {
    for (const axis of ["x", "y", "z"]) {
      assert.ok(
        Math.abs(after[i][axis] - before[i][axis]) < 1e-3,
        `step ${i} ${axis}: ${after[i][axis]} vs ${before[i][axis]}`
      );
    }
  }
  // and it really moved: the hero should not still be standing on the spot
  assert.ok(Math.hypot(after[23].x - before[0].x, after[23].z - before[0].z) > 0.1);
});

test("the replayed look is the recorded look", () => {
  const recorded = makeLoop();
  recorded.replay.start(31);
  recorded.loop.resetReplaySteps();
  recorded.state.camera.rotation.set(0.3, -1.4, 0);
  runSteps(recorded, 1);
  const run = recorded.replay.toRun();

  const played = makeLoop();
  played.replay.load(run);
  played.loop.resetReplaySteps();
  played.state.camera.rotation.set(0, 0, 0);
  runSteps(played, 1);

  assert.ok(Math.abs(played.state.camera.rotation.y + 1.4) < 0.001);
  assert.ok(Math.abs(played.state.camera.rotation.x - 0.3) < 0.001);
  assert.equal(played.state.camera.rotation.z, 0);
});

test("the live keyboard does not move the hero during a replay", () => {
  const recorded = makeLoop();
  recorded.replay.start(77);
  recorded.loop.resetReplaySteps();
  recorded.state.keys.add("KeyW");
  const before = runSteps(recorded, 16);
  const run = recorded.replay.toRun();

  // a second run of the same log, this time with D held down live
  const played = makeLoop();
  played.replay.load(run);
  played.loop.resetReplaySteps();
  played.state.keys.add("KeyD");
  const after = runSteps(played, 16);

  assert.deepEqual(after, before, "a live keypress steered the replayed run");
});

test("a replay runs the hero even though nothing holds the pointer lock", () => {
  const recorded = makeLoop();
  recorded.replay.start(11);
  recorded.loop.resetReplaySteps();
  recorded.state.keys.add("KeyW");
  runSteps(recorded, 12);
  const run = recorded.replay.toRun();

  const played = makeLoop();
  played.state.controls.isLocked = false; // no pointer lock, as in a replay
  played.replay.load(run);
  played.loop.resetReplaySteps();
  const after = runSteps(played, 12);
  const t = after[11];
  assert.ok(Math.hypot(t.x, t.z) > 0.1, "the hero never moved during the replay");
});

test("jump and dash fire on the rising edge of their recorded bit", () => {
  const recorded = makeLoop();
  recorded.replay.start(3);
  recorded.loop.resetReplaySteps();
  runSteps(recorded, 2);
  recorded.state.keys.add("Space");
  runSteps(recorded, 3); // held for three steps: one rising edge
  recorded.state.keys.add("ShiftLeft");
  runSteps(recorded, 3);
  const run = recorded.replay.toRun();

  const played = makeLoop();
  played.replay.load(run);
  played.loop.resetReplaySteps();
  runSteps(played, 8);

  assert.equal(played.calls.jump, 1, `jump fired ${played.calls.jump} times`);
  assert.equal(played.calls.dash, 1, `dash fired ${played.calls.dash} times`);
});

test("resetReplaySteps puts the step counter back to zero", () => {
  const recorded = makeLoop();
  recorded.replay.start(4);
  recorded.loop.resetReplaySteps();
  recorded.state.keys.add("KeyW");
  runSteps(recorded, 5);
  const run = recorded.replay.toRun();

  const played = makeLoop();
  played.replay.load(run);
  played.loop.resetReplaySteps();
  played.state.keys.add("KeyD");
  // the first fixed step of the replay must read the log from step 0, not from
  // wherever the previous run left off
  const before = runSteps(played, 3);
  assert.ok(Math.hypot(before[2].x, before[2].z) > 0.05, "the replay did not start at step 0");
});

test("the loop still builds and runs with no replay in its deps", () => {
  // the loop tests build it that way: deps.replay is undefined there
  const env = makeLoop();
  delete env.state.replay;
  const bare = createLoop(env.state, {
    pollGamepad: () => {},
    isPhotoMode: () => false,
    driftEmbers: () => {},
    driftDebris: () => {},
    driftDust: () => {},
    updateGame: () => {},
    updateGuides: () => {},
    updateBirds: () => {},
    updateSecret: () => {},
    updateNotes: () => {},
    updateChase: () => {},
    drawMinimap: () => {},
    updateMarker: () => {},
    updateSentinelBar: () => {},
    updateDayNight: () => {},
    formatClock: () => "12:00",
    blip: () => {},
    updateFootsteps: () => {},
    updateEngine: () => {},
    updateHero: () => {},
    capeUniforms: { uTime: { value: 0 }, uSpeed: { value: 0 } },
    ghost: { record: () => {}, replay: () => {} },
    driveCar: () => {},
    syncCarMesh: () => {},
    settings: { reduceMotion: true },
    skyState: { hemiBase: 1, moonBase: 0.4, nightFactor: 0 },
    sky: { targetX: 0, targetZ: 0 },
    hemi: { intensity: 1 },
    moon: { intensity: 0.4 },
    bokehPass: { enabled: false, uniforms: { focus: { value: 0 } } },
    bloom: { strength: 1, enabled: true },
    clockEl: { textContent: "" },
    STATIONS: [],
    promptEl: env.promptEl,
    eVerb: "Press",
    getWeather: () => 0,
    getPanelOpen: () => false,
    getActiveGuide: () => null,
    getMobileActive: () => false,
    getMoveX: () => 0,
    getMoveZ: () => 0,
    getPadMoveX: () => 0,
    getPadMoveZ: () => 0,
    getLookYaw: () => 0,
    getLookPitch: () => 0,
  });
  env.state.keys.add("KeyW");
  bare.animate();
  assert.equal(env.state.world.steps, 1, "the loop should still step without a replay");
  assert.equal(typeof bare.resetReplaySteps, "function");
});

/* ------------------------------------------------------------------ */
/* the URL                                                             */
/* ------------------------------------------------------------------ */

test("toUrl then load gives back the same inputAt answers", () => {
  const a = makeLoop();
  a.replay.start(2024);
  a.loop.resetReplaySteps();
  a.state.keys.add("KeyW");
  runSteps(a, 4);
  a.state.keys.delete("KeyW");
  a.state.keys.add("KeyD");
  runSteps(a, 4);

  const url = a.replay.toUrl("https://example.test/");
  assert.ok(url.startsWith("https://example.test/#run="), url);
  const hash = url.slice(url.indexOf("#"));
  assert.ok(hash.startsWith("#run="));

  const b = makeLoop();
  assert.equal(b.replay.load(hash), true, "the hash should load");
  assert.equal(b.replay.seed, 2024);
  assert.equal(b.replay.mode, "replay");

  for (let step = 0; step < 8; step++) {
    assert.deepEqual(b.replay.inputAt(step), a.replay.inputAt(step), `step ${step}`);
  }
  // the key set is the one that was recorded, and it changes where it changed
  assert.equal(b.replay.inputAt(0).keys, maskOf(["KeyW"]));
  assert.equal(b.replay.inputAt(4).keys, maskOf(["KeyD"]));
  assert.deepEqual(keysOf(b.replay.inputAt(4).keys), ["KeyD"]);
});

test("a garbage #run= hash leaves the replay live", () => {
  for (const bad of ["#run=zzz", "#run=", "#run=!!!", "#nothing", "", "#run=eyJ2IjoyfQ"]) {
    const env = makeLoop();
    assert.equal(env.replay.load(bad), false, `${bad} should not load`);
    assert.equal(env.replay.mode, "live", `${bad} changed the mode`);
    assert.equal(env.replay.inputAt(0), null);
  }
});

test("a run with a seed keeps its seed through the URL", () => {
  const env = makeLoop();
  env.replay.start(0);
  env.loop.resetReplaySteps();
  env.state.keys.add("KeyW");
  runSteps(env, 2);
  const hash = env.replay.toUrl("https://example.test/").split("#")[1];

  const other = makeLoop();
  assert.equal(other.replay.load("#" + hash), true);
  assert.equal(other.replay.seed, 0);
});

/* ------------------------------------------------------------------ */
/* main.js wiring, read as text                                        */
/* ------------------------------------------------------------------ */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const main = readFileSync(join(root, "src/main.js"), "utf8");

test("main.js creates the replay before the world is built", () => {
  const replayAt = main.indexOf("createReplay(");
  assert.ok(replayAt > 0, "main.js never creates a replay");
  for (const world of ["createPlaza(", "createCity(", "createTerrain("]) {
    const at = main.indexOf(world);
    assert.ok(at > 0, `main.js never calls ${world}`);
    assert.ok(replayAt < at, `the replay is created after ${world}`);
  }
  assert.match(main, /state\.replay = replay/);
});

test("main.js reads the URL hash before it applies the seed", () => {
  const loadAt = main.indexOf("replay.load(location.hash)");
  assert.ok(loadAt > 0, "main.js never reads the run out of the URL");
  const seedAt = main.indexOf("setWorldSeed(replay.seed)");
  assert.ok(seedAt > 0, "main.js never applies the run's seed");
  assert.ok(loadAt < seedAt, "the seed is applied before the hash is read");
  assert.ok(seedAt < main.indexOf("createPlaza("), "the seed is applied after the world was built");
});

test("main.js hands the replay to the loop and the controls", () => {
  const loopDeps = main.slice(main.indexOf("createLoop(state, {"));
  assert.match(loopDeps, /\n\s*replay,\n/, "createLoop is not given the replay");
  assert.match(loopDeps, /\n\s*jump,\n/, "createLoop is not given jump()");
  assert.match(loopDeps, /\n\s*dash,\n/, "createLoop is not given dash()");

  const controlDeps = main.slice(main.indexOf("createControls({"));
  assert.match(controlDeps, /\n\s*replay,\n/, "createControls is not given the replay");
  assert.match(controlDeps, /\n\s*startRun,\n/, "createControls is not given startRun()");
  assert.match(controlDeps, /\n\s*shareReplay,\n/, "createControls is not given shareReplay()");
});

test("main.js exposes the replay for manual testing", () => {
  assert.match(main, /window\.__p3d = \{[^}]*replay/);
});

test("a valid run string survives encode and decode", () => {
  const run = { v: 1, seed: 8, log: [[0, maskOf(["KeyW"]), 12.5, -3.25]] };
  const env = makeLoop();
  assert.equal(env.replay.load(encodeRun(run)), true);
  assert.deepEqual(env.replay.toRun(), run);
});
