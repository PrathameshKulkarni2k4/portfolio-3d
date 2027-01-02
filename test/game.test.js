import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

// ---------------------------------------------------------------------------
// The game module reads a handful of HUD elements, writes to localStorage and
// gates every power on performance.now(). All three are stubbed here so the
// tests are headless and deterministic.
// ---------------------------------------------------------------------------

const elements = new Map();
function element(id) {
  if (!elements.has(id)) {
    const classes = new Set();
    const props = {};
    elements.set(id, {
      id,
      textContent: "",
      innerHTML: "",
      style: { setProperty: (k, v) => (props[k] = v), getPropertyValue: (k) => props[k] },
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        contains: (c) => classes.has(c),
        toggle: (c, force) => {
          const on = force === undefined ? !classes.has(c) : !!force;
          if (on) classes.add(c);
          else classes.delete(c);
          return on;
        },
      },
      classes,
    });
  }
  return elements.get(id);
}
// which ids the game asked for, so a rename in index.html shows up here
const idsAsked = [];
globalThis.document = {
  getElementById: (id) => {
    idsAsked.push(id);
    return element(id);
  },
};

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
  clear: () => store.clear(),
};

// a clock we drive by hand: every power has a cooldown on performance.now()
let nowMs = 1000;
globalThis.performance = { now: () => nowMs };

const { createGame, JUMP_BUFFER_MS } = await import("../src/game/game.js");
const { createState } = await import("../src/game/state.js");
const { createSave, SAVE_KEY, SAVE_VERSION } = await import("../src/game/save.js");
const { STATIONS, POWERS, WEATHERS } = await import("../src/config.js");

// a save blob as the store writes it, for the tests that seed one by hand
function saveBlob(fields = {}) {
  return JSON.stringify({
    version: SAVE_VERSION,
    stones: [],
    notes: [],
    lamps: [],
    best: 0,
    ...fields,
  });
}

function makeGame(overrides = {}) {
  const scene = new THREE.Scene();
  scene.fog = { density: 0 };

  const player = { x: 0, y: 1.1, z: 12 };
  const state = createState();
  state.clock = new THREE.Clock();

  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 1000);
  camera.position.set(0, 5, -20);
  camera.lookAt(0, 5, -56); // straight at the sentinel

  const calls = {
    pickup: 0,
    jump: 0,
    dash: 0,
    blast: 0,
    hurt: 0,
    victory: 0,
    sentinel: 0,
    ghostBest: null,
    removedColliders: 0,
    drawRanges: [],
    wind: [],
    rain: [],
    driftSnow: 0,
    driftRain: 0,
    lightning: 0,
    clouds: 0,
  };

  let grounded = true;
  let weather = 0;

  const sfx = {
    pickup: () => void calls.pickup++,
    jump: () => void calls.jump++,
    dash: () => void calls.dash++,
    blast: () => void calls.blast++,
    hurt: () => void calls.hurt++,
    victory: () => void calls.victory++,
    sentinel: () => void calls.sentinel++,
  };

  const noteItems = Array.from({ length: 8 }, () => ({
    taken: false,
    group: { visible: true },
  }));

  const gameMod = createGame(scene, {
    world: {
      createCollider: () => ({ collider: "gate" }),
      removeCollider: () => void calls.removedColliders++,
    },
    RAPIER: {
      ColliderDesc: { cuboid: () => ({ setTranslation: () => ({ desc: "gate" }) }) },
    },
    camera,
    state,
    sfx,
    ghost: {
      saveBest: (ms) => {
        calls.ghostBest = ms;
      },
    },
    noteItems,
    plaza: { material: { roughness: 0.45 } },
    skyState: { fogBase: 0.02, nightFactor: 0 },
    setWindLevel: (v, dt) => void calls.wind.push(v),
    setRainLevel: (v, dt) => void calls.rain.push(v),
    rainGeo: { setDrawRange: (start, count) => void calls.drawRanges.push([start, count]) },
    driftSnow: () => void calls.driftSnow++,
    driftRain: () => void calls.driftRain++,
    updateLightning: () => void calls.lightning++,
    updateClouds: () => void calls.clouds++,
    getPlayer: () => ({
      translation: () => ({ x: player.x, y: player.y, z: player.z }),
      setTranslation: (p) => Object.assign(player, p),
    }),
    getCharCtrl: () => ({ computedGrounded: () => grounded }),
    getWeather: () => weather,
    // the save store reads globalThis.localStorage lazily, so the "blocked
    // storage" case below reaches the real write path
    save: createSave(),
    ...overrides,
  });

  return {
    gameMod,
    game: gameMod.game,
    state,
    scene,
    camera,
    player,
    calls,
    noteItems,
    setGrounded: (v) => (grounded = v),
    setWeather: (v) => (weather = v),
  };
}

