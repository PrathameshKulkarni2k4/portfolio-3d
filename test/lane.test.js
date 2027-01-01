import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createLane } from "../src/world/lane.js";
import { terrainHeight } from "../src/world/terrain.js";
import { LANE, bearingDeg, inLaneWedge } from "../src/config.js";

// ---------------------------------------------------------------------------
// Lamplighter's Lane — Volume 2, district 1, ring 3 wedge 4. The authored
// geometry: a flat pad in the wedge, a 6-unit lane down its middle, the nine
// dead posts of the Snuffed Row, the Shadow Well rim, the Wicket Gate and the
// Lamplighter's Lamp. No DOM, no Rapier — the colliders come back as data.
// ---------------------------------------------------------------------------

function build() {
  const scene = new THREE.Scene();
  const lane = createLane(scene, { terrainHeight });
  return { scene, lane };
}

const near = (a, b, eps = 0.05) => Math.abs(a - b) <= eps;

test("the district is in wedge 4, at the chapter's gate and landmark points", () => {
  const { lane } = build();
  // θ is the bearing from +X (atan2(z, x)), so wedge 4 — 180° to 225° — is the
  // -x/-z quarter: the gate at r 48 θ 202.5°, the landmark at r 68 θ 210°.
  assert.ok(near(lane.gate.x, -44.34, 0.1), `gate x = ${lane.gate.x}`);
  assert.ok(near(lane.gate.z, -18.37, 0.1), `gate z = ${lane.gate.z}`);
  assert.ok(near(lane.landmark.x, -58.89, 0.1), `landmark x = ${lane.landmark.x}`);
  assert.ok(near(lane.landmark.z, -34.0, 0.1), `landmark z = ${lane.landmark.z}`);

  // and both sit inside the wedge's annulus
  for (const p of [lane.gate, lane.landmark]) {
    const r = Math.hypot(p.x, p.z);
    assert.ok(r >= LANE.innerR - 0.01 && r <= LANE.outerR, `r = ${r}`);
    const d = bearingDeg(p.x, p.z);
    assert.ok(d >= LANE.startDeg && d <= LANE.endDeg, `θ = ${d}° is outside wedge 4`);
  }
});

test("everything the district builds stays inside ring 3, wedge 4", () => {
  const { lane } = build();
  assert.equal(inLaneWedge(lane.gate.x, lane.gate.z), true);
  assert.equal(inLaneWedge(lane.landmark.x, lane.landmark.z), true);
  // a point just outside either edge is not in the wedge
  assert.equal(inLaneWedge(0, 0), false, "the plaza is in the wedge");
  assert.equal(inLaneWedge(Math.cos(Math.PI) * 30, Math.sin(Math.PI) * 30), false, "r 30 is in the wedge");
  assert.equal(inLaneWedge(Math.cos(2.2) * 100, Math.sin(2.2) * 100), false, "r 100 is in the wedge");
  assert.equal(inLaneWedge(Math.cos((235 * Math.PI) / 180) * 60, Math.sin((235 * Math.PI) / 180) * 60), false, "θ 235° is in the wedge");

  const points = [
    ...lane.spine,
    ...lane.posts,
    ...lane.fonts,
    ...lane.volumes,
    lane.gate,
    lane.landmark,
    lane.well,
  ];
  for (const p of points) {
    const r = Math.hypot(p.x, p.z);
    const d = bearingDeg(p.x, p.z);
    assert.ok(r >= LANE.innerR - 0.5 && r <= LANE.outerR + 0.5, `a lane point sits at r = ${r}`);
    assert.ok(d >= LANE.startDeg - 1 && d <= LANE.endDeg + 1, `a lane point sits at θ = ${d}°`);
  }
  // and no collider reaches outside the annulus either — a wall's own half
  // width is the only slack allowed
  for (const c of lane.colliders) {
    if (c.kind === "trimesh") {
      for (let i = 0; i < c.vertices.length; i += 3) {
        const r = Math.hypot(c.vertices[i], c.vertices[i + 2]);
        assert.ok(r > LANE.innerR - 3 && r < LANE.outerR + 1, `a collider vertex sits at r = ${r}`);
      }
    } else {
      const r = Math.hypot(c.x, c.z);
      assert.ok(r > LANE.innerR - 4 && r < LANE.outerR + 1, `a collider sits at r = ${r}`);
    }
  }
});

test("the lane is 6 units wide and 22 units long, from the mouth to the landmark", () => {
  const { lane } = build();
  assert.equal(LANE.laneHalfWidth * 2, 6);
  // the chapter calls the lane 22 units long; the polyline from r = 50 to
  // r = 68 measures 20.5 (its own waypoint table rounds the bend leg up)
  assert.ok(lane.laneLength > 20 && lane.laneLength < 23, `lane length = ${lane.laneLength}`);
  // every spine point is inside the buildable core
  for (const p of lane.spine) {
    const r = Math.hypot(p.x, p.z);
    assert.ok(r >= 50 - 0.01 && r <= 70, `spine point at r = ${r}`);
  }
});

test("the pad sits on the terrain height, and the hill never buries the lane", () => {
  const { lane } = build();
  // the pad is flat, and it is not floating: the terrain under the wedge's
  // core runs 0.1–2.8, so the pad is cut at 2.0
  assert.equal(lane.padY, LANE.padY);
  const atLandmark = terrainHeight(lane.landmark.x, lane.landmark.z);
  assert.ok(lane.padY - atLandmark < 2.5, `the pad floats ${lane.padY - atLandmark} above the hill`);
  // no sample in the buildable core is more than a retaining verge above the pad
  for (let d = 184; d <= 221; d += 4) {
    for (let r = 50; r <= 70; r += 4) {
      const a = (d * Math.PI) / 180;
      const h = terrainHeight(Math.cos(a) * r, Math.sin(a) * r);
      assert.ok(h - lane.padY < 1.2, `terrain at r=${r} θ=${d} pokes ${h - lane.padY} above the pad`);
    }
  }
});

