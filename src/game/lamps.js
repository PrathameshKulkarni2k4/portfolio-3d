// ---------------------------------------------------------------------------
// Lamps you can plant to light a dark corner: three of them, placed where you
// stand. createLamps(scene, deps) keeps the count and the placed list, and
// writes the spots into the save store so the lamps are still standing after a
// reload.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import { pointLightAllowed } from "../core/quality.js";

export function createLamps(scene, deps) {
  const { state, getPlayer, terrainHeight, addLightPool, sfx, save } = deps;

  /* ------------------------------------------------------------------ */
  /* Lamps you can plant to light a dark corner                          */
  /* ------------------------------------------------------------------ */

  const MAX_LAMPS = 3;

  // The ground slab in core/physics.js is a 120 × 120 half-extent cuboid, so
  // beyond r = 120 there is nothing to stand on: a lamp planted out there hangs
  // in the air over the void, and one restored from an old save at, say,
  // x = 1e6 would be built kilometres away. Refuse both.
  const PLANT_RADIUS = 120;

  let lampsLeft = MAX_LAMPS;
  const placedLamps = [];
  // lamps that burn out on their own (Lamplighter's Lane) live in their own
  // list: they are not carried, not counted and not saved
  const timedLamps = [];
  const lampStatEl = document.getElementById("stat-lamps");

  // the last 8 s of a burn: the glass dims from 2.4 to 0.3 and the light falls
  // with it, then the lamp goes dark
  const DIM_TIME = 8;
  const FULL_EMISSIVE = 2.4;
  const LOW_EMISSIVE = 0.3;

  // build one lamp post at a world spot — the mesh, the point light and the
  // pool on the ground. Used for a fresh planting, for a restore, and (with a
  // `burn`) for a lamp the Wick Rule will put out on its own.
  //   opts.y         sit the lamp on this height instead of the terrain
  //   opts.burn      seconds it burns before going dark (0 = forever)
  //   opts.track     false → a timed lamp, not one of the three you carry
  //   opts.color / intensity / distance  the point light's own values
  function buildLamp(x, z, opts = {}) {
    const y = opts.y ?? terrainHeight(x, z);
    const color = opts.color ?? 0xffd9a0;
    const intensity = opts.intensity ?? 24;
    const distance = opts.distance ?? 20;
    const burn = opts.burn || 0;

    const g = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.1, 1.9, 8),
      new THREE.MeshStandardMaterial({ color: 0x0b1510, roughness: 0.6, metalness: 0.7 })
    );
    pole.position.y = 0.95;
    g.add(pole);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(color),
        emissiveIntensity: burn ? FULL_EMISSIVE : 3,
      })
    );
    bulb.position.y = 2.0;
    g.add(bulb);

    g.position.set(x, y, z);
    scene.add(g);

    const light = new THREE.PointLight(color, intensity, distance, 2);
    light.position.set(x, y + 2, z);
    // a planted lamp is a decorative point light: the mobile tier skips it and
    // leaves the glowing bulb and the pool on the ground to carry the look
    light.userData.pointLightRole = "player-lamp";
    light.visible = pointLightAllowed("player-lamp");
    scene.add(light);

    addLightPool(x, z, color, 7, 0.3);

    const rec = {
      x,
      z,
      g,
      light,
      bulb,
      baseIntensity: intensity,
      burn,
      burnLeft: burn,
      lit: true,
    };
    if (opts.track === false) timedLamps.push(rec);
    else placedLamps.push(rec);
    return rec;
  }

  // burn the timed lamps down: dim over the last 8 s, then go dark
  function updateLamps(dt) {
    for (const l of timedLamps) {
      if (!l.lit) continue;
      l.burnLeft -= dt;
      if (l.burnLeft <= 0) {
        l.burnLeft = 0;
        l.lit = false;
        l.light.intensity = 0;
        l.bulb.material.emissiveIntensity = 0;
        continue;
      }
      const k = l.burnLeft < DIM_TIME ? l.burnLeft / DIM_TIME : 1;
      l.bulb.material.emissiveIntensity = LOW_EMISSIVE + (FULL_EMISSIVE - LOW_EMISSIVE) * k;
      l.light.intensity = l.baseIntensity * k;
    }
  }

  // every timed lamp out at once — the district's snuff
  function extinguishAll() {
    for (const l of timedLamps) {
      l.lit = false;
      l.burnLeft = 0;
      l.light.intensity = 0;
      l.bulb.material.emissiveIntensity = 0;
    }
  }

  function writeCounter() {
    if (lampStatEl) lampStatEl.textContent = String(lampsLeft);
  }

  function inBounds(x, z) {
    return Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x, z) <= PLANT_RADIUS;
  }

  function persist() {
    if (!save) return;
    save.patch({ lamps: placedLamps.map((l) => ({ x: l.x, z: l.z })) });
  }

  // the lamps you planted before the reload are still standing
  if (save && Array.isArray(save.data.lamps)) {
    for (const l of save.data.lamps.slice(0, MAX_LAMPS)) {
      // a save from before the bound existed (or a hand-edited one) can hold a
      // spot out in the void — restore only what is on the slab
      if (!inBounds(l.x, l.z)) continue;
      buildLamp(l.x, l.z);
    }
    lampsLeft = Math.max(0, MAX_LAMPS - placedLamps.length);
    // a fresh profile leaves the counter untouched until the first planting
    if (placedLamps.length > 0) writeCounter();
  }

  function placeLamp() {
    if (lampsLeft <= 0 || state.driving) return;
    const pt = getPlayer().translation();

    // don't stack two on the same spot
    for (const l of placedLamps) {
      if (Math.hypot(l.x - pt.x, l.z - pt.z) < 3) return;
    }

    // nowhere to stand means nowhere to plant: refuse before the counter is spent
    if (!inBounds(pt.x, pt.z)) return;

    lampsLeft -= 1;
    writeCounter();

    buildLamp(pt.x, pt.z);
    persist();
    sfx.pickup();
  }

  return { placeLamp, placedLamps, buildLamp, updateLamps, extinguishAll };
}