// walk the player onto the i-th stone and let one frame pick it up
function takeStone(h, i) {
  const s = h.gameMod.stones[i];
  h.player.x = s.pos.x;
  h.player.z = s.pos.z;
  h.gameMod.updateGame(0.016);
}

function takeStones(h, n) {
  for (let i = 0; i < n; i++) takeStone(h, i);
}

// let a cooldown expire without waiting in real time
function advance(ms) {
  nowMs += ms;
}

test.beforeEach(() => {
  store.clear();
  elements.clear();
  idsAsked.length = 0;
  nowMs = 1000;
});

/* ------------------------------------------------------------------ */
/* powers and their cooldowns                                          */
/* ------------------------------------------------------------------ */

test("the powers stay locked until their stone is taken", () => {
  const h = makeGame();

  h.gameMod.jump();
  h.gameMod.dash();
  h.gameMod.blast();
  h.gameMod.portalHop();

  assert.equal(h.calls.jump, 0, "jump needs stone one");
  assert.equal(h.calls.dash, 0, "dash needs stone two");
  assert.equal(h.calls.blast, 0, "blast needs stone three");
  assert.equal(h.state.vy, 0);
  assert.deepEqual(h.player, { x: 0, y: 1.1, z: 12 }, "portal hop moved the player");
});

test("jump needs the ground under your feet and no car", () => {
  const h = makeGame();
  takeStones(h, 1);

  h.setGrounded(false);
  h.gameMod.jump();
  assert.equal(h.calls.jump, 0, "jump while airborne");
  assert.equal(h.state.vy, 0);

  h.setGrounded(true);
  h.state.driving = true;
  h.gameMod.jump();
  assert.equal(h.calls.jump, 0, "jump while driving");

  h.state.driving = false;
  h.gameMod.jump();
  assert.equal(h.calls.jump, 1);
  assert.equal(h.state.vy, 12.5);
});

// M3 — the 200 ms jump buffer. A press made in the air is remembered, and
// spent on the first frame the hero is grounded again; older than the window
// it is dropped rather than firing late.
test("a jump pressed 150 ms before landing fires on landing", () => {
  const h = makeGame();
  takeStones(h, 1);

  assert.equal(JUMP_BUFFER_MS, 200, "the buffer is 200 ms");

  h.setGrounded(false);
  h.gameMod.jump();
  assert.equal(h.calls.jump, 0, "nothing fires in the air");
  assert.equal(h.state.vy, 0);

  advance(150);
  h.setGrounded(true);
  h.gameMod.updateGame(0.016);

  assert.equal(h.calls.jump, 1, "the buffered jump should fire on landing");
  assert.equal(h.state.vy, 12.5, "and it should be a full jump");
});

