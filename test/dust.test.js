import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

// ---------------------------------------------------------------------------
// The contact shadow and the dust motes. The blob texture paints a radial
// gradient on a canvas, so the 2d context stub has to offer one.
// ---------------------------------------------------------------------------

const ctx = {
  fillStyle: null,
  createRadialGradient: () => ({ addColorStop: () => {} }),
  fillRect: () => {},
};
globalThis.document = {
  createElement: (tag) => ({ tag, width: 0, height: 0, getContext: () => ctx }),
};

const { createDust } = await import("../src/world/dust.js");

function build() {
  const scene = new THREE.Scene();
  const player = { x: 0, y: 1.1, z: 0 };
  const calls = { pools: [] };
  const mod = createDust(scene, {
    getPlayer: () => ({ translation: () => player }),
    addLightPool: (...a) => {
      const pool = { args: a, visible: true };
      calls.pools.push(pool);
      return pool;
    },
  });
  return { scene, mod, player, calls };
}

test("the contact shadow is a flat transparent blob just above the ground", () => {
  const { scene, mod } = build();
  const cs = mod.contactShadow;
  assert.equal(cs.geometry.type, "PlaneGeometry");
  assert.equal(cs.geometry.parameters.width, 1.7);
  assert.ok(Math.abs(cs.rotation.x + Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(cs.position.y - 0.06) < 1e-9);
  assert.equal(cs.renderOrder, 1);
  assert.equal(cs.material.transparent, true);
  assert.equal(cs.material.opacity, 0.75);
  assert.ok(scene.children.includes(cs));
});

test("the torch light pool starts switched off", () => {
  const { mod, calls } = build();
  assert.equal(calls.pools.length, 1);
  assert.deepEqual(calls.pools[0].args, [0, 0, 0xffd9a0, 8, 0]);
  assert.equal(mod.torchPool, calls.pools[0]);
  assert.equal(mod.torchPool.visible, false);
});

test("320 dust motes float in a 60-unit box round the player", () => {
  const { scene, mod } = build();
  assert.equal(mod.DUST_COUNT, 320);
  assert.equal(mod.dust.isPoints, true);
  const pos = mod.dust.geometry.attributes.position;
  assert.equal(pos.count, 320);
  for (let i = 0; i < pos.count; i++) {
    assert.ok(Math.abs(pos.getX(i)) <= 30);
    assert.ok(pos.getY(i) >= 0 && pos.getY(i) <= 14);
    assert.ok(Math.abs(pos.getZ(i)) <= 30);
  }
  assert.equal(mod.dust.material.blending, THREE.AdditiveBlending);
  assert.ok(scene.children.includes(mod.dust));
});

test("driftDust lifts the motes and drops the ones that reach the ceiling", () => {
  const { mod } = build();
  const arr = mod.dust.geometry.attributes.position.array;
  // put the first mote at a known height: one that happens to start near the
  // 14-unit ceiling wraps to the floor instead of rising, which made this test
  // flaky in CI (it failed once on a random start)
  arr[1] = 5;
  const y0 = arr[1];
  const version = mod.dust.geometry.attributes.position.version;
  mod.driftDust(1, 0);
  assert.ok(Math.abs(arr[1] - (y0 + 0.12)) < 1e-6);
  assert.equal(
    mod.dust.geometry.attributes.position.version,
    version + 1,
    "the position attribute is flagged for upload"
  );

  arr[1] = 13.99;
  mod.driftDust(1, 0);
  assert.equal(arr[1], 0, "a mote above 14 falls back to the floor");
});

test("the dust cloud follows the player, wrapping 60 units at a time", () => {
  const { mod, player } = build();
  const arr = mod.dust.geometry.attributes.position.array;
  arr[0] = 0;
  arr[2] = 0;
  player.x = 100;
  mod.driftDust(0, 0);
  assert.equal(arr[0], 60, "a mote 100 behind wraps forward");

  player.x = -100;
  arr[0] = 0;
  mod.driftDust(0, 0);
  assert.equal(arr[0], -60, "and wraps back the other way");
});
