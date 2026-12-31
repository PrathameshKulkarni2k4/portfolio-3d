import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createCamp } from "../src/world/camp.js";
import { terrainHeight } from "../src/world/terrain.js";

function build() {
  const scene = new THREE.Scene();
  const calls = { pools: [], glows: [] };
  const result = createCamp(
    scene,
    terrainHeight,
    (...a) => calls.pools.push(a),
    (...a) => calls.glows.push(a)
  );
  return { scene, calls, result };
}

test("the ring road is laid as 72 segments around the plaza", () => {
  const { scene, result } = build();
  const road = scene.children.filter(
    (c) => c.isMesh && c.geometry?.type === "BoxGeometry"
  );
  assert.equal(road.length, 72);
  assert.equal(result.roadRadius, 46);
});

test("every road segment sits on the terrain height", () => {
  const { scene } = build();
  const road = scene.children.filter(
    (c) => c.isMesh && c.geometry?.type === "BoxGeometry"
  );
  for (const seg of road) {
    const expected = terrainHeight(seg.position.x, seg.position.z) + 0.06;
    assert.ok(Math.abs(seg.position.y - expected) < 1e-6);
  }
});

test("the camp has three tents, five logs, a fire and a signpost", () => {
  const { result } = build();
  const camp = result.camp;
  const cones = camp.children.filter((c) => c.geometry?.type === "ConeGeometry");
  const cylinders = camp.children.filter((c) => c.geometry?.type === "CylinderGeometry");
  const spheres = camp.children.filter((c) => c.geometry?.type === "SphereGeometry");
  assert.equal(cones.length, 3, "tents");
  assert.equal(cylinders.length, 6, "five logs + the signpost");
  assert.equal(spheres.length, 1, "the fire");
});

test("the camp stands outside the plaza on the terrain, with a light pool and a glow", () => {
  const { calls, result } = build();
  const r = Math.hypot(result.cx, result.cz);
  assert.ok(r > 50 && r < 60, `camp at r = ${r}`);
  assert.equal(calls.pools.length, 1);
  assert.equal(calls.glows.length, 1);
  assert.equal(calls.pools[0][0], result.cx);
});
