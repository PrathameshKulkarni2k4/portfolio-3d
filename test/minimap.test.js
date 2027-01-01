import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

// ---------------------------------------------------------------------------
// The minimap. A 2d canvas context that records every call is enough: the
// module draws with clearRect/fillRect/arc/fillText, and the assertions count
// what it drew. The player, the car, the stones and the sentinel come in as
// getters, so the test decides where everything is.
// ---------------------------------------------------------------------------

const drawn = { clear: 0, rects: [], arcs: [], labels: [], fills: 0, saves: 0 };

const ctx = {
  fillStyle: null,
  font: null,
  textAlign: null,
  textBaseline: null,
  globalAlpha: 1,
  clearRect: () => void drawn.clear++,
  fillRect: (...a) => void drawn.rects.push(a),
  beginPath: () => {},
  arc: (...a) => void drawn.arcs.push(a),
  fill: () => void drawn.fills++,
  fillText: (...a) => void drawn.labels.push(a),
  save: () => void drawn.saves++,
  restore: () => {},
  translate: () => {},
  rotate: () => {},
  moveTo: () => {},
  lineTo: () => {},
  closePath: () => {},
};

function stubEl(id, extra = {}) {
  const classes = new Set();
  return {
    id,
    textContent: "",
    style: {},
    width: 0,
    height: 0,
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
    },
    ...extra,
  };
}

const mm = stubEl("minimap", {
  getContext: () => ctx,
  getBoundingClientRect: () => ({ width: 150, height: 150 }),
});
const markerEl = stubEl("marker");
const markerArrow = stubEl("marker-arrow");
const markerDist = stubEl("marker-dist");
const elements = new Map([
  ["minimap", mm],
  ["marker", markerEl],
  ["marker-arrow", markerArrow],
  ["marker-dist", markerDist],
]);

globalThis.document = { getElementById: (id) => elements.get(id) ?? null };
globalThis.window = { devicePixelRatio: 3, innerWidth: 1200, innerHeight: 800 };

const { createMinimap } = await import("../src/ui/minimap.js");
const { createState } = await import("../src/game/state.js");
const { STATIONS } = await import("../src/config.js");

function build(over = {}) {
  const state = createState();
  const camera = new THREE.PerspectiveCamera(70, 1.5, 0.1, 400);
  camera.position.set(0, 1.7, 12);
  camera.lookAt(0, 1.7, 0);
  camera.updateMatrixWorld();

  const player = { x: 0, y: 1.1, z: 0 };
  const carPos = { x: 0, y: 0, z: 10 };
  const sentinel = { position: new THREE.Vector3(4, 0, 0) };
  const mod = createMinimap({
    state,
    camera,
    STATIONS,
    getBuildings: () => over.buildings ?? [],
    getStones: () => over.stones ?? [{ pos: new THREE.Vector3(3, 0, 0), taken: false }],
    getSentinel: () => sentinel,
    isSentinelActive: () => !!over.sentinelActive,
    getPlayer: () => ({ translation: () => player }),
    getCarBody: () => ({ translation: () => carPos }),
    getLane: () => over.lane ?? null,
  });
  return { mod, state, camera, player, carPos, sentinel };
}

function reset() {
  drawn.clear = 0;
  drawn.rects = [];
  drawn.arcs = [];
  drawn.labels = [];
  drawn.fills = 0;
  drawn.saves = 0;
}

test("the minimap is sized from its css box, with the pixel ratio capped at 2", () => {
  const { mod } = build();
  assert.equal(window.devicePixelRatio, 3);
  assert.equal(mod.mm.width, 300, "150 css px x 2, not x 3");
  assert.equal(mod.mm.height, 300);
  assert.equal(mod.MM_RANGE, 42);
});

test("drawMinimap clears the canvas and paints the background", () => {
  reset();
  const { mod } = build();
  mod.drawMinimap();
  assert.equal(drawn.clear, 1);
  assert.equal(drawn.rects.length, 2, "the background plus the car while on foot");
  assert.deepEqual(drawn.rects[0], [0, 0, 300, 300]);
});