test("a jump pressed 300 ms before landing does not fire", () => {
  const h = makeGame();
  takeStones(h, 1);

  h.setGrounded(false);
  h.gameMod.jump();

  advance(300);
  h.setGrounded(true);
  h.gameMod.updateGame(0.016);

  assert.equal(h.calls.jump, 0, "a 300 ms old press is stale and must not fire");
  assert.equal(h.state.vy, 0);

  // …and it is gone for good: still nothing a frame later
  h.gameMod.updateGame(0.016);
  assert.equal(h.calls.jump, 0);
});

test("a buffered jump fires once, not every frame it stays on the ground", () => {
  const h = makeGame();
  takeStones(h, 1);

  h.setGrounded(false);
  h.gameMod.jump();
  advance(100);
  h.setGrounded(true);
  h.gameMod.updateGame(0.016);
  assert.equal(h.calls.jump, 1, "the press fires on landing");

  h.gameMod.updateGame(0.016);
  h.gameMod.updateGame(0.016);
  assert.equal(h.calls.jump, 1, "the buffer is spent, not repeated");
});

test("a press while grounded still jumps at once and leaves nothing pending", () => {
  const h = makeGame();
  takeStones(h, 1);

  h.gameMod.jump();
  assert.equal(h.calls.jump, 1);
  assert.equal(h.state.vy, 12.5);

  // the hero is in the air now; a frame on the ground must not add a second
  // jump from the press that already fired
  h.setGrounded(true);
  h.gameMod.updateGame(0.016);
  assert.equal(h.calls.jump, 1);
});

test("dash fires once, then waits out its 1.2 s cooldown", () => {
  const h = makeGame();
  takeStones(h, 2);

  h.gameMod.dash();
  assert.equal(h.calls.dash, 1);
  assert.equal(h.game.dashReady, nowMs / 1000 + 1.2);
  assert.equal(h.game.dashUntil, nowMs / 1000 + 0.3);

  h.gameMod.dash();
  assert.equal(h.calls.dash, 1, "dash fired again inside its cooldown");

  advance(1199);
  h.gameMod.dash();
  assert.equal(h.calls.dash, 1, "dash fired 1 ms before the cooldown ended");

  advance(1);
  h.gameMod.dash();
  assert.equal(h.calls.dash, 2, "dash did not come back after the cooldown");
});

test("dash is refused while driving", () => {
  const h = makeGame();
  takeStones(h, 2);
  h.state.driving = true;
  h.gameMod.dash();
  assert.equal(h.calls.dash, 0);
  assert.equal(h.game.dashUntil, 0);
});

test("blast fires once, then waits out its 0.55 s cooldown", () => {
  const h = makeGame();
  takeStones(h, 3);

  h.gameMod.blast();
  assert.equal(h.calls.blast, 1);
  assert.equal(h.game.blastReady, nowMs / 1000 + 0.55);

  h.gameMod.blast();
  assert.equal(h.calls.blast, 1, "blast fired again inside its cooldown");

  advance(549);
  h.gameMod.blast();
  assert.equal(h.calls.blast, 1, "blast fired 1 ms before the cooldown ended");

  advance(1);
  h.gameMod.blast();
  assert.equal(h.calls.blast, 2, "blast did not come back after the cooldown");
});

test("portal hop moves you to the next station and then waits 3 s", () => {
  const h = makeGame();
  takeStones(h, 4);

  h.player.x = 0;
  h.player.z = 0; // every station is equidistant, so the first one is nearest
  h.gameMod.portalHop();

  const next = STATIONS[1];
  assert.deepEqual(h.player, { x: next.pos[0] + 2.6, y: 1.1, z: next.pos[2] + 2.6 });
  assert.equal(h.game.portalReady, nowMs / 1000 + 3);

  const afterFirstHop = { ...h.player };
  h.gameMod.portalHop();
  assert.deepEqual(h.player, afterFirstHop, "portal hop fired again inside its cooldown");

  advance(2999);
  h.gameMod.portalHop();
  assert.deepEqual(h.player, afterFirstHop, "portal hop fired 1 ms before the cooldown ended");

  advance(1);
  h.gameMod.portalHop();
  // from the Projects station the next one along is Skills
  const third = STATIONS[2];
  assert.deepEqual(h.player, { x: third.pos[0] + 2.6, y: 1.1, z: third.pos[2] + 2.6 });
});

