// ---------------------------------------------------------------------------
// Lamps you can plant to light a dark corner: three of them, placed where you
// stand. createLamps(scene, deps) keeps the count and the placed list.
// ---------------------------------------------------------------------------

import * as THREE from "three";

export function createLamps(scene, deps) {
  const { state, getPlayer, terrainHeight, addLightPool, sfx } = deps;

  /* ------------------------------------------------------------------ */
  /* Lamps you can plant to light a dark corner                          */
  /* ------------------------------------------------------------------ */

  let lampsLeft = 3;
  const placedLamps = [];
  const lampStatEl = document.getElementById("stat-lamps");

  function placeLamp() {
    if (lampsLeft <= 0 || state.driving) return;
    const pt = getPlayer().translation();

    // don't stack two on the same spot
    for (const l of placedLamps) {
      if (Math.hypot(l.x - pt.x, l.z - pt.z) < 3) return;
    }

    lampsLeft -= 1;
    if (lampStatEl) lampStatEl.textContent = String(lampsLeft);

    const x = pt.x;
    const z = pt.z;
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
    sfx.pickup();
  }

  return { placeLamp, placedLamps };
}
