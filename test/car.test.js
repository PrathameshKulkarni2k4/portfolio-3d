import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createState } from "../src/game/state.js";
import { createCar } from "../src/game/car.js";
import { terrainHeight } from "../src/world/terrain.js";

// a rigid body is only ever asked for its pose and told a velocity — a plain
// object with those four methods is enough to drive the car headlessly
function makeBody(x = 0, y = 1, z = 0) {
  let t = { x, y, z };
  let lin = { x: 0, y: 0, z: 0 };
  let rot = { x: 0, y: 0, z: 0, w: 1 };
  return {
    translation: () => t,
    setTranslation: (p) => {
      t = p;
    },
    linvel: () => lin,
    setLinvel: (v) => {
      lin = v;
    },
    setRotation: (r) => {
      rot = r;
    },
    rotation: () => rot,
  };
}

function makePrompt() {
  const classes = new Set();
  return {
    textContent: "",
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
    },
  };
}

function makeCar({ weather = 0, stones = 0 } = {}) {
  const state = createState();
  state.scene = new THREE.Scene();
  state.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 100);
  state.keys = new Set();
  state.game = { stones, finished: false };
  state.carBody = makeBody();
  state.playerBody = makeBody(0, 1, 0);
  state.controls = { isLocked: false, locked: 0, lock() { this.locked += 1; this.isLocked = true; } };

  const promptEl = makePrompt();
  const calls = { sentinel: 0, hurt: [], loads: [] };

  const car = createCar(state, {
    loader: { load: (url) => calls.loads.push(url) },
    assetBase: "/",
    getWeather: () => weather,
    getGame: () => state.game,
    getMobileActive: () => false,
    getMoveX: () => 0,
    getMoveZ: () => 0,
    terrainHeight,
    hurt: (n) => calls.hurt.push(n),
    sfx: { sentinel: () => (calls.sentinel += 1) },
    getPromptEl: () => promptEl,
    getEVerb: () => "Press",
  });

  return { state, car, promptEl, calls };
}

test("the car starts parked on the plaza edge with the tuned driving constants", () => {
  const { car } = makeCar();
  assert.deepEqual(car.CAR.start.toArray(), [5.5, 0.95, 8.5]);
  assert.equal(car.CAR.maxSpeed, 24);
  assert.equal(car.CAR.reverseSpeed, 8);
  assert.equal(car.CAR.accel, 15);
  assert.equal(car.CAR.brake, 30);
  assert.equal(car.CAR.drag, 0.45);
});

test("the car model is requested once, and the placeholder mesh goes into the scene", () => {
  const { car, calls } = makeCar();
  assert.deepEqual(calls.loads, ["/models/car.glb"]);
  assert.ok(car.carMesh.group.parent, "the car group was not added to the scene");
});

test("buildCarMesh() returns a group with four wheels and two tail lights", () => {
  const { car } = makeCar();
  const { group, wheels, tails } = car.buildCarMesh();

  assert.equal(group.type, "Group");
  assert.equal(wheels.length, 4);
  assert.equal(tails.length, 2);

  for (const w of wheels) {
    assert.ok(w.isMesh);
    assert.equal(group.children.includes(w), true);
    assert.equal(w.geometry.type, "CylinderGeometry");
    // the wheels sit in a rectangle either side of the body
    assert.ok(Math.abs(Math.abs(w.position.x) - 0.98) < 1e-6);
    assert.ok(Math.abs(Math.abs(w.position.z) - 1.35) < 1e-6);
  }
  for (const tail of tails) {
    assert.ok(group.children.includes(tail));
    assert.ok(tail.material.emissiveIntensity > 0, "tail lights should glow");
    assert.ok(tail.position.z < 0, "tail lights belong at the back");
  }
});

test("the placeholder body is marked so the glb can hide it", () => {
  const { car } = makeCar();
  const { group } = car.buildCarMesh();
  const placeholders = group.children.filter((c) => c.userData.placeholder);
  // body + cabin + four wheels
  assert.equal(placeholders.length, 6);
  for (const o of placeholders) assert.equal(o.isMesh, true);
});

test("the storm chaser is a second car parked out of sight", () => {
  const { car } = makeCar();
  assert.notEqual(car.chaser.group, car.carMesh.group);
  assert.equal(car.chaser.group.visible, false);
  assert.equal(car.chaser.wheels.length, 4);
  assert.equal(car.chaser.tails.length, 2);
});

test("the chaser ignores you in clear weather", () => {
  const { car, state } = makeCar({ weather: 0 });
  state.playerBody = makeBody(80, 1, 0);
  car.updateChase(0.016);
  assert.equal(car.chaser.group.visible, false);
});

test("the chaser stays away while you are inside the plaza", () => {
  const { car, state, calls } = makeCar({ weather: 2 });
  state.playerBody = makeBody(10, 1, 0); // r = 10, well inside
  car.updateChase(0.016);
  assert.equal(car.chaser.group.visible, false);
  assert.equal(calls.sentinel, 0);
});

