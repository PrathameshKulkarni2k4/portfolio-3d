import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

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

function makeNotes() {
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
  });
  return { scene, player, calls, notes };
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