test("portal hop wraps round from the last station to the first", () => {
  const h = makeGame();
  takeStones(h, 4);
  const last = STATIONS[STATIONS.length - 1];
  h.player.x = last.pos[0];
  h.player.z = last.pos[2];
  h.gameMod.portalHop();
  assert.deepEqual(h.player, {
    x: STATIONS[0].pos[0] + 2.6,
    y: 1.1,
    z: STATIONS[0].pos[2] + 2.6,
  });
});

/* ------------------------------------------------------------------ */
/* stones, the gate and the sentinel                                   */
/* ------------------------------------------------------------------ */

test("taking a stone updates the HUD counter and the objective", () => {
  const h = makeGame();
  takeStones(h, 1);

  assert.equal(h.game.stones, 1);
  assert.equal(element("stat-stones").textContent, "1 / 6");
  assert.equal(element("objective").textContent, `Stone 1/6 — unlocked: ${POWERS[0]}`);
  assert.equal(h.calls.pickup, 1);
  // the light stays in the scene (removing one recompiles every shader)
  assert.equal(h.gameMod.stones[0].light.intensity, 0);
  assert.equal(h.gameMod.stones[0].core.visible, false);
});

test("the HUD keeps counting stones as they are taken", () => {
  const h = makeGame();
  for (let i = 0; i < 6; i++) {
    takeStone(h, i);
    assert.equal(element("stat-stones").textContent, `${i + 1} / 6`);
  }
  assert.equal(h.game.stones, 6);
});

test("the sixth stone opens the gate and wakes the sentinel", () => {
  const h = makeGame();
  assert.equal(h.gameMod.isSentinelActive(), false);

  takeStones(h, 6);

  assert.equal(h.game.gateOpen, true);
  assert.equal(h.gameMod.gate.visible, false);
  assert.equal(h.calls.removedColliders, 1, "the gate collider was never removed");
  assert.equal(h.gameMod.isSentinelActive(), true);
  assert.equal(h.gameMod.sentinel.visible, true);
  assert.equal(h.calls.sentinel, 1);
  assert.equal(
    element("objective").textContent,
    "Aegis shield armed — destroy the sentinel at the castle"
  );
});

test("the Aegis shield eats one hit and then recharges for 8 s", () => {
  const h = makeGame();
  takeStones(h, 6);

  const hp = h.game.health;
  h.gameMod.hurt(20);
  assert.equal(h.game.health, hp, "the shield did not absorb the first hit");
  assert.equal(h.calls.hurt, 0);
  assert.equal(h.game.shieldReadyAt, nowMs / 1000 + 8);
  assert.match(element("objective").textContent, /Aegis shield absorbed/);

  advance(1000); // past the 0.9 s hit guard, inside the 8 s recharge
  h.gameMod.hurt(20);
  assert.equal(h.game.health, hp - 20, "the second hit should have landed");
  assert.equal(h.calls.hurt, 1);
});

test("damage is throttled and the health bar follows it", () => {
  const h = makeGame();
  h.gameMod.hurt(12);
  h.gameMod.updateGame(0.016);
  assert.equal(h.game.health, 88);
  assert.equal(element("health-bar").style.width, "88%");

  h.gameMod.hurt(12);
  assert.equal(h.game.health, 88, "two hits inside 0.9 s both landed");

  advance(1000);
  h.gameMod.hurt(12);
  assert.equal(h.game.health, 76);
  h.gameMod.updateGame(0.016);
  assert.equal(element("health-bar").style.width, "76%");
});