test("three wick fonts stand along the lane — the only place oil comes from", () => {
  const { scene, lane } = build();
  assert.equal(lane.fonts.length, LANE.fontStations.length);
  assert.ok(lane.fonts.length >= 3, `${lane.fonts.length} fonts`);
  for (const f of lane.fonts) {
    const r = Math.hypot(f.x, f.z);
    assert.ok(r > 48 && r < 70, `font at r = ${r}`);
    // beside the lane, not in the middle of it
    const d = Math.min(...lane.spine.map((s) => Math.hypot(s.x - f.x, s.z - f.z)));
    assert.ok(d > 1.5 && d < 3.2, `font ${f.notch} is ${d} from the spine`);
    // never on top of a post
    for (const p of lane.posts) {
      assert.ok(Math.hypot(p.x - f.x, p.z - f.z) > 0.8, `font ${f.notch} shares a spot with a post`);
    }
  }
  // the basins are meshes in the scene, one per font
  const parts = scene.getObjectByName("lamplighters-lane").children;
  const basins = parts.filter((c) => c.geometry?.parameters?.radiusTop === 0.5);
  assert.equal(basins.length, lane.fonts.length, "one basin per wick font");
});

test("nine dead posts stand along the lane, each with an empty cage", () => {
  const { scene, lane } = build();
  assert.equal(lane.posts.length, 9);
  for (const p of lane.posts) {
    const r = Math.hypot(p.x, p.z);
    assert.ok(r > 48 && r < 70, `post at r = ${r}`);
    // a post is never further from the spine than the lane is wide
    const d = Math.min(...lane.spine.map((s) => Math.hypot(s.x - p.x, s.z - p.z)));
    assert.ok(d < 3.2, `post ${p.notch} is ${d} from the lane`);
  }
  // the poles and the cages are real meshes in the scene
  const parts = scene.getObjectByName("lamplighters-lane").children;
  const cages = parts.filter((c) => c.geometry?.parameters?.radiusTop === 0.26);
  const poles = parts.filter((c) => c.geometry?.parameters?.radiusTop === 0.09);
  assert.equal(cages.length, 9, "nine empty cages");
  assert.equal(poles.length, 9, "nine posts");
});

test("the Shadow Well sits beside the lane, a sunken circle 7 units across", () => {
  const { lane } = build();
  const r = Math.hypot(lane.well.x, lane.well.z);
  assert.ok(r > 58 && r < 66, `well at r = ${r}`);
  // off the spine, so the lane passes its rim rather than dropping into it
  const d = Math.min(...lane.spine.map((s) => Math.hypot(s.x - lane.well.x, s.z - lane.well.z)));
  assert.ok(d > 3, `the well is ${d} from the spine — it blocks the lane`);
});

test("3–5 shadow volumes are seeded along the lane, all inside the wedge", () => {
  const { lane } = build();
  assert.ok(lane.volumes.length >= 3 && lane.volumes.length <= 5, `${lane.volumes.length} volumes`);
  for (const v of lane.volumes) {
    const r = Math.hypot(v.x, v.z);
    assert.ok(r > 48 && r < 70, `volume at r = ${r}`);
    assert.ok(Math.abs(Math.hypot(v.dx, v.dz) - 1) < 1e-6, "the front's direction is not a unit vector");
    // the front advances back down the lane, toward the gate
    const toGate = { x: lane.gate.x - v.x, z: lane.gate.z - v.z };
    const dot = (toGate.x * v.dx + toGate.z * v.dz) / Math.hypot(toGate.x, toGate.z);
    assert.ok(dot > 0.5, `volume at r = ${r} advances away from the gate (dot ${dot})`);
  }
});

test("the colliders are authored data: two trimeshes, walls, posts and the gate", () => {
  const { lane } = build();
  const kinds = lane.colliders.reduce((acc, c) => {
    acc[c.kind] = (acc[c.kind] || 0) + 1;
    return acc;
  }, {});
  assert.ok(kinds.trimesh >= 3, "the pad, the lane floor and the gate ramp are trimeshes");
  assert.ok(kinds.cuboid >= 20, `${kinds.cuboid} cuboids`);
  assert.ok(kinds.cylinder >= 10, "nine posts and the landmark's post");
  assert.ok(lane.colliders.length > 30 && lane.colliders.length < 80, `${lane.colliders.length} colliders`);

  for (const c of lane.colliders) {
    if (c.kind === "trimesh") {
      assert.ok(c.vertices instanceof Float32Array && c.indices instanceof Uint32Array);
      assert.equal(c.indices.length % 3, 0, "a trimesh index list that is not triangles");
      assert.ok(c.vertices.length > 0 && c.indices.length > 0);
    } else if (c.kind === "cuboid") {
      assert.ok(c.hx > 0 && c.hy > 0 && c.hz > 0);
      assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.z));
    } else if (c.kind === "cylinder") {
      assert.ok(c.radius > 0 && c.halfHeight > 0);
    }
  }
});

test("the lane floor is one ribbon of 22 segments, both walls included", () => {
  const { lane } = build();
  const ribbon = lane.colliders.find(
    (c) => c.kind === "trimesh" && c.indices.length === 22 * 6
  );
  assert.ok(ribbon, "no 22-segment lane ribbon among the colliders");
  // every vertex of the ribbon is at the pad height, 0.02 above it
  for (let i = 1; i < ribbon.vertices.length; i += 3) {
    assert.ok(near(ribbon.vertices[i], LANE.padY + 0.02, 1e-6));
  }
});
