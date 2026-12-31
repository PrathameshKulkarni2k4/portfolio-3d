import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createState } from "../src/game/state.js";
import { createHero, pickClip, CLIP_ALIAS } from "../src/game/hero.js";

/* ------------------------------------------------------------------ */
/* pickClip — the clip alias table                                     */
/* ------------------------------------------------------------------ */

const clip = (name) => new THREE.AnimationClip(name, 1, []);

test("regression: a KayKit-named clip set binds Idle, Walk and Run", () => {
  const animations = [
    clip("Idle"),
    clip("Walking_A"),
    clip("Running_A"),
    clip("Jump_Idle"),
    clip("Death_A"),
  ];
  const picked = pickClip(animations);
  assert.equal(picked.Idle.name, "Idle");
  assert.equal(picked.Walk.name, "Walking_A");
  assert.equal(picked.Run.name, "Running_A");
  assert.equal(picked.Jump.name, "Jump_Idle");
  assert.equal(picked.Death, undefined, "unknown clips should be ignored");
});

test("regression: a soldier-named clip set binds Idle, Walk and Run too", () => {
  const animations = [clip("Idle"), clip("Walk"), clip("Run"), clip("Jump")];
  const picked = pickClip(animations);
  assert.equal(picked.Idle.name, "Idle");
  assert.equal(picked.Walk.name, "Walk");
  assert.equal(picked.Run.name, "Run");
  assert.equal(picked.Jump.name, "Jump");
});

test("the alias table accepts both naming schemes for every state it maps", () => {
  assert.ok(CLIP_ALIAS.Walk.includes("Walk"));
  assert.ok(CLIP_ALIAS.Walk.includes("Walking_A"));
  assert.ok(CLIP_ALIAS.Run.includes("Run"));
  assert.ok(CLIP_ALIAS.Run.includes("Running_A"));
  assert.ok(CLIP_ALIAS.Idle.includes("Idle"));
});

test("pickClip ignores a model with no known clips at all", () => {
  assert.deepEqual(pickClip([clip("Mystery_1"), clip("Mystery_2")]), {});
  assert.deepEqual(pickClip([]), {});
});

test("pickClip takes the caller's own alias table", () => {
  const picked = pickClip([clip("Standing"), clip("Jogging")], {
    Idle: ["Standing"],
    Walk: ["Jogging"],
  });
  assert.equal(picked.Idle.name, "Standing");
  assert.equal(picked.Walk.name, "Jogging");
  assert.equal(picked.Run, undefined);
});

/* ------------------------------------------------------------------ */
/* createHero — everything that does not need WebGL                    */
/* ------------------------------------------------------------------ */

// a fake gltf: one mesh so the model has a real height, and the clips the
// game binds
function fakeGltf(clipNames) {
  const model = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 2, 0.5),
    new THREE.MeshStandardMaterial()
  );
  body.position.y = 1;
  model.add(body);
  return {
    scene: model,
    animations: clipNames.map((n) => clip(n)),
  };
}

function makeHero({ clipNames = ["Idle", "Walk", "Run", "Jump", "Talk", "LookFar"] } = {}) {
  const state = createState();
  state.scene = new THREE.Scene();
  state.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 100);
  state.playerBody = {
    // y = 0.95 is the hero standing on the ground: the feet are at y - 0.95
    translation: () => ({ x: 3, y: 0.95, z: -4 }),
  };
  state.charCtrl = { grounded: true, computedGrounded() { return this.grounded; } };

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 1.7),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75 })
  );
  const torchPool = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })
  );
  const skyState = { nightFactor: 0 };
  const flags = { panelOpen: false, nearStation: false, bursts: [] };

  const hero = createHero(state, {
    loader: { load: (_url, onLoad) => onLoad(fakeGltf(clipNames)) },
    assetBase: "/",
    contactShadow,
    torchPool,
    burstAt: (x, y, z) => flags.bursts.push([x, y, z]),
    skyState,
    getPanelOpen: () => flags.panelOpen,
    getNearStation: () => flags.nearStation,
  });

  return { state, hero, contactShadow, torchPool, skyState, flags };
}

test("the hero model is loaded into the scene and its clips are bound", () => {
  const { state, hero } = makeHero();
  assert.ok(hero.getHero(), "the hero was not created from the gltf");
  assert.equal(hero.getHero().parent, state.scene);
  for (const key of ["Idle", "Walk", "Run", "Jump", "Talk", "LookFar"]) {
    assert.ok(hero.actions[key], `no action bound for ${key}`);
  }
  assert.equal(hero.getState(), "Idle", "the hero should start idling");
});