test("losing all health sends you back to the plaza with a full bar", () => {
  const h = makeGame();
  h.player.x = 40;
  h.player.z = 40;
  for (let i = 0; i < 9; i++) {
    advance(1000);
    h.gameMod.hurt(12);
  }
  assert.equal(h.game.health, 100);
  assert.deepEqual(h.player, { x: 0, y: 1.1, z: 12 });
  assert.match(element("objective").textContent, /back at the plaza/);
});

/* ------------------------------------------------------------------ */
/* the timer and win()                                                 */
/* ------------------------------------------------------------------ */

test("win() stops the clock, records the best time and shows the victory panel", () => {
  const h = makeGame();
  takeStones(h, 6);

  h.game.started = true;
  h.game.startAt = nowMs; // 1000 ms
  h.gameMod.updateGame(0.016);
  assert.equal(element("stat-time").textContent, "0:00");

  // four blasts, each a cooldown apart, finish the sentinel at 4800 ms
  advance(2000);
  h.gameMod.blast();
  advance(600);
  h.gameMod.blast();
  advance(600);
  h.gameMod.blast();
  advance(600);
  assert.equal(h.game.finished, false);
  h.gameMod.blast();

  assert.equal(h.game.finished, true);
  assert.equal(h.game.finishAt, 4800);
  assert.equal(h.game.best, 3800);
  assert.equal(JSON.parse(store.get(SAVE_KEY)).best, 3800);
  assert.equal(h.calls.ghostBest, 3800, "the winning run was not saved as the ghost");
  assert.equal(h.calls.victory, 1);
  assert.equal(h.gameMod.isSentinelActive(), false);
  assert.equal(h.gameMod.sentinel.visible, false);
  assert.equal(element("victory").classList.contains("hidden"), false);
  assert.equal(element("victory-stats").textContent, "Time 0:03 · best 0:03");

  // the clock freezes at the finishing time
  h.gameMod.updateGame(0.016);
  assert.equal(element("stat-time").textContent, "0:03");

  // and win() cannot fire twice
  advance(1000);
  h.gameMod.blast();
  assert.equal(h.calls.victory, 1);
  assert.equal(h.game.finishAt, 4800);
});

test("a slower run leaves the best time alone", () => {
  store.set(SAVE_KEY, saveBlob({ best: 5000 }));
  const h = makeGame();
  assert.equal(h.game.best, 5000);
  h.gameMod.updateGame(0.016);
  assert.equal(element("stat-best").textContent, "0:05");

  takeStones(h, 6);
  h.game.started = true;
  h.game.startAt = nowMs;
  for (let i = 0; i < 4; i++) {
    advance(2000);
    h.gameMod.blast();
  }
  assert.equal(h.game.finished, true);
  assert.equal(h.game.best, 5000, "the slower run overwrote the best time");
  assert.equal(JSON.parse(store.get(SAVE_KEY)).best, 5000);
  assert.equal(h.calls.ghostBest, null);
  assert.equal(element("victory-stats").textContent, "Time 0:08 · best 0:05");
});

/* ------------------------------------------------------------------ */
/* saveProgress / restoreProgress                                      */
/* ------------------------------------------------------------------ */

test("saveProgress writes the stones, the notes and the best time", () => {
  const h = makeGame();
  takeStones(h, 2);
  h.noteItems[0].taken = true;
  h.gameMod.saveProgress();

  const saved = JSON.parse(store.get(SAVE_KEY));
  assert.equal(saved.version, SAVE_VERSION, "the save carries no version");
  assert.equal(saved.stones.length, 6);
  assert.deepEqual(saved.stones, [true, true, false, false, false, false]);
  assert.equal(saved.notes.length, 8);
  assert.equal(saved.notes[0], true);
  assert.equal(saved.notes[1], false);
  assert.equal(saved.best, 0);
});

test("saveProgress survives a blocked localStorage", () => {
  const h = makeGame();
  const real = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => {
      throw new Error("storage is blocked");
    },
  };
  try {
    assert.doesNotThrow(() => h.gameMod.saveProgress());
  } finally {
    globalThis.localStorage = real;
  }
});