test("in a storm the chaser comes for you once you are out on the hills", () => {
  const { car, state, calls } = makeCar({ weather: 2 });
  state.playerBody = makeBody(40, 1, 0); // r = 40, past the plaza
  car.updateChase(0.016);
  assert.equal(car.chaser.group.visible, true);
  assert.equal(calls.sentinel, 1);
  const p = car.chaser.group.position;
  assert.equal(p.y, terrainHeight(p.x, p.z));
});

test("the chaser runs you down and hurts you when it catches up", () => {
  const { car, state, calls } = makeCar({ weather: 2 });
  state.playerBody = makeBody(40, 1, 0);
  car.updateChase(0.016); // spawns it 42 m away
  // put it right on top of the player and let it close the gap
  car.chaser.group.position.set(41, 0, 0);
  car.updateChase(0.016);
  assert.deepEqual(calls.hurt, [16]);
});

test("the chaser gives up once you are back inside the plaza safe zone", () => {
  const { car, state } = makeCar({ weather: 2 });
  state.playerBody = makeBody(40, 1, 0);
  car.updateChase(0.016);
  assert.equal(car.chaser.group.visible, true);

  state.playerBody = makeBody(20, 1, 0); // r = 20
  car.updateChase(0.016);
  assert.equal(car.chaser.group.visible, false);
});

test("holding W accelerates the car along its heading", () => {
  const { state, car } = makeCar();
  state.keys = new Set(["KeyW"]);
  for (let i = 0; i < 30; i++) car.driveCar(1 / 60);
  assert.ok(state.carSpeed > 4, `expected speed, got ${state.carSpeed}`);
  // the mesh follows the body
  assert.equal(car.carMesh.group.position.x, state.carBody.translation().x);
});

test("the car coasts to a full stop when you let go of the throttle", () => {
  const { state, car } = makeCar();
  state.carSpeed = 0.04;
  state.keys = new Set();
  car.driveCar(1 / 60);
  assert.equal(state.carSpeed, 0);
});

test("the brake brings the car to a stop and lights the tail lights", () => {
  const { state, car } = makeCar();
  state.carSpeed = 10;
  state.keys = new Set(["Space"]);
  car.driveCar(1 / 60);
  assert.equal(state.carMesh.tails[0].material.emissiveIntensity, 8);

  for (let i = 0; i < 60; i++) car.driveCar(1 / 60);
  assert.equal(state.carSpeed, 0);
});

test("the car only steers while it is moving", () => {
  const { state, car } = makeCar();
  state.keys = new Set(["KeyA"]);
  state.carSpeed = 0;
  car.driveCar(1 / 60);
  assert.equal(state.carYaw, 0, "the car turned while standing still");

  state.carSpeed = 10;
  car.driveCar(1 / 60);
  assert.ok(state.carYaw > 0, "the car did not turn while moving");
});

test("boost needs five stones and raises the top speed", () => {
  const plain = makeCar({ stones: 0 });
  plain.state.keys = new Set(["KeyW"]);
  for (let i = 0; i < 400; i++) plain.car.driveCar(1 / 60);
  assert.ok(plain.state.carSpeed <= plain.car.CAR.maxSpeed + 1e-9);
  assert.ok(plain.state.carSpeed > 20, `plain top speed was ${plain.state.carSpeed}`);

  const boosted = makeCar({ stones: 5 });
  boosted.state.keys = new Set(["KeyW", "ShiftLeft"]);
  for (let i = 0; i < 400; i++) boosted.car.driveCar(1 / 60);
  assert.ok(
    boosted.state.carSpeed > boosted.car.CAR.maxSpeed,
    `boosted top speed was ${boosted.state.carSpeed}`
  );
  assert.ok(boosted.state.carSpeed <= boosted.car.CAR.maxSpeed * 1.5 + 1e-9);
});

test("the field of view widens as the car gets faster", () => {
  const { state, car } = makeCar();
  state.keys = new Set();
  state.carSpeed = 0;
  car.driveCar(1 / 60);
  assert.equal(state.fovTarget, 70);

  state.carSpeed = 24;
  car.driveCar(1 / 60);
  assert.ok(state.fovTarget > 73.5 && state.fovTarget <= 74, `fov ${state.fovTarget}`);
});

test("getting in clears the keys and prompts to get out again", () => {
  const { state, car, promptEl } = makeCar();
  state.keys.add("KeyW");
  car.enterCar();
  assert.equal(state.driving, true);
  assert.equal(state.keys.size, 0);
  assert.equal(promptEl.textContent, "Press E — exit car");
  assert.equal(promptEl.classList.contains("hidden"), false);
  assert.equal(state.controls.locked, 1);
});

test("getting out puts the hero beside the car and stops it", () => {
  const { state, car, promptEl } = makeCar();
  state.carBody = makeBody(10, 1, 0);
  state.carYaw = 0;
  state.carSpeed = 12;
  state.nearCar = true;
  car.enterCar();
  car.exitCar();

  assert.equal(state.driving, false);
  assert.equal(state.carSpeed, 0);
  assert.equal(state.nearCar, false);
  assert.equal(promptEl.classList.contains("hidden"), true);
  const p = state.playerBody.translation();
  assert.ok(Math.abs(p.x - 12.6) < 1e-6, `stepped out to x = ${p.x}`);
  assert.ok(Math.abs(p.z) < 1e-6);
  assert.equal(state.carBody.linvel().x, 0);
});
