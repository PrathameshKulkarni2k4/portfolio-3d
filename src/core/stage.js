// ---------------------------------------------------------------------------
// The stage: the two accent lights that sit on top of the sky's own lights,
// and the shadow pass that sweeps the finished scene once every mesh is in.
//
// The renderer, the scene, the camera and the post-processing stack live in
// core/engine.js — this file is the rest of the scene setup, so main.js only
// has to say when each part runs.
// ---------------------------------------------------------------------------

import * as THREE from "three";

export function createStage(scene, deps = {}) {
  // a cool rim from the opposite side so silhouettes read
  const rim = new THREE.DirectionalLight(0x34d399, 0.35);
  rim.position.set(30, 18, -30);
  scene.add(rim);

  // a wide fill over the plaza so the ground picks up a sheen
  const plazaFill = new THREE.PointLight(0xffc27a, 140, 90, 2);
  plazaFill.position.set(0, 26, 0);
  plazaFill.userData.pointLightRole = "plaza-fill";
  scene.add(plazaFill);

  return { rim, plazaFill };
}

// every solid mesh casts and receives the moon's shadow. Runs once, after the
// world is built and before the light shafts are added.
export function createShadowPass(scene, deps = {}) {
  const { exclude = [], ground = null, plaza = null } = deps;
  const noShadow = new Set(exclude);
  const counts = { cast: 0, receive: 0 };

  scene.traverse((o) => {
    if (!o.isMesh || noShadow.has(o)) return;
    if (o.material && (o.material.transparent || o.material.isShaderMaterial)) return;
    o.receiveShadow = true;
    counts.receive += 1;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    if (o.geometry.boundingSphere.radius > 1.6) {
      o.castShadow = true;
      counts.cast += 1;
    }
  });
  if (ground) ground.receiveShadow = true;
  if (plaza) plaza.receiveShadow = true;

  return counts;
}
