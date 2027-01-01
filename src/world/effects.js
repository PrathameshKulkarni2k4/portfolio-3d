// ---------------------------------------------------------------------------
// The sky effects: the glowing rift hanging over the plaza, the embers
// drifting up through the ruins and the birds circling above. Each one is a
// mesh (or a Points cloud) plus the one update function that animates it.
// ---------------------------------------------------------------------------

import * as THREE from "three";

export function createEffects(scene, deps = {}) {
  const { doomGold = 0xffb347 } = deps;

  // the sky rift — a glowing green ring hanging over the plaza
  const rift = new THREE.Mesh(
    new THREE.TorusGeometry(26, 0.45, 16, 96),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(doomGold),
      emissiveIntensity: 2.4,
    })
  );
  rift.position.set(0, 44, -30);
  rift.rotation.x = Math.PI * 0.12;
  scene.add(rift);

  /* ---- embers drifting up through the ruins ---- */

  const EMBER_COUNT = 320;
  const emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(EMBER_COUNT * 3);
  const emberSpeed = new Float32Array(EMBER_COUNT);

  for (let i = 0; i < EMBER_COUNT; i++) {
    emberPos[i * 3] = (Math.random() - 0.5) * 130;
    emberPos[i * 3 + 1] = Math.random() * 42;
    emberPos[i * 3 + 2] = (Math.random() - 0.5) * 130;
    emberSpeed[i] = 0.6 + Math.random() * 1.6;
  }
  emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));

  const embers = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      color: 0xffc38a,
      size: 0.3,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(embers);

  function driftEmbers(dt) {
    const arr = emberGeo.attributes.position.array;
    for (let i = 0; i < EMBER_COUNT; i++) {
      arr[i * 3 + 1] += emberSpeed[i] * dt;
      arr[i * 3] += Math.sin(arr[i * 3 + 1] * 0.4 + i) * 0.15 * dt;
      if (arr[i * 3 + 1] > 44) {
        arr[i * 3 + 1] = -1;
        arr[i * 3] = (Math.random() - 0.5) * 130;
        arr[i * 3 + 2] = (Math.random() - 0.5) * 130;
      }
    }
    emberGeo.attributes.position.needsUpdate = true;
  }

  /* ---- birds circling over the plaza ---- */

  const birds = [];
  {
    const birdMat = new THREE.MeshBasicMaterial({ color: 0x1b1b1b, side: THREE.DoubleSide });
    const wingGeo = new THREE.PlaneGeometry(0.9, 0.22);

    for (let i = 0; i < 14; i++) {
      const g = new THREE.Group();
      const left = new THREE.Mesh(wingGeo, birdMat);
      left.position.x = -0.45;
      const right = new THREE.Mesh(wingGeo, birdMat);
      right.position.x = 0.45;
      g.add(left, right);

      birds.push({
        g,
        left,
        right,
        radius: 26 + Math.random() * 34,
        height: 22 + Math.random() * 16,
        angle: Math.random() * Math.PI * 2,
        speed: 0.12 + Math.random() * 0.1,
        flap: Math.random() * Math.PI * 2,
      });
      scene.add(g);
    }
  }

  function updateBirds(dt, t) {
    for (const b of birds) {
      b.angle += b.speed * dt;
      const x = Math.cos(b.angle) * b.radius;
      const z = Math.sin(b.angle) * b.radius;
      b.g.position.set(x, b.height + Math.sin(t * 0.7 + b.flap) * 1.2, z);
      b.g.rotation.y = -b.angle;

      const f = Math.sin(t * 9 + b.flap) * 0.7;
      b.left.rotation.z = f;
      b.right.rotation.z = -f;
    }
  }

  return { rift, embers, birds, driftEmbers, updateBirds, EMBER_COUNT };
}
