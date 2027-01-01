import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createSecret } from "../src/world/secret.js";

// ---------------------------------------------------------------------------
// The relic that only shows itself in fog or snow. Fake deps: a fixed player,
// a weather getter the test sets, and counters for the burst, the sound and
// the objective line.
// ---------------------------------------------------------------------------

function build(weather = 0) {
  const scene = new THREE.Scene();
  const player = { x: 0, y: 1.1, z: 0 };
  const calls = { burst: [], pickup: 0, objective: [], weather };
  const mod = createSecret(scene, {
    worldSeed: 4242,
    terrainHeight: (x, z) => Math.hypot(x, z) * 0.01,
    getPlayer: () => ({ translation: () => player }),
    getWeather: () => calls.weather,
    burstAt: (...a) => calls.burst.push(a),
    sfx: { pickup: () => void calls.pickup++ },
    setObjective: (msg) => calls.objective.push(msg),
  });
  return { scene, mod, player, calls };
}

test("the relic starts hidden, out on the hills on the terrain", () => {
  const { scene, mod } = build();
  assert.equal(mod.group.visible, false);
  assert.equal(mod.secret.taken, false);
  const p = mod.group.position;
  assert.ok(Math.hypot(p.x, p.z) > 35, `relic at r = ${Math.hypot(p.x, p.z)}`);
  assert.ok(Math.abs(p.y - (Math.hypot(p.x, p.z) * 0.01 + 1.4)) < 1e-9);
  assert.equal(mod.group.children.length, 2, "core + ring");
  assert.ok(scene.children.includes(mod.group));
});

test("it only shows itself in fog or snow", () => {
  const { mod, calls } = build();
  mod.updateSecret(0.016, 0);
  assert.equal(mod.group.visible, false, "clear weather hides it");

  for (const w of [1, 2]) {
    calls.weather = w;
    mod.updateSecret(0.016, 0);
    assert.equal(mod.group.visible, false, `weather ${w} hides it`);
  }
  for (const w of [3, 4]) {
    calls.weather = w;
    mod.updateSecret(0.016, 0);
    assert.equal(mod.group.visible, true, `weather ${w} shows it`);
  }
});

test("while visible it turns and bobs around its resting height", () => {
  const { mod, calls } = build(3);
  const restY = mod.secret.pos.y;
  mod.updateSecret(0.5, 1.1);
  assert.ok(mod.group.rotation.y > 0);
  assert.notEqual(mod.group.position.y, restY);
  assert.ok(Math.abs(mod.group.position.y - restY) <= 0.2);
  assert.equal(calls.pickup, 0, "still out of reach");
});

test("walking up to it picks it up, with a burst, a sound and an objective", () => {
  const { mod, player, calls } = build(4);
  player.x = mod.secret.pos.x;
  player.z = mod.secret.pos.z;
  mod.updateSecret(0.016, 0);

  assert.equal(mod.secret.taken, true);
  assert.equal(mod.group.visible, false);
  assert.equal(calls.burst.length, 1);
  assert.deepEqual(calls.burst[0], [mod.secret.pos.x, 0.4, mod.secret.pos.z, 0x9fe8ff]);
  assert.equal(calls.pickup, 1);
  assert.equal(calls.objective.length, 1);
  assert.match(calls.objective[0], /fog and snow/);
});

test("a relic that is already taken stays gone", () => {
  const { mod, player, calls } = build(3);
  player.x = mod.secret.pos.x;
  player.z = mod.secret.pos.z;
  mod.updateSecret(0.016, 0);
  assert.equal(calls.pickup, 1);

  mod.updateSecret(0.016, 0);
  assert.equal(calls.pickup, 1, "no second pickup");
  assert.equal(mod.group.visible, false);
});
