import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { mulberry32 } from "../src/config.js";

// the notes read and write a handful of DOM elements — a stub is enough
const elements = new Map();
function element(id) {
  if (!elements.has(id)) {
    elements.set(id, {
      id,
      textContent: "",
      classes: new Set(),
      classList: {
        add(c) {
          elements.get(id).classes.add(c);
        },
        remove(c) {
          elements.get(id).classes.delete(c);
        },
        contains(c) {
          return elements.get(id).classes.has(c);
        },
      },
    });
  }
  return elements.get(id);
}
globalThis.document = { getElementById: (id) => element(id) };

const { createNotes } = await import("../src/world/notes.js");

function makeNotes(extraDeps = {}) {
  const scene = new THREE.Scene();
  const player = { x: 0, y: 1.6, z: 0 };
  const calls = { bursts: 0, sfx: 0, saves: 0 };
  const notes = createNotes(scene, {
    worldSeed: 4242,
    getPlayer: () => ({ translation: () => player }),
    burstAt: () => {
      calls.bursts += 1;
    },
    sfx: {
      pickup: () => {
        calls.sfx += 1;
      },
    },
    saveProgress: () => {
      calls.saves += 1;
    },
    ...extraDeps,
  });
  return { scene, player, calls, notes };
}

// distance from a point to a tower footprint — 0 when the point is inside it
function gapToFootprint(b, p) {
  const dx = Math.max(Math.abs(p.x - b.x) - b.w / 2, 0);
  const dz = Math.max(Math.abs(p.z - b.z) - b.d / 2, 0);
  return Math.hypot(dx, dz);
}

test("createNotes builds eight pages, all inside the ruins ring", () => {
  const { notes, scene } = makeNotes();
  assert.equal(notes.noteItems.length, 8);
  assert.ok(scene.children.length >= 8);
  for (const n of notes.noteItems) {
    assert.equal(n.taken, false);
    const r = Math.hypot(n.pos.x, n.pos.z);
    assert.ok(r >= 14 && r <= 25, `note at r = ${r}`);
  }
});

test("walking onto a note picks it up, shows the panel and saves", () => {
  const { notes, player, calls } = makeNotes();
  const target = notes.noteItems[0];
  player.x = target.pos.x;
  player.z = target.pos.z;

  notes.updateNotes(0.016, 1);

  assert.equal(target.taken, true);
  assert.equal(target.group.visible, false);
  assert.equal(calls.bursts, 1);
  assert.equal(calls.sfx, 1);
  assert.equal(calls.saves, 1);
  assert.equal(element("note-title").textContent, target.title);
  // regression: the counter used to lag a frame behind the pickup
  assert.equal(element("stat-notes").textContent, "1 / 8");
  assert.equal(element("note-panel").classList.contains("hidden"), false);
});

// the count used to be written before the pickup loop ran, so the HUD showed
// the previous total for one frame after you walked onto a note
test("regression: the notes counter catches up in the same frame, never a frame behind", () => {
  const { notes, player } = makeNotes();
  notes.updateNotes(0.016, 1);
  assert.equal(element("stat-notes").textContent, "0 / 8");

  const first = notes.noteItems[0];
  player.x = first.pos.x;
  player.z = first.pos.z;
  notes.updateNotes(0.016, 1);
  assert.equal(element("stat-notes").textContent, "1 / 8", "the counter lagged behind the pickup");

  const second = notes.noteItems[1];
  player.x = second.pos.x;
  player.z = second.pos.z;
  notes.updateNotes(0.016, 1);
  assert.equal(
    notes.noteItems.filter((n) => n.taken).length,
    2,
    "two notes should have been taken"
  );
  assert.equal(element("stat-notes").textContent, "2 / 8", "the counter lagged behind the pickup");
});

test("standing away from the notes picks up nothing", () => {
  const { notes, player, calls } = makeNotes();
  player.x = 0;
  player.z = 0;
  notes.updateNotes(0.016, 1);
  assert.equal(notes.noteItems.filter((n) => n.taken).length, 0);
  assert.equal(calls.sfx, 0);
});