test("a fresh game restores the stones, the notes and the unlocked powers", () => {
  const first = makeGame();
  takeStones(first, 2);
  first.noteItems[0].taken = true;
  first.gameMod.saveProgress();

  // a second run reads the same localStorage back
  const second = makeGame();
  assert.equal(second.game.stones, 2);
  assert.equal(second.gameMod.stones[0].taken, true);
  assert.equal(second.gameMod.stones[1].taken, true);
  assert.equal(second.gameMod.stones[2].taken, false);
  assert.equal(second.gameMod.stones[0].core.visible, false);
  assert.equal(second.gameMod.stones[0].light.intensity, 0);
  assert.equal(second.noteItems[0].taken, true);
  assert.equal(second.noteItems[0].group.visible, false);
  assert.equal(
    element("objective").textContent,
    `Stone 2/6 — unlocked: ${POWERS[1]}`
  );
  // and the power buttons for the stones you already own are showing
  assert.equal(element("btn-jump").style.display, "");
  assert.equal(element("btn-dash").style.display, "");
  assert.equal(element("btn-blast").style.display, "none");
});

test("restoring a finished run re-opens the gate and wakes the sentinel", () => {
  const first = makeGame();
  takeStones(first, 6);
  first.gameMod.saveProgress();

  const second = makeGame();
  assert.equal(second.game.stones, 6);
  assert.equal(second.game.gateOpen, true);
  assert.equal(second.gameMod.gate.visible, false);
  assert.equal(second.calls.removedColliders, 1);
  assert.equal(second.gameMod.isSentinelActive(), true);
  assert.equal(second.gameMod.sentinel.visible, true);
  assert.equal(
    element("objective").textContent,
    "Destroy the sentinel at the castle"
  );
});

// the acceptance case for the save: read a note, reload, the note is still read
test("a collected note is still collected after a reload", () => {
  const first = makeGame();
  first.noteItems[2].taken = true;
  first.gameMod.saveProgress();

  const second = makeGame();
  assert.equal(second.noteItems[2].taken, true, "the note came back after a reload");
  assert.equal(second.noteItems[2].group.visible, false, "the collected note is visible again");
  assert.equal(second.noteItems[0].taken, false, "a note nobody read was marked read");
  assert.equal(
    second.noteItems.filter((n) => n.taken).length,
    1,
    "the reload changed how many notes were read"
  );
});

test("a corrupt or missing save is ignored", () => {
  store.set(SAVE_KEY, "{not json");
  assert.doesNotThrow(() => makeGame());

  // a save from an older build: right shape, no version
  store.set(SAVE_KEY, JSON.stringify({ taken: [true, true], notes: [true], best: 0 }));
  const h = makeGame();
  assert.equal(h.game.stones, 0);
  assert.equal(h.game.gateOpen, false);
});

/* ------------------------------------------------------------------ */
/* the per-frame update                                                */
/* ------------------------------------------------------------------ */

test("updateGame drives the weather it is handed and the fog that follows it", () => {
  const h = makeGame();

  h.setWeather(0);
  h.gameMod.updateGame(0.016);
  assert.equal(h.scene.fog.density, 0.02);
  assert.deepEqual(h.calls.drawRanges.at(-1), [0, 0]);
  assert.equal(h.calls.wind.at(-1), 0.045);
  assert.equal(h.calls.rain.at(-1), 0);

  h.setWeather(1); // rain
  h.gameMod.updateGame(0.016);
  assert.ok(Math.abs(h.scene.fog.density - 0.02 * 1.3) < 1e-9);
  assert.deepEqual(h.calls.drawRanges.at(-1), [0, 520 * 2]);
  assert.equal(h.calls.wind.at(-1), 0.09);
  assert.equal(h.calls.rain.at(-1), 0.55);

  h.setWeather(3); // fog
  h.gameMod.updateGame(0.016);
  assert.ok(Math.abs(h.scene.fog.density - 0.02 * 2.8) < 1e-9);
  assert.deepEqual(h.calls.drawRanges.at(-1), [0, 160 * 2]);

  assert.equal(WEATHERS.length, 5);
  assert.ok(h.calls.driftSnow >= 3 && h.calls.driftRain >= 3);
  assert.ok(h.calls.lightning >= 3 && h.calls.clouds >= 3);
});

