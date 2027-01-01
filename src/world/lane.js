// ---------------------------------------------------------------------------
// Volume 2, district 1 — Lamplighter's Lane. Ring 3, wedge 4 (θ 180–225°,
// r 48–72): a flat pad cut into the hill, a 6-unit lane down its middle, the
// dead posts of the Snuffed Row, the Shadow Well rim, the Wicket Gate and the
// Lamplighter's Lamp.
//
// Everything here is authored geometry — the terrain cells are 3.8 units, far
// too coarse for a 6-unit lane. The colliders the district needs are returned
// as plain data and built by core/physics.js (rule 6): this module never
// touches Rapier.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import { LANE } from "../config.js";

export function createLane(scene, deps = {}) {
  const { terrainHeight } = deps;
  const PAD_Y = LANE.padY;
  const deg = Math.PI / 180;
  const hw = LANE.laneHalfWidth;

  const group = new THREE.Group();
  group.name = "lamplighters-lane";
  scene.add(group);

  const colliders = [];

  // the chapter's angle convention: θ is the bearing from +X, so
  // x = cos θ · r and z = sin θ · r — the same convention config.js states
  // and the one `bearingDeg()` in config.js measures back out.
  const polar = (r, d) => ({ x: Math.cos(d * deg) * r, z: Math.sin(d * deg) * r });

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x6b6660,
    roughness: 0.92,
    metalness: 0.02,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3a3a3e,
    roughness: 0.55,
    metalness: 0.7,
  });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x474340, roughness: 0.95 });
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x14110f, transparent: true, opacity: 0.94 });

  /* ------------------------------------------------------------------ */
  /* helpers                                                             */
  /* ------------------------------------------------------------------ */

  // a geometry's triangles as a Rapier trimesh, lifted to a world height
  function trimeshOf(geo, y) {
    const pos = geo.attributes.position;
    const vertices = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      vertices[i * 3] = pos.getX(i);
      vertices[i * 3 + 1] = pos.getY(i) + y;
      vertices[i * 3 + 2] = pos.getZ(i);
    }
    const index = geo.index;
    const indices = new Uint32Array(
      index ? index.array : Array.from({ length: pos.count }, (_, i) => i)
    );
    return { kind: "trimesh", vertices, indices };
  }

  // a box mesh plus the cuboid collider that matches it
  function box(w, h, d, mat, x, y, z, yaw = 0, solid = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    if (solid) colliders.push({ kind: "cuboid", hx: w / 2, hy: h / 2, hz: d / 2, x, y, z, yaw });
    return m;
  }

  /* ------------------------------------------------------------------ */
  /* the pad: a flat sector r 48–72, θ 180–225°                          */
  /* ------------------------------------------------------------------ */

  // RingGeometry measures its angles in the XY plane, and the rotateX below
  // turns (cos a, sin a) into (cos a, −sin a) in XZ — so the sector is swept
  // from −endDeg to −startDeg to land on θ 180–225° under x = cos θ, z = sin θ.
  const padGeo = new THREE.RingGeometry(
    LANE.innerR,
    LANE.outerR,
    24,
    1,
    -LANE.endDeg * deg,
    (LANE.endDeg - LANE.startDeg) * deg
  );
  padGeo.rotateX(-Math.PI / 2);
  const pad = new THREE.Mesh(padGeo, stoneMat);
  pad.position.y = PAD_Y;
  pad.receiveShadow = true;
  group.add(pad);
  colliders.push(trimeshOf(padGeo, PAD_Y));

  // the outer verge (r 70–72) with its 0.8-unit retaining wall
  {
    const vergeGeo = new THREE.RingGeometry(LANE.outerR - 2, LANE.outerR, 16, 1, -LANE.endDeg * deg, 45 * deg);
    vergeGeo.rotateX(-Math.PI / 2);
    const verge = new THREE.Mesh(vergeGeo, wallMat);
    verge.position.y = PAD_Y + 0.02;
    group.add(verge);

    const SEG = 6;
    for (let i = 0; i < SEG; i++) {
      const d0 = LANE.startDeg + (i / SEG) * 45;
      const d1 = LANE.startDeg + ((i + 1) / SEG) * 45;
      const a = polar(LANE.outerR - 0.3, d0);
      const b = polar(LANE.outerR - 0.3, d1);
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
      box(len, 0.8, 0.6, wallMat, (a.x + b.x) / 2, PAD_Y + 0.4, (a.z + b.z) / 2, yaw);
    }
  }

  // the inner skirt: a ramp from the ring road (r 46) up to the pad (r 48)
  {
    const d0 = LANE.gateDeg - 4;
    const d1 = LANE.gateDeg + 4;
    const a0 = polar(LANE.innerR - 2, d0);
    const a1 = polar(LANE.innerR - 2, d1);
    const b0 = polar(LANE.innerR, d0);
    const b1 = polar(LANE.innerR, d1);
    const y0 = (p) => (terrainHeight ? terrainHeight(p.x, p.z) : PAD_Y - 2);
    const verts = new Float32Array([
      a0.x, y0(a0), a0.z, a1.x, y0(a1), a1.z, b0.x, PAD_Y, b0.z, b1.x, PAD_Y, b1.z,
    ]);
    const idx = new Uint32Array([0, 2, 1, 1, 2, 3]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    const ramp = new THREE.Mesh(geo, stoneMat);
    ramp.receiveShadow = true;
    group.add(ramp);
    colliders.push({ kind: "trimesh", vertices: verts.slice(), indices: idx.slice() });
  }

  /* ------------------------------------------------------------------ */
  /* the lane spine: the chapter's waypoints W2…W8, r 50 → r 68          */
  /* ------------------------------------------------------------------ */

  const spine = LANE.spine.map(([r, d]) => polar(r, d));
  const cum = [0];
  for (let i = 1; i < spine.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(spine[i].x - spine[i - 1].x, spine[i].z - spine[i - 1].z));
  }
  const laneLength = cum[cum.length - 1];

  // the point and the unit direction at an arclength along the spine
  function at(s) {
    s = Math.max(0, Math.min(laneLength, s));
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const seg = cum[i] - cum[i - 1] || 1;
    const t = (s - cum[i - 1]) / seg;
    const a = spine[i - 1];
    const b = spine[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    return { x: a.x + dx * t, z: a.z + dz * t, dx: dx / len, dz: dz / len };
  }

  /* ---- the lane floor: a 6-unit ribbon, 22 segments ---- */
  {
    const SEGS = 22;
    const verts = [];
    const idx = [];
    for (let i = 0; i <= SEGS; i++) {
      const p = at((i / SEGS) * laneLength);
      const nx = p.dz;
      const nz = -p.dx;
      verts.push(
        p.x - nx * hw, PAD_Y + 0.02, p.z - nz * hw,
        p.x + nx * hw, PAD_Y + 0.02, p.z + nz * hw
      );
      if (i < SEGS) {
        const a = i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(verts), 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const floor = new THREE.Mesh(geo, stoneMat);
    floor.receiveShadow = true;
    group.add(floor);
    colliders.push({
      kind: "trimesh",
      vertices: new Float32Array(verts),
      indices: new Uint32Array(idx),
    });
  }

  /* ---- the building rows, left and right, and the 0.15 kerbs ---- */
  for (let i = 1; i < spine.length; i++) {
    const a = spine[i - 1];
    const b = spine[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const dx = (b.x - a.x) / len;
    const dz = (b.z - a.z) / len;
    const nx = dz;
    const nz = -dx;
    const mx = (a.x + b.x) / 2;
    const mz = (a.z + b.z) / 2;
    const yaw = Math.atan2(-dz, dx);

    for (const side of [-1, 1]) {
      const off = side * (hw + LANE.wallThickness / 2);
      box(
        len,
        LANE.wallHeight,
        LANE.wallThickness,
        wallMat,
        mx + nx * off,
        PAD_Y + LANE.wallHeight / 2,
        mz + nz * off,
        yaw
      );
      // a 0.15 kerb inside the floor, visual only — the walls do the blocking
      box(len, 0.15, 0.3, stoneMat, mx + nx * side * (hw - 0.15), PAD_Y + 0.1, mz + nz * side * (hw - 0.15), yaw, false);
    }
  }

  /* ------------------------------------------------------------------ */
  /* the Wicket Gate: r 48, θ 202.5°, 4.0 wide, 3.6 to the crown         */
  /* ------------------------------------------------------------------ */

  const gate = polar(LANE.innerR, LANE.gateDeg);
  {
    const rad = polar(1, LANE.gateDeg);
    // the gate's tangent, so the jambs stand either side of the lane mouth
    const tx = -rad.z;
    const tz = rad.x;
    const yaw = Math.atan2(-tz, tx);
    for (const side of [-1, 1]) {
      box(0.7, 3.6, 0.7, stoneMat, gate.x + tx * side * 2.0, PAD_Y + 1.8, gate.z + tz * side * 2.0, yaw);
    }
    box(4.7, 0.5, 0.7, stoneMat, gate.x, PAD_Y + 3.35, gate.z, yaw);
    // the empty iron bracket — no lamp in it, which is the point
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.2), ironMat);
    bracket.position.set(gate.x, PAD_Y + 2.9, gate.z);
    group.add(bracket);
  }

  /* ------------------------------------------------------------------ */
  /* the Snuffed Row: nine dead posts along the lane                     */
  /* ------------------------------------------------------------------ */

  const posts = [];
  {
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 1.6, 6);
    const cageGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.5, 8, 1, true);
    for (let i = 0; i < LANE.postCount; i++) {
      const s = ((i + 0.6) / LANE.postCount) * laneLength;
      const p = at(s);
      const nx = p.dz;
      const nz = -p.dx;
      const side = i % 2 === 0 ? -1 : 1;
      const off = side * LANE.postOffset;
      const x = p.x + nx * off;
      const z = p.z + nz * off;

      const pole = new THREE.Mesh(poleGeo, ironMat);
      pole.position.set(x, PAD_Y + 0.8, z);
      pole.castShadow = true;
      group.add(pole);

      const cage = new THREE.Mesh(cageGeo, ironMat);
      cage.position.set(x, PAD_Y + 1.85, z);
      group.add(cage);

      colliders.push({ kind: "cylinder", radius: 0.18, halfHeight: 1.6, x, y: PAD_Y + 1.6, z });
      posts.push({ x, z, side, notch: i + 1 });
    }
  }

  /* ------------------------------------------------------------------ */
  /* the Shadow Well: a sunken circle beside the lane at r 62, θ 206°     */
  /* ------------------------------------------------------------------ */

  const wellCentre = polar(LANE.wellR, LANE.wellDeg);
  const well = { x: wellCentre.x, z: wellCentre.z };
  {
    // it sits just off the spine so the lane can pass its rim rather than
    // drop into it
    const p = at(cum[4]);
    const nx = p.dz;
    const nz = -p.dx;
    well.x = p.x - nx * LANE.wellOffset;
    well.z = p.z - nz * LANE.wellOffset;

    const pit = new THREE.Mesh(new THREE.CircleGeometry(3.5, 16), darkMat);
    pit.rotation.x = -Math.PI / 2;
    pit.position.set(well.x, PAD_Y - 1.55, well.z);
    group.add(pit);

    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(3.5, 3.5, 1.6, 16, 1, true),
      stoneMat
    );
    wall.position.set(well.x, PAD_Y - 0.8, well.z);
    wall.material.side = THREE.DoubleSide;
    group.add(wall);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rx = Math.cos(a) * 3.5;
      const rz = Math.sin(a) * 3.5;
      box(2.9, 0.4, 0.5, stoneMat, well.x + rx, PAD_Y + 0.2, well.z + rz, -a + Math.PI / 2);
    }
  }

  /* ------------------------------------------------------------------ */
  /* the landmark: the Lamplighter's Lamp at r 68, θ 210° — 6.0 u tall   */
  /* ------------------------------------------------------------------ */

  const landmark = polar(LANE.landmarkR, LANE.landmarkDeg);
  {
    const { x, z } = landmark;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 1.8), stoneMat);
    plinth.position.set(x, PAD_Y + 0.45, z);
    plinth.castShadow = true;
    group.add(plinth);
    colliders.push({ kind: "cuboid", hx: 0.9, hy: 0.45, hz: 0.9, x, y: PAD_Y + 0.45, z, yaw: 0 });

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 2.5, 8), ironMat);
    post.position.set(x, PAD_Y + 2.15, z);
    post.castShadow = true;
    group.add(post);
    colliders.push({ kind: "cylinder", radius: 0.18, halfHeight: 2.2, x, y: PAD_Y + 2.2, z });

    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 1.8, 12, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x14110f,
        roughness: 0.35,
        metalness: 0.2,
        emissive: new THREE.Color(0xffb65c),
        emissiveIntensity: 0,
        side: THREE.DoubleSide,
      })
    );
    glass.position.set(x, PAD_Y + 4.3, z);
    group.add(glass);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.6, 12), ironMat);
    cap.position.set(x, PAD_Y + 5.5, z);
    cap.castShadow = true;
    group.add(cap);
  }

  /* ------------------------------------------------------------------ */
  /* the wick fonts: three oil basins along the lane                     */
  /* ------------------------------------------------------------------ */

  const fonts = [];
  {
    const basinMat = new THREE.MeshStandardMaterial({
      color: 0x1b1712,
      roughness: 0.35,
      metalness: 0.5,
    });
    const rimMat = stoneMat;
    const basinGeo = new THREE.CylinderGeometry(0.5, 0.42, 0.3, 10);
    const rimGeo = new THREE.TorusGeometry(0.52, 0.09, 6, 12);
    for (let i = 0; i < LANE.fontStations.length; i++) {
      const p = at(LANE.fontStations[i] * laneLength);
      const nx = p.dz;
      const nz = -p.dx;
      // each font sits midway between two posts, on the side `fontSides`
      // names, so a font and a post never share a spot
      const side = LANE.fontSides[i];
      const x = p.x + nx * side * LANE.fontOffset;
      const z = p.z + nz * side * LANE.fontOffset;

      const basin = new THREE.Mesh(basinGeo, basinMat);
      basin.position.set(x, PAD_Y + 0.15, z);
      basin.castShadow = true;
      group.add(basin);

      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(x, PAD_Y + 0.32, z);
      group.add(rim);

      colliders.push({ kind: "cylinder", radius: 0.5, halfHeight: 0.16, x, y: PAD_Y + 0.16, z });
      fonts.push({ x, z, notch: i + 1 });
    }
  }

  /* ------------------------------------------------------------------ */
  /* the shadow volume seeds — 4 of the chapter's 9, along the lane      */
  /* ------------------------------------------------------------------ */

  const volumes = [];
  for (const f of LANE.volumeStations) {
    const p = at(f * laneLength);
    // the front advances back down the lane, toward the gate and the player
    const dx = gate.x - p.x;
    const dz = gate.z - p.z;
    const len = Math.hypot(dx, dz) || 1;
    volumes.push({ x: p.x, z: p.z, dx: dx / len, dz: dz / len });
  }

  return {
    group,
    padY: PAD_Y,
    spine,
    laneLength,
    posts,
    fonts,
    landmark: { x: landmark.x, z: landmark.z },
    gate,
    well,
    volumes,
    colliders,
  };
}
