import test from "node:test";
import assert from "node:assert/strict";
import {
  mulberry32,
  STATIONS,
  POWERS,
  WEATHERS,
  EMAIL,
  worldSeed,
  worldRng,
  setWorldSeed,
} from "../src/config.js";

test("mulberry32 gives the same sequence for the same seed", () => {
  const a = mulberry32(12345);
  const b = mulberry32(12345);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
});

test("mulberry32 gives different sequences for different seeds", () => {
  assert.notEqual(mulberry32(1)(), mulberry32(2)());
});

test("mulberry32 always lands in [0, 1)", () => {
  const rng = mulberry32(999);
  for (let i = 0; i < 1000; i++) {
    const v = rng();
    assert.ok(v >= 0 && v < 1, `out of range: ${v}`);
  }
});

test("the station panels have unique ids and stand inside the plaza", () => {
  assert.ok(STATIONS.length >= 4);
  const ids = STATIONS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const s of STATIONS) {
    assert.equal(typeof s.label, "string");
    assert.equal(typeof s.color, "number");
    assert.equal(s.pos.length, 3);
    assert.ok(Math.hypot(s.pos[0], s.pos[2]) < 30, `${s.id} is outside the plaza`);
  }
});

test("the power list and the weather list are intact", () => {
  assert.equal(POWERS.length, 6);
  assert.deepEqual(WEATHERS, ["Clear", "Rain", "Storm", "Fog", "Snow"]);
});

test("the contact email is kept", () => {
  assert.equal(EMAIL, "prathameshkulkarni22092004@gmail.com");
});

// the world seed is a live binding now: a replay link re-seeds it before the
// world is built, so the layout matches the run that was recorded
test("setWorldSeed re-seeds the world deterministically", () => {
  const original = worldSeed;
  try {
    setWorldSeed(4242);
    assert.equal(worldSeed, 4242, "the seed should be readable from the live binding");
    // the RNG is a fresh mulberry32 over the new seed, so two runs agree
    const first = [worldRng(), worldRng(), worldRng()];
    const expected = mulberry32(4242);
    assert.deepEqual(first, [expected(), expected(), expected()]);

    setWorldSeed(4242);
    assert.deepEqual([worldRng(), worldRng(), worldRng()], first, "the same seed must draw the same numbers");

    setWorldSeed(7);
    assert.notEqual(worldRng(), first[0], "a new seed should change the draw");
  } finally {
    setWorldSeed(original);
  }
});

test("a bad world seed falls back to 0", () => {
  const original = worldSeed;
  try {
    for (const bad of [-1, 1.5, NaN, "123", null, undefined, Infinity]) {
      setWorldSeed(12345);
      setWorldSeed(bad);
      assert.equal(worldSeed, 0, `${String(bad)} should have become 0`);
      const expected = mulberry32(0);
      assert.equal(worldRng(), expected(), "the RNG should be seeded with 0");
    }
  } finally {
    setWorldSeed(original);
  }
});

test("the default world seed is still the date-and-hour one", () => {
  // setWorldSeed leaves the default alone: this is only about the untouched value
  const derived =
    Number(new Date().toISOString().slice(0, 13).replace(/\D/g, "")) % 100000;
  assert.equal(typeof worldSeed, "number");
  assert.ok(Number.isInteger(worldSeed) && worldSeed >= 0 && worldSeed < 100000);
  assert.ok(Math.abs(worldSeed - derived) < 100, `the default seed drifted: ${worldSeed}`);
});
