import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createState } from "../src/game/state.js";

// the fields main.js fills in as the engine, the physics and the input come up
const ENGINE_FIELDS = [
  "scene",
  "camera",
  "renderer",
  "composer",
  "world",
  "playerBody",
  "playerCollider",
  "charCtrl",
  "carBody",
  "carMesh",
  "keys",
  "game",
  "controls",
];

// the scratch vectors and the clock the modules share
const SHARED_VECTORS = [
  "tmpA",
  "tmpB",
  "forward",
  "up",
  "camTarget",
  "camDesired",
];

test("createState() starts empty and the engine fields fill in later", () => {
  const state = createState();
  for (const field of ENGINE_FIELDS) {
    assert.ok(field in state, `missing field: ${field}`);
    assert.equal(state[field], null, `${field} should start as null`);
  }
});

test("createState() gives every module the same shared object", () => {
  const state = createState();
  const hero = (s) => {
    s.heroSpeed = 4.2;
    s.heroDirX = 1;
    s.heroDirZ = -1;
  };
  const loop = (s) => s.heroSpeed;
  hero(state);
  assert.equal(loop(state), 4.2);
  assert.equal(state.heroDirX, 1);
  assert.equal(state.heroDirZ, -1);
});

test("the scratch vectors are real three.js vectors and none are shared", () => {
  const state = createState();
  const seen = new Set();
  for (const field of SHARED_VECTORS) {
    const v = state[field];
    assert.ok(v instanceof THREE.Vector3, `${field} is not a Vector3`);
    assert.ok(!seen.has(v), `${field} aliases another scratch vector`);
    seen.add(v);
  }
  assert.deepEqual(state.up.toArray(), [0, 1, 0]);
  assert.ok(state.clock instanceof THREE.Clock);
});

test("each createState() is a fresh object, so two runs cannot bleed into each other", () => {
  const a = createState();
  const b = createState();
  assert.notEqual(a, b);
  a.heroSpeed = 9;
  a.driving = true;
  a.tmpA.set(1, 2, 3);
  assert.equal(b.heroSpeed, 0);
  assert.equal(b.driving, false);
  assert.deepEqual(b.tmpA.toArray(), [0, 0, 0]);
});

test("the hero fields default to standing still with the torch on", () => {
  const state = createState();
  assert.equal(state.heroSpeed, 0);
  assert.equal(state.heroDirX, 0);
  assert.equal(state.heroDirZ, 0);
  assert.equal(state.torchOn, true);
});

test("the car fields default to parked with a 70 degree field of view", () => {
  const state = createState();
  assert.equal(state.driving, false);
  assert.equal(state.carSpeed, 0);
  assert.equal(state.carYaw, 0);
  assert.equal(state.fovTarget, 70);
});

test("the interaction fields default to nothing nearby", () => {
  const state = createState();
  assert.equal(state.nearStation, null);
  assert.equal(state.nearCar, false);
  assert.equal(state.moveTarget, null);
});

test("the loop fields the other files touch default to zero", () => {
  const state = createState();
  assert.equal(state.vy, 0);
  assert.equal(state.shake, 0);
  assert.equal(state.flashLevel, 0);
  assert.equal(state.introT, 0);
});

test("a setter written by one module is what the next one reads back", () => {
  const state = createState();
  // the driver writes these, the minimap and the HUD read them
  state.driving = true;
  state.carSpeed = 12.5;
  state.carYaw = 0.75;
  state.fovTarget = 74;
  assert.equal(state.driving, true);
  assert.equal(state.carSpeed, 12.5);
  assert.equal(state.carYaw, 0.75);
  assert.equal(state.fovTarget, 74);

  // the loop writes what is nearby, the prompts read it
  const station = { id: "about", label: "About" };
  state.nearStation = station;
  state.nearCar = true;
  assert.equal(state.nearStation, station);
  assert.equal(state.nearCar, true);

  // the fly-in and the hit shake are written by the loop, read by the camera
  state.introT = 3.6;
  state.shake = 0.4;
  state.vy = -6;
  state.flashLevel = 1;
  assert.equal(state.introT, 3.6);
  assert.equal(state.shake, 0.4);
  assert.equal(state.vy, -6);
  assert.equal(state.flashLevel, 1);
});