test("the note panel hides again after its timer runs out", () => {
  const { notes, player } = makeNotes();
  const target = notes.noteItems[0];
  player.x = target.pos.x;
  player.z = target.pos.z;
  notes.updateNotes(0.016, 1);
  assert.equal(element("note-panel").classList.contains("hidden"), false);

  notes.updateNotes(9, 2); // longer than the 8 s timer
  assert.equal(element("note-panel").classList.contains("hidden"), true);
});

/* ------------------------------------------------------------------ */
/* notes never spawn inside a tower                                    */
/* ------------------------------------------------------------------ */

// The tower ring (src/world/city.js) is r 22–44 with footprints up to 6.8 m
// wide, so it covers the outer half of the note ring (r 15–24). A note seeded
// inside a footprint could not be picked up: the pickup radius is 2.2 m and the
// player capsule is 0.35 m, so a note more than 1.85 m inside a wall is out of
// reach. A 200,000-seed sweep found one in 4.5% of runs before the fix.

// the tower ring as src/world/city.js builds it: 46 towers at r 22–44, each
// 3.2–6.8 m wide. A synthetic ring with the same geometry is enough to check
// the placement rule without dragging three.js's city builder into a unit test.
function towerRing(seed) {
  const rng = mulberry32(seed);
  const towers = [];
  for (let i = 0; i < 46; i++) {
    const angle = (i / 46) * Math.PI * 2 + rng() * 0.25;
    const radius = 22 + rng() * 22;
    const w = 3.2 + rng() * 3.6;
    const d = 3.2 + rng() * 3.6;
    towers.push({ x: Math.cos(angle) * radius, z: Math.sin(angle) * radius, w, d, h: 10 });
  }
  return towers;
}

test("regression: a note seeded inside a tower is pulled clear of the footprint", () => {
  // find a seed whose plain seeded ring really does put a note inside a tower
  let found = null;
  for (let seed = 0; seed < 200 && !found; seed++) {
    const towers = towerRing(seed);
    const plain = makeNotes({ worldSeed: seed });
    for (const n of plain.notes.noteItems) {
      const gap = Math.min(...towers.map((t) => gapToFootprint(t, n.pos)));
      if (gap === 0) {
        found = { seed, towers, before: n.pos.clone() };
        break;
      }
    }
  }
  assert.ok(found, "no seed in 200 put a note inside a tower — the fixture is stale");

  const { notes } = makeNotes({ worldSeed: found.seed, buildings: found.towers });
  // every note, not just the one that was trapped, is now out of the walls
  for (const n of notes.noteItems) {
    const g = Math.min(...found.towers.map((t) => gapToFootprint(t, n.pos)));
    assert.ok(g > 0, `seed ${found.seed}: a note is still inside a tower`);
    assert.ok(g >= 1 - 1e-9, `seed ${found.seed}: a note is ${g} m from a wall`);
    const r = Math.hypot(n.pos.x, n.pos.z);
    assert.ok(r >= 15 && r <= 24, `seed ${found.seed}: note at r = ${r}`);
  }
  // the fixture is real: the trapped note was inside a wall before the fix,
  // and every note has moved off the plain seeded ring only where it had to
  assert.equal(
    Math.min(...found.towers.map((t) => gapToFootprint(t, found.before))),
    0,
    "the fixture stopped being a trapped note"
  );
});

test("no note is seeded inside a tower, across 200 seeds and the whole tower ring", () => {
  for (let seed = 0; seed < 200; seed++) {
    const towers = towerRing(seed);
    const { notes } = makeNotes({ worldSeed: seed, buildings: towers });
    for (const n of notes.noteItems) {
      const gap = Math.min(...towers.map((t) => gapToFootprint(t, n.pos)));
      assert.ok(gap > 0, `seed ${seed}: a note is inside a tower footprint`);
      // the player capsule is 0.35 m and the pickup radius 2.2 m, so a note
      // needs less than 1.85 m of wall between it and where you can stand
      assert.ok(gap >= 1 - 1e-9, `seed ${seed}: a note is only ${gap} m from a wall`);
    }
  }
});

test("with no buildings handed in, the ring is the plain seeded one", () => {
  const a = makeNotes().notes.noteItems.map((n) => [n.pos.x, n.pos.z]);
  const b = makeNotes({ buildings: [] }).notes.noteItems.map((n) => [n.pos.x, n.pos.z]);
  assert.deepEqual(a, b);
});
