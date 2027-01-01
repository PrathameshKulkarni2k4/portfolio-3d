import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createGhost } from "../src/game/ghost.js";

// Node has no localStorage — a plain map is enough for the ghost
beforeEach(() => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
});

function makeHarness() {
  const scene = new THREE.Scene();
  const game = { started: false, finished: false, startAt: 0 };
  const player = { x: 0, y: 1, z: 0 };
  const ghost = createGhost(scene, {
    getGame: () => game,
    getPlayer: () => ({ translation: () => player }),
  });
  const group = scene.children.find((c) => c.type === "Group");
  return { scene, game, player, ghost, group };
}

test("the ghost adds a hidden figure to the scene", () => {
  const { group } = makeHarness();
  assert.ok(group, "no ghost group in the scene");
  assert.equal(group.visible, false);
});

test("nothing is recorded before the run starts", () => {
  const { ghost } = makeHarness();
  ghost.record(0.016);
  ghost.saveBest(1000);
  assert.deepEqual(JSON.parse(localStorage.getItem("p3d-ghost")).frames, []);
});

test("a run is recorded at about 10 Hz and saved with the best time", () => {
  const { game, player, ghost } = makeHarness();
  game.started = true;
  game.startAt = performance.now() - 500;

  for (let i = 0; i < 40; i++) {
    player.z = i * 0.5;
    ghost.record(0.016);
    game.startAt -= 100; // let the 10 Hz throttle pass
  }

  ghost.saveBest(12345);
  const stored = JSON.parse(localStorage.getItem("p3d-ghost"));
  assert.equal(stored.time, 12345);
  assert.ok(stored.frames.length > 3, `only ${stored.frames.length} frames`);
  assert.ok("t" in stored.frames[0] && "x" in stored.frames[0] && "z" in stored.frames[0]);
});

function recordFrames(ghost, game, n) {
  for (let i = 0; i < n; i++) {
    ghost.record(0.016);
    game.startAt -= 100;
  }
}

test("the saved run replays: the figure shows while the ghost is in range", () => {
  const { game, ghost, group } = makeHarness();
  game.started = true;
  game.startAt = performance.now() - 500;
  recordFrames(ghost, game, 6);
  ghost.saveBest(1000);

  game.startAt = performance.now();
  ghost.replay();
  assert.equal(group.visible, true);
});

test("the figure hides once the ghost run is over", () => {
  const { game, ghost, group } = makeHarness();
  game.started = true;
  game.startAt = performance.now() - 500;
  recordFrames(ghost, game, 6);
  ghost.saveBest(1000);

  game.startAt = performance.now() - 60000;
  ghost.replay();
  assert.equal(group.visible, false);
});

test("reset clears the recording so the next run starts empty", () => {
  const { game, ghost } = makeHarness();
  game.started = true;
  game.startAt = performance.now() - 500;
  ghost.record(0.016);
  ghost.reset();
  ghost.saveBest(1);
  assert.deepEqual(JSON.parse(localStorage.getItem("p3d-ghost")).frames, []);
});

// the run blob is versioned now: a blob from another build is simply no ghost
test("a ghost blob without the current version is ignored", () => {
  const scene = new THREE.Scene();
  const game = { started: true, finished: false, startAt: performance.now() - 500 };
  const player = { x: 0, y: 1, z: 0 };

  // an unversioned blob (the shape the old build wrote) with a live frame list
  localStorage.setItem(
    "p3d-ghost",
    JSON.stringify({ time: 1000, frames: [{ t: 0, x: 0, y: 0, z: 0 }, { t: 10, x: 1, y: 0, z: 1 }] })
  );

  const ghost = createGhost(scene, {
    getGame: () => game,
    getPlayer: () => ({ translation: () => player }),
  });
  const group = scene.children.find((c) => c.type === "Group");

  ghost.replay();
  assert.equal(group.visible, false, "an old, unversioned ghost run was replayed");

  // the same frames with the version on them do replay
  localStorage.setItem(
    "p3d-ghost",
    JSON.stringify({
      version: 1,
      time: 1000,
      frames: [{ t: 0, x: 0, y: 0, z: 0 }, { t: 10, x: 1, y: 0, z: 1 }],
    })
  );
  const ghost2 = createGhost(scene, {
    getGame: () => game,
    getPlayer: () => ({ translation: () => player }),
  });
  const group2 = scene.children.filter((c) => c.type === "Group").at(-1);
  ghost2.replay();
  assert.equal(group2.visible, true, "a versioned ghost run did not replay");
});

test("a corrupt ghost blob is no ghost, and never throws", () => {
  localStorage.setItem("p3d-ghost", "{not json");
  const scene = new THREE.Scene();
  const game = { started: true, finished: false, startAt: performance.now() };
  let ghost;
  assert.doesNotThrow(() => {
    ghost = createGhost(scene, {
      getGame: () => game,
      getPlayer: () => ({ translation: () => ({ x: 0, y: 1, z: 0 }) }),
    });
  });
  const group = scene.children.find((c) => c.type === "Group");
  ghost.replay();
  assert.equal(group.visible, false);
});
