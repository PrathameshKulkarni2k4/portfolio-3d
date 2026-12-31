import test from "node:test";
import assert from "node:assert/strict";
import { terrainHeight } from "../src/world/terrain.js";

test("terrainHeight is flat inside the plaza", () => {
  assert.equal(terrainHeight(0, 0), 0);
  assert.equal(terrainHeight(20, 0), 0);
  assert.equal(terrainHeight(0, -30), 0);
  assert.equal(terrainHeight(21.2, 21.2), 0); // r = 30
});

test("regression: the plaza edge has no step at r = 30", () => {
  assert.equal(terrainHeight(30, 0), 0);
  assert.ok(Math.abs(terrainHeight(30.0001, 0)) < 0.01);
});

test("the ground rises into hills outside the plaza", () => {
  const samples = [];
  for (let r = 35; r <= 100; r += 5) samples.push(terrainHeight(r, 0));
  assert.ok(Math.max(...samples) > 1);
});

test("terrainHeight is deterministic and finite over the whole map", () => {
  for (let x = -120; x <= 120; x += 17) {
    for (let z = -120; z <= 120; z += 19) {
      const h = terrainHeight(x, z);
      assert.ok(Number.isFinite(h));
      assert.equal(h, terrainHeight(x, z));
    }
  }
});
