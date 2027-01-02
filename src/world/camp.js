// ---------------------------------------------------------------------------
// The second district: a ring road round the plaza and a small camp out on
// the hills — tents, a fire and a signpost.
// ---------------------------------------------------------------------------

import * as THREE from "three";

export function createCamp(scene, terrainHeight, addLightPool, addGlow) {
  // ---- the ring road, laid segment by segment over the hills ----
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x2b2620,
    roughness: 1,
    metalness: 0.05,
  });

  const SEGMENTS = 72;
  const ROAD_R = 46;
  for (let i = 0; i < SEGMENTS; i++) {
    const a = (i / SEGMENTS) * Math.PI * 2;
    const x = Math.cos(a) * ROAD_R;
    const z = Math.sin(a) * ROAD_R;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 5.6), roadMat);
    seg.position.set(x, terrainHeight(x, z) + 0.06, z);
    seg.rotation.y = -a;
    seg.receiveShadow = true;
    scene.add(seg);
  }

  // ---- the camp, just off the road ----
  const camp = new THREE.Group();
  const cx = Math.cos(0.9) * 55;
  const cz = Math.sin(0.9) * 55;
  const cy = terrainHeight(cx, cz);

  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(9, 32),
    new THREE.MeshStandardMaterial({ color: 0x3a3226, roughness: 1 })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.05;
  pad.receiveShadow = true;
  camp.add(pad);

  const canvasMat = new THREE.MeshStandardMaterial({
    color: 0x4a3b2a,
    roughness: 0.95,
    side: THREE.DoubleSide,
  });

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const tx = Math.cos(a) * 5.2;
    const tz = Math.sin(a) * 5.2;

    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.6, 7), canvasMat);
    tent.position.set(tx, 1.3, tz);
    tent.rotation.y = a;
    tent.castShadow = true;
    camp.add(tent);
  }

  // the fire: logs, a glow and a light on the ground
  const logMat = new THREE.MeshStandardMaterial({ color: 0x2a1c10, roughness: 1 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.5, 6), logMat);
    log.position.set(Math.cos(a) * 0.55, 0.2, Math.sin(a) * 0.55);
    log.rotation.z = 1.1;
    log.rotation.y = a;
    camp.add(log);
  }

  const fire = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0xffa53a),
      emissiveIntensity: 3.4,
    })
  );
  fire.position.y = 0.6;
  camp.add(fire);

  const fireLight = new THREE.PointLight(0xffa53a, 26, 24, 2);
  fireLight.position.set(0, 1.4, 0);
  fireLight.userData.pointLightRole = "camp-fire";
  camp.add(fireLight);

  // a signpost at the edge of the camp
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.14, 2.6, 6),
    logMat
  );
  post.position.set(-6.4, 1.3, 3.4);
  camp.add(post);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.7, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x3a2c1c, roughness: 0.9 })
  );
  board.position.set(-6.4, 2.4, 3.4);
  board.rotation.y = 0.5;
  camp.add(board);

  camp.position.set(cx, cy, cz);
  scene.add(camp);

  addLightPool(cx, cz, 0xffa53a, 12, 0.32);
  addGlow(cx, cy + 1.2, cz, 0xffa53a, 5, 0.5);

  return { camp, roadRadius: ROAD_R, cx, cz };
}
