// ---------------------------------------------------------------------------
// The contact shadow under the hero and the dust motes drifting round the
// camera. Both are cheap billboards; the dust wraps around the player so the
// cloud always surrounds you.
// ---------------------------------------------------------------------------

import * as THREE from "three";

export function createDust(scene, deps = {}) {
  const { getPlayer, addLightPool } = deps;

  const blobTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(0,0,0,0.6)");
    g.addColorStop(0.55, "rgba(0,0,0,0.28)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();

  // a pool of light on the ground in front of the hero while the torch is lit
  const torchPool = addLightPool ? addLightPool(0, 0, 0xffd9a0, 8, 0) : null;
  if (torchPool) torchPool.visible = false;

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 1.7),
    new THREE.MeshBasicMaterial({
      map: blobTex,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.06;
  contactShadow.renderOrder = 1;
  scene.add(contactShadow);

  const DUST_COUNT = 320;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(DUST_COUNT * 3);
  for (let i = 0; i < DUST_COUNT; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 60;
    dustPos[i * 3 + 1] = Math.random() * 14;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 60;
  }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: 0xffe6c0,
      size: 0.09,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    })
  );
  scene.add(dust);

  function driftDust(dt, t) {
    const arr = dustGeo.attributes.position.array;
    const p = getPlayer().translation();
    for (let i = 0; i < DUST_COUNT; i++) {
      let x = arr[i * 3];
      let y = arr[i * 3 + 1];
      let z = arr[i * 3 + 2];
      y += 0.12 * dt;
      x += Math.sin(t * 0.3 + i) * 0.05 * dt;
      if (y > 14) y = 0;
      if (x - p.x > 30) x -= 60;
      else if (p.x - x > 30) x += 60;
      if (z - p.z > 30) z -= 60;
      else if (p.z - z > 30) z += 60;
      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;
    }
    dustGeo.attributes.position.needsUpdate = true;
  }

  return { blobTex, torchPool, contactShadow, dust, driftDust, DUST_COUNT };
}
