// ---------------------------------------------------------------------------
// Terrain: the height field, the hills, grass, rocks, bushes and dead trees.
// terrainHeight() is the single source of truth — the physics heightfield
// collider is built from the same function.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import { worldRng } from "../config.js";

export function terrainHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r <= 30) return 0;
  const k = Math.min((r - 30) / 70, 1);
  return (
    k *
    k *
    (5 +
      5 * Math.sin(x * 0.05) * Math.cos(z * 0.05) +
      3 * Math.sin(x * 0.13 + z * 0.07))
  );
}

export function createTerrain(scene, dirtTexture) {
  const terrainGeo = new THREE.PlaneGeometry(420, 420, 110, 110);
  terrainGeo.rotateX(-Math.PI / 2);
  {
    const pos = terrainGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, terrainHeight(x, z) - 0.05);
    }
    terrainGeo.computeVertexNormals();
  }
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      map: dirtTexture,
      color: 0xa39c72,
      roughness: 0.95,
      metalness: 0.02,
    })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // grass blades, instanced
  {
    const bladeGeo = new THREE.ConeGeometry(0.07, 0.7, 4);
    bladeGeo.translate(0, 0.35, 0);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x4d5a2a, roughness: 1 });
    const GRASS_COUNT = 1500;
    const grass = new THREE.InstancedMesh(bladeGeo, grassMat, GRASS_COUNT);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < GRASS_COUNT; i++) {
      const a = worldRng() * Math.PI * 2;
      const r = 27 + worldRng() * 58;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      pos.set(x, terrainHeight(x, z) - 0.03, z);
      q.setFromAxisAngle(up, worldRng() * Math.PI * 2);
      const k = 0.6 + worldRng() * 1.2;
      sc.set(k, k, k);
      m.compose(pos, q, sc);
      grass.setMatrixAt(i, m);
    }
    grass.instanceMatrix.needsUpdate = true;
    grass.receiveShadow = true;
    scene.add(grass);
  }

  /* ------------------------------------------------------------------ */
  /* Bushes scattered round the hills                                    */
  /* ------------------------------------------------------------------ */

  {
    const bushGeo = new THREE.IcosahedronGeometry(0.9, 1);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x2f3d22, roughness: 1 });
    const BUSH_COUNT = 120;
    const bushes = new THREE.InstancedMesh(bushGeo, bushMat, BUSH_COUNT);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    const pos = new THREE.Vector3();
    for (let i = 0; i < BUSH_COUNT; i++) {
      const a = worldRng() * Math.PI * 2;
      const r = 29 + worldRng() * 55;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      pos.set(x, terrainHeight(x, z) + 0.35, z);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), worldRng() * Math.PI);
      const k = 0.6 + worldRng() * 0.9;
      sc.set(k, k * 0.7, k);
      m.compose(pos, q, sc);
      bushes.setMatrixAt(i, m);
    }
    bushes.instanceMatrix.needsUpdate = true;
    bushes.castShadow = true;
    bushes.receiveShadow = true;
    scene.add(bushes);
  }

  /* ------------------------------------------------------------------ */
  /* Dead trees scattered on the hills (instanced)                       */
  /* ------------------------------------------------------------------ */

  {
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x2a231c, roughness: 1 });
    const TREES = 34;
    const BRANCHES = TREES * 4;
    const dummy = new THREE.Object3D();

    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(1, 1, 1, 6),
      barkMat,
      TREES
    );
    const branches = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(1, 1, 1, 5),
      barkMat,
      BRANCHES
    );

    let bi = 0;
    for (let i = 0; i < TREES; i++) {
      const a = worldRng() * Math.PI * 2;
      const r = 32 + worldRng() * 50;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const h = 3.5 + worldRng() * 4;
      const baseY = terrainHeight(x, z);

      dummy.position.set(x, baseY + h / 2, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.2, h, 0.2);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      for (let b = 0; b < 4; b++) {
        const len = 1.6 + worldRng();
        dummy.position.set(
          x + (worldRng() - 0.5) * 0.7,
          baseY + h * (0.55 + worldRng() * 0.4),
          z + (worldRng() - 0.5) * 0.7
        );
        dummy.rotation.set(
          (worldRng() - 0.5) * 1.4,
          0,
          (worldRng() - 0.5) * 1.4
        );
        dummy.scale.set(0.08, len, 0.08);
        dummy.updateMatrix();
        branches.setMatrixAt(bi++, dummy.matrix);
      }
    }

    trunks.instanceMatrix.needsUpdate = true;
    branches.instanceMatrix.needsUpdate = true;
    for (const m of [trunks, branches]) {
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
    }
  }
}