test("a stone is only collected once, and only when you walk onto it", () => {
  const h = makeGame();

  h.player.x = 0;
  h.player.z = 12;
  h.gameMod.updateGame(0.016);
  assert.equal(h.game.stones, 0, "a stone was taken from across the plaza");

  takeStone(h, 0);
  assert.equal(h.game.stones, 1);
  h.gameMod.updateGame(0.016);
  h.gameMod.updateGame(0.016);
  assert.equal(h.game.stones, 1, "the same stone was counted twice");
  assert.equal(h.calls.pickup, 1);
});

test("the sentinel stays hidden until the sixth stone", () => {
  const h = makeGame();
  h.gameMod.updateGame(0.016);
  assert.equal(h.gameMod.sentinel.visible, false);
  assert.equal(h.gameMod.isSentinelActive(), false);
  assert.equal(h.gameMod.gate.visible, true);
  assert.equal(h.calls.removedColliders, 0);
});

/* ------------------------------------------------------------------ */
/* regressions                                                         */
/* ------------------------------------------------------------------ */

// regression (second refactor pass): createGame used to look the three ability
// buttons up through a stub-able helper, and the extraction dropped the ids —
// the buttons then never appeared however many stones you carried.
test("regression: syncPowerButtons finds #btn-jump, #btn-dash and #btn-blast and toggles their look", () => {
  const h = makeGame();

  for (const id of ["btn-jump", "btn-dash", "btn-blast"]) {
    assert.ok(idsAsked.includes(id), `game.js never asked for #${id}`);
  }

  // no stones: every power button is hidden
  assert.equal(element("btn-jump").style.display, "none");
  assert.equal(element("btn-dash").style.display, "none");
  assert.equal(element("btn-blast").style.display, "none");

  // stone one shows jump only
  takeStone(h, 0);
  assert.equal(element("btn-jump").style.display, "");
  assert.equal(element("btn-dash").style.display, "none");
  assert.equal(element("btn-blast").style.display, "none");

  // stone two adds dash
  takeStone(h, 1);
  assert.equal(element("btn-jump").style.display, "");
  assert.equal(element("btn-dash").style.display, "");
  assert.equal(element("btn-blast").style.display, "none");

  // stone three adds blast
  takeStone(h, 2);
  assert.equal(element("btn-jump").style.display, "");
  assert.equal(element("btn-dash").style.display, "");
  assert.equal(element("btn-blast").style.display, "");
});

// regression (second refactor pass): restoreProgress() was called before the
// btn-jump / btn-dash / btn-blast consts it syncs were initialised, so a
// returning player — anyone with a save in localStorage — hit a TDZ
// ReferenceError and the game never booted. A fresh profile (no save) was fine,
// which is why the browser smoke test never caught it.
test("regression: a saved run does not blow up createGame", () => {
  const first = makeGame();
  takeStones(first, 3);
  first.gameMod.saveProgress();
  assert.ok(store.get(SAVE_KEY), "nothing was saved");

  let second;
  assert.doesNotThrow(() => {
    second = makeGame();
  }, "restoring a save threw — the game would not boot for a returning player");

  assert.equal(second.game.stones, 3);
  assert.equal(element("btn-jump").style.display, "");
  assert.equal(element("btn-dash").style.display, "");
  assert.equal(element("btn-blast").style.display, "");
});
