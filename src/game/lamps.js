// ---------------------------------------------------------------------------
// Lamps you can plant to light a dark corner: three of them, placed where you
// stand. createLamps(scene, deps) keeps the count and the placed list, and
// writes the spots into the save store so the lamps are still standing after a
// reload.
// ---------------------------------------------------------------------------

import * as THREE from "three";

export function createLamps(scene, deps) {
  const { state, getPlayer, terrainHeight, addLightPool, sfx, save } = deps;

  /* ------------------------------------------------------------------ */
  /* Lamps you can plant to light a dark corner                          */
  /* ------------------------------------------------------------------ */

  const MAX_LAMPS = 3;

  let lampsLeft = MAX_LAMPS;
  const placedLamps = [];
  const lampStatEl = document.getElementById("stat-lamps");

  // build one lamp post at a world spot — the mesh, the point light and the
  // pool on the ground. Used both for a fresh planting and for a restore.
  function buildLamp(x, z) {
    const y = terrainHeight(x, z);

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
        emissive: new THREE.Color(0xffd9a0),
        emissiveIntensity: 3,
      })
    );
    bulb.position.y = 2.0;
    g.add(bulb);

    g.position.set(x, y, z);
    scene.add(g);

    const light = new THREE.PointLight(0xffd9a0, 24, 20, 2);
    light.position.set(x, y + 2, z);
    scene.add(light);

    addLightPool(x, z, 0xffd9a0, 7, 0.3);

    placedLamps.push({ x, z, g, light });
  }

  function writeCounter() {
    if (lampStatEl) lampStatEl.textContent = String(lampsLeft);
  }

  function persist() {
    if (!save) return;
    save.patch({ lamps: placedLamps.map((l) => ({ x: l.x, z: l.z })) });
  }

  // the lamps you planted before the reload are still standing
  if (save && Array.isArray(save.data.lamps)) {
    for (const l of save.data.lamps.slice(0, MAX_LAMPS)) buildLamp(l.x, l.z);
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

    lampsLeft -= 1;
    writeCounter();

    buildLamp(pt.x, pt.z);
    persist();
    sfx.pickup();
  }

  return { placeLamp, placedLamps };
}