test("every station is drawn, labelled, and clamped to the rim when out of range", () => {
  reset();
  const { mod } = build();
  mod.drawMinimap();
  const stationArcs = drawn.arcs.slice(0, STATIONS.length);
  assert.equal(stationArcs.length, STATIONS.length);
  for (const a of stationArcs) {
    assert.equal(a[4], Math.PI * 2, "a full circle");
  }
  // the two stations at x = +-11, z = -7 and +9 are inside a 42-unit range
  assert.ok(drawn.labels.length >= 1, "labels are drawn for the near stations");
});

test("while driving the map centres on the car and draws no car dot", () => {
  reset();
  const { mod, state } = build();
  state.driving = true;
  state.carYaw = 0.5;
  mod.drawMinimap();
  assert.equal(drawn.rects.length, 1, "background only — no car dot while driving");
  assert.equal(drawn.clear, 1);
  assert.equal(drawn.saves, 1, "the heading arrow is still drawn");
});

test("the stones are drawn as dots and a taken stone is skipped", () => {
  reset();
  const { mod } = build({
    stones: [
      { pos: new THREE.Vector3(3, 0, 0), taken: false },
      { pos: new THREE.Vector3(-3, 0, 0), taken: true },
    ],
  });
  mod.drawMinimap();
  assert.equal(drawn.arcs.length, STATIONS.length + 1, "one stone dot, not two");
});

test("the sentinel is drawn in red when it is active", () => {
  reset();
  const { mod } = build({ sentinelActive: true });
  mod.drawMinimap();
  assert.equal(drawn.arcs.length, STATIONS.length + 2, "stones plus the sentinel");
});

test("the marker hides when there is nothing to point at", () => {
  const { mod } = build({ stones: [] });
  mod.updateMarker();
  assert.equal(markerEl.classList.contains("hidden"), true);
  assert.equal(markerEl.classList.contains("onscreen"), false);
});

test("the marker points at the nearest stone and prints the distance", () => {
  const { mod } = build({
    stones: [
      { pos: new THREE.Vector3(20, 0, 0), taken: false },
      { pos: new THREE.Vector3(0, 0, -6), taken: false },
    ],
  });
  mod.updateMarker();
  assert.equal(markerEl.classList.contains("hidden"), false);
  assert.equal(markerDist.textContent, "6 m");
  assert.equal(markerEl.classList.contains("onscreen"), true);
  assert.match(markerEl.style.transform, /^translate\(/);
  assert.equal(markerArrow.style.transform, "rotate(0deg)");
});

test("the marker prefers the sentinel while the sentinel is active", () => {
  const { mod, sentinel } = build({
    stones: [{ pos: new THREE.Vector3(1, 0, 0), taken: false }],
    sentinelActive: true,
  });
  mod.updateMarker();
  assert.equal(markerDist.textContent, `${Math.round(Math.hypot(sentinel.position.x, sentinel.position.z))} m`);
});

test("a target behind the camera sends the marker to the edge of the screen", () => {
  const { mod, camera } = build();
  camera.lookAt(0, 1.7, 100); // look away from the stone at (3, 0, 0)
  camera.updateMatrixWorld();
  mod.updateMarker();
  assert.equal(markerEl.classList.contains("onscreen"), false);
  assert.match(markerArrow.style.transform, /^rotate\(/);
  assert.match(markerEl.style.transform, /^translate\(/);
});

test("Lamplighter's Lane is drawn clamped to the rim with its name", () => {
  reset();
  const { mod } = build({ lane: { gate: { x: -44.34, z: -18.37 } } });
  mod.drawMinimap();
  // the one stone plus the lane's dot, on top of the four stations
  assert.equal(drawn.arcs.length, STATIONS.length + 2, "the lane dot is missing from the map");
  const dot = drawn.arcs[drawn.arcs.length - 1];
  // clamped: the dot sits on the rim of the map, not off its edge
  const dist = Math.hypot(dot[0] - 150, dot[1] - 150);
  assert.ok(dist <= 150 - 300 * 0.09 + 0.01, `the lane dot is ${dist} from the centre`);
  assert.ok(
    drawn.labels.some((l) => l[0] === "LANE"),
    "the lane is drawn with no name"
  );
});

test("with no lane wired in, the map draws as before", () => {
  reset();
  const { mod } = build();
  mod.drawMinimap();
  assert.equal(drawn.arcs.length, STATIONS.length + 1, "only the stations and the stone");
  assert.equal(drawn.labels.some((l) => l[0] === "LANE"), false);
});
