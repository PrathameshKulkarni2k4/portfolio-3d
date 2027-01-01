// ---------------------------------------------------------------------------
// The first minute (milestone M6): "a stranger can start without help".
//
// These pin the copy and the behaviour a stranger meets before they have
// pressed a single key — the start-screen line, the objective pill, the marker
// that points at the nearest note, and the help panel's Read mode row. No
// browser: index.html and src/main.js are read as text, the rest is stubbed
// the same way test/notes.test.js and test/minimap.test.js do it.
// ---------------------------------------------------------------------------

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";

const ROOT = join(import.meta.dirname, "..");
const html = readFileSync(join(ROOT, "index.html"), "utf8");
const mainSrc = readFileSync(join(ROOT, "src", "main.js"), "utf8");

// one DOM stub that suits both modules: notes.js wants the note panel and the
// HUD counter, minimap.js wants the minimap canvas and the marker elements
const elements = new Map();
function stubEl(id, extra = {}) {
  const classes = new Set();
  return {
    id,
    textContent: "",
    innerHTML: "",
    style: {},
    width: 0,
    height: 0,
    classes,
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
    ...extra,
  };
}
function element(id) {
  if (!elements.has(id)) elements.set(id, stubEl(id));
  return elements.get(id);
}
const ctx = {
  fillStyle: null,
  font: null,
  textAlign: null,
  textBaseline: null,
  globalAlpha: 1,
  clearRect: () => {},
  fillRect: () => {},
  beginPath: () => {},
  arc: () => {},
  fill: () => {},
  fillText: () => {},
  save: () => {},
  restore: () => {},
  translate: () => {},
  rotate: () => {},
  moveTo: () => {},
  lineTo: () => {},
  closePath: () => {},
};
elements.set(
  "minimap",
  stubEl("minimap", {
    getContext: () => ctx,
    getBoundingClientRect: () => ({ width: 150, height: 150 }),
  })
);
globalThis.document = { getElementById: (id) => element(id) };
globalThis.window = { devicePixelRatio: 1, innerWidth: 1200, innerHeight: 800 };

const { createNotes } = await import("../src/world/notes.js");
const { createMinimap } = await import("../src/ui/minimap.js");
const { createState } = await import("../src/game/state.js");
const { FIRST_STEPS, STATIONS } = await import("../src/config.js");

/* ------------------------------------------------------------------ */
/* 1. The start screen copy                                            */
/* ------------------------------------------------------------------ */

function startBlock() {
  const at = html.indexOf('<div id="start"');
  return html.slice(at, html.indexOf("<!-- Read mode", at));
}

test("the start screen says what this is and what to do first, in one line", () => {
  const block = startBlock();
  const sub = block.match(/<p class="sub">([\s\S]*?)<\/p>/)?.[1].trim() ?? "";
  assert.ok(sub.length > 0, "no start-screen sub line");
  // what this is
  assert.match(sub, /3D CV/i, `sub does not say what this is: ${sub}`);
  // what to do first
  assert.match(sub, /glowing note/i, `sub does not say what to do first: ${sub}`);
  // and it is still one line, not a paragraph
  assert.ok(sub.length <= 120, `the start-screen line is ${sub.length} chars`);
  for (const buzz of ["cutting-edge", "passionate", "leverage", "seamless", "world-class"]) {
    assert.ok(!sub.toLowerCase().includes(buzz), `buzzword in start copy: ${buzz}`);
  }
});

test("the start screen keeps both front doors", () => {
  const block = startBlock();
  assert.match(block, /id="start-btn"[^>]*>Click to enter</);
  assert.match(block, /id="read-btn"[^>]*>Read the CV</);
});

/* ------------------------------------------------------------------ */
/* 2. The objective line                                               */
/* ------------------------------------------------------------------ */

test("the objective line exists in the HUD from the first frame", () => {
  assert.match(html, /<div id="objective" class="objective">/, "no objective line in index.html");
  const initial = html.match(/<div id="objective" class="objective">([^<]*)</)?.[1] ?? "";
  assert.equal(initial.trim(), FIRST_STEPS.stones, "the objective pill's fallback copy");
});

test("main.js sets the opening objective after the loop starts", () => {
  assert.match(mainSrc, /setObjective\(FIRST_STEPS\.note\)/, "the first-step objective is never set");
  const at = mainSrc.indexOf("loop.animate();");
  const setAt = mainSrc.indexOf("setObjective(FIRST_STEPS.note)");
  assert.ok(at > 0 && setAt > at, "the objective is set before the loop is running");
});

test("the first-step copy is short enough for the pill, and the two lines differ", () => {
  for (const line of Object.values(FIRST_STEPS)) {
    assert.ok(line.length > 0 && line.length <= 40, `objective copy too long: ${line}`);
  }
  assert.notEqual(FIRST_STEPS.note, FIRST_STEPS.stones);
  // the HUD is uppercased in css — no shouty text in the source
  assert.equal(FIRST_STEPS.note, FIRST_STEPS.note.toLowerCase().replace(/^\w/, (c) => c.toUpperCase()));
});

/* ------------------------------------------------------------------ */
/* 3. The marker points at the first note                              */
/* ------------------------------------------------------------------ */

