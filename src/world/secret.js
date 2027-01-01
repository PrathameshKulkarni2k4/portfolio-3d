// ---------------------------------------------------------------------------
// A relic that only shows itself in fog or snow. Hidden the rest of the time,
// it bobs and turns while it is visible, and the first touch picks it up.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import { mulberry32 } from "../config.js";

export function createSecret(scene, deps) {
  const { worldSeed, terrainHeight, getPlayer, getWeather, burstAt, sfx, setObjective } =
    deps;

  const secret = (() => {
    const sr = mulberry32(worldSeed + 91);
    const a = sr() * Math.PI * 2;
    const r = 36 + sr() * 10;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;

    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.55, 1),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(0x9fe8ff),
        emissiveIntensity: 2.4,
      })
    );
    g.add(core);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.04, 8, 32),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(0x9fe8ff),
        emissiveIntensity: 1.4,
      })
    );
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    g.position.set(x, terrainHeight(x, z) + 1.4, z);
    g.visible = false;
    scene.add(g);
    return { group: g, core, ring, taken: false, pos: g.position.clone() };
  })();

  function updateSecret(dt, t) {
    if (secret.taken) return;
    const visible = getWeather() === 3 || getWeather() === 4;
    secret.group.visible = visible;
    if (!visible) return;

    secret.group.rotation.y += dt * 0.9;
    secret.group.position.y = secret.pos.y + Math.sin(t * 1.6) * 0.2;

    const pt = getPlayer().translation();
    if (Math.hypot(pt.x - secret.pos.x, pt.z - secret.pos.z) < 2.4) {
      secret.taken = true;
      secret.group.visible = false;
      burstAt(secret.pos.x, 0.4, secret.pos.z, 0x9fe8ff);
      sfx.pickup();
      setObjective("Secret found — the relic answers only to fog and snow");
    }
  }

  return { secret, group: secret.group, updateSecret };
}
