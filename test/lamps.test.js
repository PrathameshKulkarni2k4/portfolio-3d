import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { terrainHeight } from "../src/world/terrain.js";

// ---------------------------------------------------------------------------
// The plantable lamps: three per run, placed where you stand, never two on the
// same spot, sitting on the terrain. Only the HUD counter needs a DOM stub.
// ---------------------------------------------------------------------------

const elements = new Map();
function element(id) {
  if (!elements.has(id)) {
    elements.set(id, {
      id,
      textContent: "",
      classList: { add: () => {}, remove: () => {}, contains: () => false },
    });
  }
  return elements.get(id);
}

const idsAsked = [];
globalThis.document = {
  getElementById: (id) => {
    idsAsked.push(id);
    return element(id);
  },
};

const { createLamps } = await import("../src/game/lamps.js");
const { createState } = await import("../src/game/state.js");

function makeLamps() {
  const scene = new THREE.Scene();
  const state = createState();
  const player = { x: 0, y: 1.1, z: 0 };
  const calls = { pickup: 0, pools: [] };

  const mod = createLamps(scene, {
    state,
    getPlayer: () => ({ translation: () => ({ x: player.x, y: player.y, z: player.z }) }),
    terrainHeight,
    addLightPool: (x, z, color, radius, strength) =>
      void calls.pools.push({ x, z, color, radius, strength }),
    sfx: { pickup: () => void calls.pickup++ },
  });

  return { mod, scene, state, player, calls };
}

test.beforeEach(() => {
  elements.clear();
  idsAsked.length = 0;
});

test("you carry three lamps and the HUD counter starts there", () => {
  const { mod } = makeLamps();
  assert.deepEqual(mod.placedLamps, []);
  assert.ok(idsAsked.includes("stat-lamps"), "lamps.js never asked for #stat-lamps");
  assert.equal(element("stat-lamps").textContent, "", "the counter is written on the first planting");
});

test("planting a lamp decrements the counter and adds the lamp to the scene", () => {
  const { mod, scene, player, calls } = makeLamps();

  player.x = 6;
  player.z = 8;
  mod.placeLamp();

  assert.equal(mod.placedLamps.length, 1);
  assert.equal(element("stat-lamps").textContent, "2", "two lamps should be left");
  assert.equal(calls.pickup, 1);
  assert.equal(calls.pools.length, 1, "no light pool was laid under the lamp");
  assert.deepEqual(calls.pools[0], {
    x: 6,
    z: 8,
    color: 0xffd9a0,
    radius: 7,
    strength: 0.3,
  });

  // the group (pole + bulb) and the point light both go into the scene
  const group = mod.placedLamps[0].g;
  assert.ok(scene.children.includes(group), "the lamp post never reached the scene");
  assert.ok(scene.children.includes(mod.placedLamps[0].light), "the lamp light never reached the scene");
  assert.equal(group.children.length, 2, "a lamp should be a pole and a bulb");
  assert.equal(mod.placedLamps[0].x, 6);
  assert.equal(mod.placedLamps[0].z, 8);
});

test("three lamps per run, then you are out", () => {
  const { mod, player, calls } = makeLamps();

  for (let i = 0; i < 3; i++) {
    player.x = 10 + i * 10;
    player.z = 0;
    mod.placeLamp();
  }
  assert.equal(mod.placedLamps.length, 3);
  assert.equal(element("stat-lamps").textContent, "0");
  assert.equal(calls.pickup, 3);

  // a fourth goes nowhere
  player.x = 100;
  player.z = 100;
  mod.placeLamp();
  assert.equal(mod.placedLamps.length, 3, "a fourth lamp was planted");
  assert.equal(element("stat-lamps").textContent, "0");
  assert.equal(calls.pickup, 3);
  assert.equal(calls.pools.length, 3);
});

test("two lamps will not stack on the same spot", () => {
  const { mod, player, calls } = makeLamps();

  player.x = 5;
  player.z = 5;
  mod.placeLamp();
  assert.equal(mod.placedLamps.length, 1);
  assert.equal(element("stat-lamps").textContent, "2");

  // the same spot again
  mod.placeLamp();
  assert.equal(mod.placedLamps.length, 1, "a second lamp went on top of the first");
  assert.equal(element("stat-lamps").textContent, "2", "the counter was spent on a refused lamp");
  assert.equal(calls.pickup, 1, "a refused lamp still clicked");
  assert.equal(calls.pools.length, 1);

  // and just inside the 3 m keep-out circle
  player.x = 5 + 2.9;
  mod.placeLamp();
  assert.equal(mod.placedLamps.length, 1, "a lamp went 2.9 m from another one");

  // just outside it
  player.x = 5 + 3.1;
  mod.placeLamp();
  assert.equal(mod.placedLamps.length, 2, "a lamp 3.1 m away should have been allowed");
  assert.equal(element("stat-lamps").textContent, "1");
});

test("the keep-out circle is per lamp, not just the last one", () => {
  const { mod, player } = makeLamps();

  player.x = 0;
  player.z = 0;
  mod.placeLamp();
  player.x = 10;
  mod.placeLamp();

  player.x = 0.5; // back next to the first lamp
  mod.placeLamp();
  assert.equal(mod.placedLamps.length, 2, "the first lamp's spot was free again");
});

test("a lamp sits on the terrain, not at the player's feet", () => {
  const { mod, player } = makeLamps();

  // out in the hills, well away from the flat plaza
  player.x = 60;
  player.z = 0;
  player.y = 1.1;
  const ground = terrainHeight(60, 0);
  assert.ok(ground > 0, "the test spot should be on a hill");

  mod.placeLamp();
  const lamp = mod.placedLamps[0];
  assert.equal(lamp.g.position.y, ground, "the lamp is not on the terrain");
  assert.equal(lamp.light.position.y, ground + 2, "the light is not above the lamp");

  // inside the plaza the ground is flat, so the lamp is at zero
  player.x = 0;
  player.z = 0;
  mod.placeLamp();
  assert.equal(mod.placedLamps[1].g.position.y, 0);
});

test("no planting while you are driving", () => {
  const { mod, state, calls } = makeLamps();
  state.driving = true;
  mod.placeLamp();
  assert.equal(mod.placedLamps.length, 0);
  assert.equal(calls.pickup, 0);
  assert.equal(element("stat-lamps").textContent, "");

  state.driving = false;
  mod.placeLamp();
  assert.equal(mod.placedLamps.length, 1);
});
