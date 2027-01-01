// ---------------------------------------------------------------------------
// The plaza floor: the dirt texture, the ground plane, the rock scatter, the
// grid, and the cobbled plaza disc with its glowing rim. Everything the hero
// walks on, built in one place.
//
// The terrain call sits between the dirt texture and the ground plane, so it
// comes in as `addTerrain` — main.js hands over createTerrain there.
// ---------------------------------------------------------------------------

import * as THREE from "three";

function makeDirtTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1b1e18";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const v = 26 + Math.random() * 44;
    ctx.fillStyle = `rgba(${v}, ${v}, ${v - 6}, ${Math.random() * 0.4})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createPlaza(scene, deps) {
  const { worldRng, terrainHeight, addTerrain, makeCobbleTextures } = deps;

  const dirtTexture = makeDirtTexture();
  dirtTexture.repeat.set(48, 48);

  // hills, grass, rocks, bushes and dead trees live in world/terrain.js
  if (addTerrain) addTerrain(dirtTexture);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({
      map: dirtTexture,
      color: 0xb8bcb8,
      roughness: 0.95,
      metalness: 0.05,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // a scatter of rocks, instanced
  let rocks = null;
  {
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x3a3a36,
      roughness: 0.95,
      metalness: 0.05,
    });
    const COUNT = 46;
    rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), rockMat, COUNT);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < COUNT; i++) {
      const a = worldRng() * Math.PI * 2;
      const r = 30 + worldRng() * 55;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const size = 0.5 + worldRng() * 1.8;
      dummy.position.set(x, terrainHeight(x, z) + size * 0.4, z);
      dummy.rotation.set(worldRng() * 3, worldRng() * 3, worldRng() * 3);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    rocks.instanceMatrix.needsUpdate = true;
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    scene.add(rocks);
  }

  const grid = new THREE.GridHelper(240, 60, 0x1c3a44, 0x0d1b22);
  grid.position.y = 0.01;
  scene.add(grid);

  // a stone plaza disc under the monument
  const cobble = makeCobbleTextures();
  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(26, 64),
    new THREE.MeshStandardMaterial({
      map: cobble.map,
      color: 0xe6edf5,
      roughness: 0.5,
      metalness: 0.28,
      normalMap: cobble.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      bumpMap: cobble.bumpMap,
      bumpScale: 0.35,
    })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.02;
  scene.add(plaza);

  const plazaRim = new THREE.Mesh(
    new THREE.RingGeometry(25.5, 26, 64),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0x2dd4bf),
      emissiveIntensity: 0.9,
    })
  );
  plazaRim.rotation.x = -Math.PI / 2;
  plazaRim.position.y = 0.03;
  scene.add(plazaRim);

  return { dirtTexture, ground, rocks, grid, cobble, plaza, plazaRim };
}
