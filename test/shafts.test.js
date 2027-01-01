import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createShafts } from "../src/world/shafts.js";

// ---------------------------------------------------------------------------
// The light shafts and the beam over the monument. No DOM: the glow and the
// light pool are counted through the fake deps.
// ---------------------------------------------------------------------------

function build() {
  const scene = new THREE.Scene();
  const calls = { glows: [], pools: [] };
  const mod = createShafts(scene, {
    addGlow: (...a) => calls.glows.push(a),
    addLightPool: (...a) => calls.pools.push(a),
  });
  return { scene, calls, mod };
}

test("three shafts of light hang from the rift", () => {
  const { mod } = build();
  assert.equal(mod.shafts.length, 3);
  assert.deepEqual(
    mod.shafts.map((s) => [s.position.x, s.position.y, s.position.z]),
    [
      [-14, 24, -6],
      [12, 24, 4],
      [0, 24, 16],
    ]
  );
  for (const s of mod.shafts) {
    assert.equal(s.geometry.type, "ConeGeometry");
    assert.equal(s.material.transparent, true);
    assert.equal(s.material.depthWrite, false);
    assert.equal(s.material.blending, THREE.AdditiveBlending);
  }
});

test("a column of light lands on the monument", () => {
  const { scene, mod } = build();
  assert.equal(mod.beam.geometry.type, "CylinderGeometry");
  assert.deepEqual([mod.beam.position.x, mod.beam.position.y, mod.beam.position.z], [0, 32, -2]);
  assert.equal(mod.beam.material.opacity, 0.04);
  assert.ok(scene.children.includes(mod.beam));
});

test("the shafts add a glow and a light pool where the beam lands", () => {
  const { calls, mod } = build();
  assert.equal(calls.glows.length, 1);
  assert.equal(calls.pools.length, 1);
  assert.deepEqual(calls.glows[0], [0, 9.5, -2, 0xffd9a0, 12, 0.25]);
  assert.deepEqual(calls.pools[0], [0, -2, 0xffd9a0, 15, 0.16]);
  assert.equal(mod.shafts.length + 1, 4);
});
