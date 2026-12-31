import test from "node:test";
import assert from "node:assert/strict";
import { mulberry32, STATIONS, POWERS, WEATHERS, EMAIL } from "../src/config.js";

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
