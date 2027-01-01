import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createEffects } from "../src/world/effects.js";
import { DOOM_GOLD } from "../src/world/props.js";

// ---------------------------------------------------------------------------
// The rift, the embers and the birds. Real three.js objects, no DOM: the
// animation ticks are driven by hand so the assertions can read the meshes.
// ---------------------------------------------------------------------------

function build() {
  const scene = new THREE.Scene();
  const mod = createEffects(scene, { doomGold: DOOM_GOLD });
  return { scene, mod };
}

test("the rift is a glowing ring hanging over the plaza", () => {
  const { scene, mod } = build();
  assert.equal(mod.rift.geometry.type, "TorusGeometry");
  assert.deepEqual([mod.rift.position.x, mod.rift.position.y, mod.rift.position.z], [0, 44, -30]);
  assert.ok(Math.abs(mod.rift.rotation.x - Math.PI * 0.12) < 1e-9);
  assert.equal(mod.rift.material.emissiveIntensity, 2.4);
  assert.equal(mod.rift.material.emissive.getHex(), DOOM_GOLD);
  assert.ok(scene.children.includes(mod.rift));
});

test("320 embers drift up through the ruins", () => {
  const { scene, mod } = build();
  assert.equal(mod.EMBER_COUNT, 320);
  assert.equal(mod.embers.isPoints, true);
  const pos = mod.embers.geometry.attributes.position;
  assert.equal(pos.count, 320);
  for (let i = 0; i < pos.count; i++) {
    assert.ok(Math.abs(pos.getX(i)) <= 65);
    assert.ok(pos.getY(i) >= 0 && pos.getY(i) <= 42);
  }
  assert.equal(mod.embers.material.blending, THREE.AdditiveBlending);
  assert.equal(mod.embers.material.depthWrite, false);
  assert.ok(scene.children.includes(mod.embers));
});

test("driftEmbers lifts the embers and wraps the ones that reach the top", () => {
  const { mod } = build();
  const attr = mod.embers.geometry.attributes.position;
  const before = attr.array[1];
  const version = attr.version;
  mod.driftEmbers(0.5);
  assert.ok(attr.array[1] > before, "the first ember rose");
  assert.equal(attr.version, version + 1, "the position attribute is flagged for upload");

  attr.array[1] = 44.5;
  mod.driftEmbers(0.01);
  assert.equal(attr.array[1], -1, "an ember above 44 drops back to the floor");
});

test("fourteen birds circle the plaza, two wings each", () => {
  const { scene, mod } = build();
  assert.equal(mod.birds.length, 14);
  for (const b of mod.birds) {
    assert.equal(b.g.isGroup, true);
    assert.equal(b.g.children.length, 2);
    assert.ok(b.radius >= 26 && b.radius <= 60);
    assert.ok(b.height >= 22 && b.height <= 38);
    assert.ok(scene.children.includes(b.g));
  }
});

test("updateBirds keeps each bird on its circle and flaps its wings", () => {
  const { mod } = build();
  const b = mod.birds[0];
  const angle0 = b.angle;
  mod.updateBirds(1, 0);
  assert.ok(b.angle > angle0);
  assert.ok(Math.abs(Math.hypot(b.g.position.x, b.g.position.z) - b.radius) < 1e-6);
  assert.equal(b.g.rotation.y, -b.angle);
  assert.equal(b.left.rotation.z, -b.right.rotation.z);
});
