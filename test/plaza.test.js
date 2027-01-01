import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

// ---------------------------------------------------------------------------
// The plaza floor. makeDirtTexture paints a canvas, so a 2d context stub is
// the only browser thing needed; the cobble textures are a dep, so the fake
// hands back three plain objects instead of generating a 1024px canvas.
// ---------------------------------------------------------------------------

const ctx = { fillStyle: null, fillRect: () => {} };
globalThis.document = {
  createElement: (tag) => ({ tag, width: 0, height: 0, getContext: () => ctx }),
};

const { createPlaza } = await import("../src/world/plaza.js");
const { mulberry32 } = await import("../src/config.js");

function build(seed = 1234) {
  const scene = new THREE.Scene();
  const calls = { terrain: [] };
  const cobble = { map: { id: "map" }, normalMap: { id: "normal" }, bumpMap: { id: "bump" } };
  const mod = createPlaza(scene, {
    worldRng: mulberry32(seed),
    terrainHeight: (x, z) => Math.hypot(x, z) * 0.01,
    addTerrain: (dirt) => calls.terrain.push(dirt),
    makeCobbleTextures: () => cobble,
  });
  return { scene, calls, mod, cobble };
}

test("the dirt texture is tiled 48 times and handed to the terrain hook", () => {
  const { calls, mod } = build();
  assert.equal(mod.dirtTexture.repeat.x, 48);
  assert.equal(mod.dirtTexture.repeat.y, 48);
  assert.equal(calls.terrain.length, 1);
  assert.equal(calls.terrain[0], mod.dirtTexture);
});

test("the ground is a 240 x 240 plane lying flat under the world", () => {
  const { mod } = build();
  assert.equal(mod.ground.geometry.type, "PlaneGeometry");
  assert.equal(mod.ground.geometry.parameters.width, 240);
  assert.ok(Math.abs(mod.ground.rotation.x + Math.PI / 2) < 1e-9);
  assert.equal(mod.ground.receiveShadow, true);
  assert.equal(mod.ground.material.map, mod.dirtTexture);
});

test("46 instanced rocks are scattered outside the plaza on the terrain", () => {
  const { mod } = build();
  assert.equal(mod.rocks.isInstancedMesh, true);
  assert.equal(mod.rocks.count, 46);
  assert.equal(mod.rocks.castShadow, true);
  assert.equal(mod.rocks.receiveShadow, true);

  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  for (let i = 0; i < 46; i++) {
    mod.rocks.getMatrixAt(i, m);
    p.setFromMatrixPosition(m);
    assert.ok(Math.hypot(p.x, p.z) >= 30, `rock ${i} at r = ${Math.hypot(p.x, p.z)}`);
  }
});

test("the rock scatter is seeded, so the same rng gives the same rocks", () => {
  const a = build(99).mod.rocks;
  const b = build(99).mod.rocks;
  const ma = new THREE.Matrix4();
  const mb = new THREE.Matrix4();
  for (let i = 0; i < 46; i++) {
    a.getMatrixAt(i, ma);
    b.getMatrixAt(i, mb);
    assert.deepEqual(ma.elements, mb.elements);
  }
});

test("the grid and the cobbled disc sit just above the ground", () => {
  const { mod, cobble } = build();
  assert.equal(mod.grid.position.y, 0.01);
  assert.ok(Math.abs(mod.plaza.position.y - 0.02) < 1e-9);
  assert.ok(Math.abs(mod.plazaRim.position.y - 0.03) < 1e-9);
  assert.ok(Math.abs(mod.plaza.rotation.x + Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(mod.plazaRim.rotation.x + Math.PI / 2) < 1e-9);
  assert.equal(mod.plaza.material.map, cobble.map);
  assert.equal(mod.plaza.material.normalMap, cobble.normalMap);
  assert.equal(mod.plaza.material.bumpMap, cobble.bumpMap);
  assert.equal(mod.cobble, cobble);
});

test("everything the plaza builds is added to the scene", () => {
  const { scene, mod } = build();
  for (const part of [mod.ground, mod.rocks, mod.grid, mod.plaza, mod.plazaRim]) {
    assert.ok(scene.children.includes(part));
  }
});
