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
const { createSave } = await import("../src/game/save.js");

// Node has no localStorage — the save store is handed a plain map
function fakeStorage() {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
  };
}

function makeLamps(extraDeps = {}) {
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
    ...extraDeps,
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

/* ------------------------------------------------------------------ */
/* the lamps survive a reload                                          */
/* ------------------------------------------------------------------ */

test("lamps planted before a reload are still standing after it", () => {
  const storage = fakeStorage();

  const first = makeLamps({ save: createSave({ storage }) });
  first.player.x = 6;
  first.player.z = 8;
  first.mod.placeLamp();
  first.player.x = 20;
  first.player.z = 0;
  first.mod.placeLamp();
  assert.equal(first.mod.placedLamps.length, 2);

  // a reload: a fresh module over the same storage
  const second = makeLamps({ save: createSave({ storage }) });
  assert.equal(second.mod.placedLamps.length, 2, "the planted lamps did not come back");
  assert.deepEqual(
    second.mod.placedLamps.map((l) => [l.x, l.z]),
    [
      [6, 8],
      [20, 0],
    ]
  );

  // the meshes and the lights are rebuilt, not just the numbers
  for (const lamp of second.mod.placedLamps) {
    assert.ok(second.scene.children.includes(lamp.g), "a restored lamp has no post in the scene");
    assert.ok(second.scene.children.includes(lamp.light), "a restored lamp has no light");
    assert.equal(lamp.g.position.y, terrainHeight(lamp.x, lamp.z), "a restored lamp floats");
  }
  assert.equal(second.calls.pools.length, 2, "the restored lamps laid no light pool");
  assert.equal(second.calls.pickup, 0, "restoring a lamp clicked");

  // and the two you spent stay spent: one is left, not three
  assert.equal(element("stat-lamps").textContent, "1");
  second.player.x = 40;
  second.mod.placeLamp();
  assert.equal(second.mod.placedLamps.length, 3);
  second.player.x = 60;
  second.mod.placeLamp();
  assert.equal(second.mod.placedLamps.length, 3, "a fourth lamp was planted after a restore");
});

test("a fresh profile still starts with three lamps and an empty counter", () => {
  const storage = fakeStorage();
  const { mod } = makeLamps({ save: createSave({ storage }) });
  assert.deepEqual(mod.placedLamps, []);
  assert.equal(element("stat-lamps").textContent, "", "the counter was written with nothing planted");
  assert.equal(storage.map.size, 0, "merely booting wrote a save");
});

test("a corrupt lamp list is ignored, not trusted", () => {
  const storage = fakeStorage();
  storage.setItem(
    "p3d-save",
    JSON.stringify({ version: 2, stones: [], notes: [], lamps: [{ x: "a", z: 1 }, null], best: 0 })
  );
  const { mod } = makeLamps({ save: createSave({ storage }) });
  assert.deepEqual(mod.placedLamps, []);
  assert.equal(element("stat-lamps").textContent, "");
});

/* ------------------------------------------------------------------ */
/* a lamp has to be planted somewhere you can stand                    */
/* ------------------------------------------------------------------ */

// The ground slab in src/core/physics.js is a 120 × 120 half-extent cuboid, so
// past r = 120 there is no floor: a lamp planted there hangs over the void, and
// one restored from an old save at a wild coordinate is built kilometres away.

test("regression: a lamp cannot be planted out in the void", () => {
  const { mod, player, calls } = makeLamps();

  player.x = 200;
  player.z = 0;
  mod.placeLamp();
  assert.equal(mod.placedLamps.length, 0, "a lamp was planted off the ground slab");
  assert.equal(calls.pickup, 0, "a refused lamp still clicked");
  assert.equal(calls.pools.length, 0);
  assert.equal(element("stat-lamps").textContent, "", "the counter was spent on a refused lamp");

  // and the same spot pulled back onto the slab is allowed again
  player.x = 119;
  player.z = 0;
  mod.placeLamp();
  assert.equal(mod.placedLamps.length, 1, "a lamp just inside the slab was refused");
  assert.equal(element("stat-lamps").textContent, "2");
});

test("regression: a restored lamp off the slab is skipped, not rebuilt", () => {
  const storage = fakeStorage();
  storage.setItem(
    "p3d-save",
    JSON.stringify({
      version: 2,
      stones: [],
      notes: [],
      lamps: [{ x: 1e6, z: 0 }, { x: 6, z: 8 }],
      best: 0,
    })
  );
  const { mod, calls } = makeLamps({ save: createSave({ storage }) });

  assert.equal(mod.placedLamps.length, 1, "an out-of-bounds lamp was rebuilt");
  assert.deepEqual([mod.placedLamps[0].x, mod.placedLamps[0].z], [6, 8]);
  assert.equal(calls.pools.length, 1, "a skipped lamp still laid a light pool");
  assert.equal(element("stat-lamps").textContent, "2", "the skipped lamp was still counted as spent");
});

/* ------------------------------------------------------------------ */
/* the lamps the Wick Rule plants: they burn out on their own           */
/* ------------------------------------------------------------------ */

test("a timed lamp burns 45 s and then goes dark", () => {
  const { mod, scene } = makeLamps();
  const lamp = mod.buildLamp(4, 4, { y: 2, burn: 45, track: false });

  // it is a timed lamp: not one of the three you carry
  assert.equal(mod.placedLamps.length, 0, "a timed lamp spent one of the carried three");
  assert.ok(scene.children.includes(lamp.g));
  assert.equal(lamp.lit, true);
  assert.equal(lamp.g.position.y, 2, "the lamp was not stood on the height it was given");

  // 44.9 s in: still lit, and dimming over its last 8 s
  for (let t = 0; t < 44.9; t += 0.1) mod.updateLamps(0.1);
  assert.equal(lamp.lit, true, "the lamp went out early");
  assert.ok(
    lamp.bulb.material.emissiveIntensity > 0.3 && lamp.bulb.material.emissiveIntensity < 2.4,
    `the glass is at ${lamp.bulb.material.emissiveIntensity}, not dimming`
  );
  assert.ok(lamp.light.intensity > 0, "the light went out before the glass did");

  // and at 45.0 s it is dark
  mod.updateLamps(0.2);
  assert.equal(lamp.lit, false, "the lamp is still lit at 45 s");
  assert.equal(lamp.light.intensity, 0, "a dark lamp still casts light");
  assert.equal(lamp.bulb.material.emissiveIntensity, 0, "a dark lamp still glows");
  assert.equal(lamp.burnLeft, 0);
});

test("a timed lamp starts at the full burn and dims only over the last 8 s", () => {
  const { mod } = makeLamps();
  const lamp = mod.buildLamp(6, 6, { y: 2, burn: 45, track: false });
  assert.equal(lamp.bulb.material.emissiveIntensity, 2.4);

  mod.updateLamps(36.5); // 8.5 s left
  assert.equal(lamp.bulb.material.emissiveIntensity, 2.4, "the glass dimmed before the last 8 s");
  assert.equal(lamp.light.intensity, lamp.baseIntensity);

  mod.updateLamps(4); // 4.5 s left
  assert.ok(lamp.bulb.material.emissiveIntensity < 2.4);
  assert.ok(lamp.light.intensity < lamp.baseIntensity);
});

test("extinguishAll puts every timed lamp out at once", () => {
  const { mod } = makeLamps();
  const a = mod.buildLamp(2, 2, { y: 2, burn: 45, track: false });
  const b = mod.buildLamp(8, 8, { y: 2, burn: 45, track: false });
  mod.updateLamps(10);
  mod.extinguishAll();
  for (const l of [a, b]) {
    assert.equal(l.lit, false);
    assert.equal(l.light.intensity, 0);
    assert.equal(l.bulb.material.emissiveIntensity, 0);
  }
  // and a lamp you carry is untouched by the district's snuff
  const carried = mod.placedLamps;
  assert.equal(carried.length, 0);
});
