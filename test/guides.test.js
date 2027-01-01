import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createGuides } from "../src/world/guides.js";

// ---------------------------------------------------------------------------
// The station guardians. createGuardians is a dep, so the test hands in a
// couple of fake guides with fake clips and counts what the module does to
// them. No loader, no model files, no DOM.
// ---------------------------------------------------------------------------

function makeClip(name, calls) {
  return {
    resets: 0,
    plays: 0,
    reset() {
      this.resets += 1;
      return this;
    },
    play() {
      this.plays += 1;
      calls.played.push(name);
      return this;
    },
    crossFadeFrom(from, dur, warp) {
      calls.fades.push([from, dur, warp]);
      return this;
    },
  };
}

function makeGuide(calls, { x = 0, z = 0, awake = false } = {}) {
  return {
    mesh: { position: new THREE.Vector3(x, 0, z), rotation: { y: 0 } },
    clips: { idle: makeClip("idle", calls), run: makeClip("run", calls) },
    state: "idle",
    awake,
    rune: { rotation: { z: 0 } },
    aura: { material: { opacity: 0 } },
    mixer: { ticks: 0, update(dt) { this.ticks += 1; calls.mixed.push(dt); } },
  };
}

function build(guides) {
  const calls = { played: [], fades: [], mixed: [], args: [] };
  const player = { x: 0, y: 1.1, z: 10 };
  const mod = createGuides(new THREE.Scene(), {
    createGuardians: (args) => {
      calls.args.push(args);
      return guides;
    },
    loader: { name: "fakeLoader" },
    assetBase: "/base/",
    glowTexture: { name: "glow" },
    getPlayer: () => ({ translation: () => player }),
  });
  return { mod, calls, player };
}

test("createGuides hands the scene, loader and glow texture to createGuardians", () => {
  const { calls } = build([makeGuide({ played: [], fades: [], mixed: [] })]);
  assert.equal(calls.args.length, 1);
  assert.equal(calls.args[0].loader.name, "fakeLoader");
  assert.equal(calls.args[0].assetBase, "/base/");
  assert.equal(calls.args[0].glowTexture.name, "glow");
  assert.ok(calls.args[0].scene.isScene);
});

test("setGuideClip plays the new clip and cross-fades from the old one", () => {
  const calls = { played: [], fades: [], mixed: [] };
  const g = makeGuide(calls);
  const { mod } = build([g]);

  mod.setGuideClip(g, "run");
  assert.equal(g.state, "run");
  assert.equal(g.clips.run.plays, 1);
  assert.deepEqual(calls.fades[0], [g.clips.idle, 0.25, false]);
});

test("setGuideClip ignores a clip the guide does not have, or one already playing", () => {
  const calls = { played: [], fades: [], mixed: [] };
  const g = makeGuide(calls);
  const { mod } = build([g]);

  mod.setGuideClip(g, "dance");
  assert.equal(g.state, "idle");
  assert.equal(g.clips.idle.plays, 0);

  mod.setGuideClip(g, "idle");
  assert.equal(g.clips.idle.plays, 0);
  assert.equal(calls.fades.length, 0);
});

test("an awake guide turns to face the player", () => {
  const calls = { played: [], fades: [], mixed: [] };
  const g = makeGuide(calls, { x: 4, z: 0, awake: true });
  const { mod, player } = build([g]);

  mod.updateGuides(0.5, 0);
  const expected = Math.atan2(player.x - 4, player.z - 0);
  assert.ok(Math.abs(g.mesh.rotation.y - expected) < 1e-9);
  assert.ok(g.rune.rotation.z > 0, "the rune turns faster when awake");
  assert.equal(g.mixer.ticks, 1);
});

test("a sleeping guide just spins slowly", () => {
  const calls = { played: [], fades: [], mixed: [] };
  const g = makeGuide(calls, { x: 0, z: 0, awake: false });
  const { mod } = build([g]);

  mod.updateGuides(0.5, 0);
  assert.ok(Math.abs(g.mesh.rotation.y - 0.125) < 1e-9);
  assert.ok(Math.abs(g.rune.rotation.z - 0.25) < 1e-9);
});

test("a guide more than 70 units away is skipped entirely", () => {
  const calls = { played: [], fades: [], mixed: [] };
  const near = makeGuide(calls, { x: 0, z: 5, awake: true });
  const far = makeGuide(calls, { x: 200, z: 0, awake: true });
  const { mod } = build([near, far]);

  mod.updateGuides(0.016, 0);
  assert.equal(near.mixer.ticks, 1);
  assert.equal(far.mixer.ticks, 0);
  assert.equal(far.mesh.rotation.y, 0, "the far guide was not touched");
});

test("the aura breathes, brighter when the guide is awake", () => {
  const calls = { played: [], fades: [], mixed: [] };
  const awake = makeGuide(calls, { x: 0, z: 5, awake: true });
  const asleep = makeGuide(calls, { x: 0, z: 5, awake: false });
  const { mod } = build([awake, asleep]);

  mod.updateGuides(0.016, 0);
  assert.ok(Math.abs(awake.aura.material.opacity - 0.16) < 1e-9);
  assert.ok(Math.abs(asleep.aura.material.opacity - 0.07) < 1e-9);
});
