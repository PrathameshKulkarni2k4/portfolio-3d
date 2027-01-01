// ---------------------------------------------------------------------------
// A few shafts of light falling from the rift, and the column of light that
// lands on the monument. Added after the shadow pass, because these meshes
// are additive and must not pick up shadows.
// ---------------------------------------------------------------------------

import * as THREE from "three";

export function createShafts(scene, deps = {}) {
  const { addGlow, addLightPool } = deps;

  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xffd9a0,
    transparent: true,
    opacity: 0.04,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const shafts = [];
  for (const [sx, sz, sr] of [
    [-14, -6, 7],
    [12, 4, 9],
    [0, 16, 8],
  ]) {
    const shaft = new THREE.Mesh(new THREE.ConeGeometry(sr, 46, 20, 1, true), shaftMat);
    shaft.position.set(sx, 24, sz);
    scene.add(shaft);
    shafts.push(shaft);
  }

  // a column of light landing on the monument
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 4.2, 60, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffd9a0,
      transparent: true,
      opacity: 0.04,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  beam.position.set(0, 32, -2);
  scene.add(beam);

  if (addGlow) addGlow(0, 9.5, -2, 0xffd9a0, 12, 0.25);
  if (addLightPool) addLightPool(0, -2, 0xffd9a0, 15, 0.16);

  return { shafts, beam };
}