test("the cape shader uniforms are shared with the loop", () => {
  const { hero } = makeHero();
  assert.equal(hero.capeUniforms.uTime.value, 0);
  assert.equal(hero.capeUniforms.uSpeed.value, 0);
});

test("the contact shadow follows the feet and fades as the hero leaves the ground", () => {
  const { state, hero, contactShadow } = makeHero();
  hero.update(1 / 60);
  assert.equal(contactShadow.position.x, 3);
  assert.equal(contactShadow.position.z, -4);
  assert.equal(contactShadow.material.opacity, 0.75);
  assert.equal(contactShadow.visible, true);

  state.playerBody = { translation: () => ({ x: 3, y: 3, z: -4 }) }; // 2 m in the air
  hero.update(1 / 60);
  assert.ok(contactShadow.material.opacity < 0.75);
  assert.ok(contactShadow.scale.x > 1);
});

test("the contact shadow is hidden while you are driving", () => {
  const { state, hero, contactShadow } = makeHero();
  state.driving = true;
  hero.update(1 / 60);
  assert.equal(contactShadow.visible, false);
  assert.equal(hero.getHero().visible, false);
});

test("the hero runs when the walker is fast and walks when it is not", () => {
  const { state, hero } = makeHero();

  state.heroSpeed = 2;
  hero.update(1 / 60);
  assert.equal(hero.getState(), "Walk");

  state.heroSpeed = 6.5;
  hero.update(1 / 60);
  assert.equal(hero.getState(), "Run");

  state.heroSpeed = 0;
  hero.update(1 / 60);
  assert.equal(hero.getState(), "Idle");
});

test("the hero talks while a panel is open and looks into the distance at a station", () => {
  const { state, hero, flags } = makeHero();

  flags.panelOpen = true;
  hero.update(1 / 60);
  assert.equal(hero.getState(), "Talk");

  flags.panelOpen = false;
  flags.nearStation = true;
  hero.update(1 / 60);
  assert.equal(hero.getState(), "LookFar");
});

test("the hero jumps while in the air, even at speed", () => {
  const { state, hero } = makeHero();
  state.heroSpeed = 7;
  state.charCtrl.grounded = false;
  hero.update(1 / 60);
  assert.equal(hero.getState(), "Jump");
});

test("a clip that the model does not have is not forced on the hero", () => {
  const { state, hero } = makeHero({ clipNames: ["Idle", "Walk"] });
  state.heroSpeed = 7; // wants Run, which this rig does not ship
  hero.update(1 / 60);
  assert.equal(hero.getState(), "Idle");
});

test("the hero turns to face the way it is moving", () => {
  const { state, hero } = makeHero();
  state.heroSpeed = 5;
  state.heroDirX = 1;
  state.heroDirZ = 0;
  hero.update(0.5);
  assert.ok(
    Math.abs(hero.getHero().rotation.y - Math.PI / 2) < 1e-6,
    `hero yaw was ${hero.getHero().rotation.y}`
  );
});

test("the torch comes out after dark and goes away in daylight", () => {
  const { state, hero, torchPool, skyState } = makeHero();

  skyState.nightFactor = 0;
  hero.update(1 / 60);
  assert.equal(torchPool.visible, false);

  skyState.nightFactor = 0.8;
  hero.update(1 / 60);
  assert.equal(torchPool.visible, true);
  assert.ok(torchPool.material.opacity > 0.2);
  assert.equal(state.torchOn, true);

  state.torchOn = false; // switched off by hand
  hero.update(1 / 60);
  assert.equal(torchPool.visible, false);
});

test("a hard landing kicks up dust, a step down does not", () => {
  const { state, hero, flags } = makeHero();

  state.charCtrl.grounded = false;
  hero.update(0.1); // a short hop
  state.charCtrl.grounded = true;
  hero.update(1 / 60);
  assert.equal(flags.bursts.length, 0, "a short hop should not kick up dust");

  state.charCtrl.grounded = false;
  hero.update(0.4); // a real fall
  state.charCtrl.grounded = true;
  hero.update(1 / 60);
  assert.equal(flags.bursts.length, 1);
  assert.deepEqual(flags.bursts[0], [3, 0.12, -4]);
});