function buildMinimap(over = {}) {
  const state = createState();
  const camera = new THREE.PerspectiveCamera(70, 1.5, 0.1, 400);
  camera.position.set(0, 1.7, 12);
  camera.lookAt(0, 1.7, 0);
  camera.updateMatrixWorld();
  const player = { x: 0, y: 1.1, z: 0 };
  const mod = createMinimap({
    state,
    camera,
    STATIONS,
    getBuildings: () => [],
    getStones: () => over.stones ?? [{ pos: new THREE.Vector3(3, 0, 0), taken: false }],
    getNotes: over.notes === undefined ? undefined : () => over.notes,
    getSentinel: () => ({ position: new THREE.Vector3(4, 0, 0) }),
    isSentinelActive: () => !!over.sentinelActive,
    getPlayer: () => ({ translation: () => player }),
    getCarBody: () => ({ translation: () => ({ x: 0, y: 0, z: 10 }) }),
  });
  return { mod, camera };
}

test("the marker points at the nearest note while none is taken", () => {
  const { mod } = buildMinimap({
    notes: [
      { pos: new THREE.Vector3(0, 1.5, -9), taken: false },
      { pos: new THREE.Vector3(18, 1.5, 0), taken: false },
    ],
    stones: [{ pos: new THREE.Vector3(30, 0, 0), taken: false }],
  });
  mod.updateMarker();
  const marker = element("marker");
  assert.equal(marker.classList.contains("hidden"), false);
  assert.equal(element("marker-dist").textContent, "9 m", "the marker ignored the nearer note");
});

test("once a note is in hand the marker goes back to the nearest stone", () => {
  const { mod } = buildMinimap({
    notes: [
      { pos: new THREE.Vector3(0, 1.5, -2), taken: true },
      { pos: new THREE.Vector3(0, 1.5, -9), taken: false },
    ],
    stones: [{ pos: new THREE.Vector3(30, 0, 0), taken: false }],
  });
  mod.updateMarker();
  assert.equal(element("marker-dist").textContent, "30 m");
});

test("a minimap with no notes getter still points at the stones", () => {
  const { mod } = buildMinimap({ stones: [{ pos: new THREE.Vector3(0, 0, -6), taken: false }] });
  mod.updateMarker();
  assert.equal(element("marker-dist").textContent, "6 m");
});

/* ------------------------------------------------------------------ */
/* 4. The first note hands the objective back to the stones            */
/* ------------------------------------------------------------------ */

function makeNotes(onFirstNote) {
  const scene = new THREE.Scene();
  const player = { x: 0, y: 1.6, z: 0 };
  const notes = createNotes(scene, {
    worldSeed: 4242,
    getPlayer: () => ({ translation: () => player }),
    burstAt: () => {},
    sfx: { pickup: () => {} },
    saveProgress: () => {},
    onFirstNote,
  });
  return { player, notes };
}

test("picking up the first note fires onFirstNote exactly once", () => {
  const seen = [];
  const { player, notes } = makeNotes((n) => seen.push(n.title));
  assert.equal(seen.length, 0, "fired before anything was picked up");

  const first = notes.noteItems[0];
  player.x = first.pos.x;
  player.z = first.pos.z;
  notes.updateNotes(0.016, 1);
  assert.equal(seen.length, 1, "the first note did not fire the callback");
  assert.equal(seen[0], first.title);

  const second = notes.noteItems[1];
  player.x = second.pos.x;
  player.z = second.pos.z;
  notes.updateNotes(0.016, 2);
  assert.equal(seen.length, 1, "the callback fired again on the second note");
});

test("the notes still work when nobody hands in an onFirstNote", () => {
  const { player, notes } = makeNotes(undefined);
  const first = notes.noteItems[0];
  player.x = first.pos.x;
  player.z = first.pos.z;
  assert.doesNotThrow(() => notes.updateNotes(0.016, 1));
  assert.equal(first.taken, true);
});

test("main.js hands the note pickup back to the stone objective", () => {
  assert.match(
    mainSrc,
    /onFirstNote:\s*\(\)\s*=>\s*setObjective\(FIRST_STEPS\.stones\)/,
    "main.js does not restore the stone objective after the first note"
  );
  assert.match(mainSrc, /getNotes:\s*\(\)\s*=>\s*noteItems/, "main.js does not give the marker the notes");
});

/* ------------------------------------------------------------------ */
/* 5. The help panel mentions Read mode                                */
/* ------------------------------------------------------------------ */

test("the help panel names Read mode, and where to find it", () => {
  const help = html.slice(html.indexOf('<div id="help"'), html.indexOf('<div id="panel"'));
  const row = help.match(/<div class="help-row"><kbd>Read the CV<\/kbd>([\s\S]*?)<\/div>/)?.[1] ?? "";
  assert.ok(row.length > 0, "no Read mode row in the help panel");
  assert.match(row, /start screen/i, "the row does not say where the button is");
  assert.match(row, /\?read/, "the row does not mention the ?read link");
});

test("the help panel explains the marker before it lists the keys", () => {
  const help = html.slice(html.indexOf('<div id="help"'), html.indexOf('<div id="panel"'));
  const lead = help.match(/<p class="help-lead">([\s\S]*?)<\/p>/)?.[1] ?? "";
  assert.match(lead, /marker/i, "the help lead does not explain the marker");
  assert.match(lead, /note/i, "the help lead does not mention the notes");
  assert.ok(lead.indexOf("marker") < lead.indexOf("stones"), "the first step should come first");
});
