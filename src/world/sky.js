// ---------------------------------------------------------------------------
// Sky, lights and the day–night cycle.
// createSky() builds the dome, the stars, the environment map and the two
// lights; updateDayNight() moves the sun and blends every colour between the
// day, dusk and night palettes.
// ---------------------------------------------------------------------------

import * as THREE from "three";

// live state the rest of the game reads (torch, clouds, weather fog)
export const skyState = {
  dayTime: 0.3, // 0 = midnight, 0.5 = noon
  nightFactor: 0,
  hemiBase: 1.7,
  moonBase: 2.3,
  fogBase: 0.011,
};

export function createSky(scene, renderer) {
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(300, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color(0x0a1226) },
        mid: { value: new THREE.Color(0x3a2a3c) },
        low: { value: new THREE.Color(0xd97a3c) },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 top;
        uniform vec3 mid;
        uniform vec3 low;
        varying vec3 vPos;
        void main() {
          float h = normalize(vPos).y;
          vec3 c = mix(low, mid, smoothstep(-0.05, 0.35, h));
          c = mix(c, top, smoothstep(0.25, 0.9, h));

          // aurora bands drifting across the upper sky
          vec3 d = normalize(vPos);
          float band = sin(d.x * 6.0 + d.z * 4.5 + d.y * 3.0) * 0.5 + 0.5;
          float aur = smoothstep(0.55, 1.0, band)
            * smoothstep(0.05, 0.4, h)
            * smoothstep(0.95, 0.45, h);
          c += vec3(0.32, 0.2, 0.08) * aur * 0.55;

          // a bright haze right at the horizon
          c += vec3(0.55, 0.3, 0.12) * pow(1.0 - abs(h), 7.0) * 0.9;

          gl_FragColor = vec4(c, 1.0);
        }
      `,
    })
  );
  skyDome.renderOrder = -1;
  scene.add(skyDome);

  // the moon, low over the towers
  const moonDisc = new THREE.Mesh(
    new THREE.SphereGeometry(9, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0xdfe9ff })
  );
  moonDisc.position.set(-90, 90, -190);
  scene.add(moonDisc);

  const moonHalo = new THREE.Mesh(
    new THREE.SphereGeometry(22, 24, 18),
    new THREE.MeshBasicMaterial({
      color: 0x9fc6ff,
      transparent: true,
      opacity: 0.07,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  moonHalo.position.copy(moonDisc.position);
  scene.add(moonHalo);

  // an environment map built from the sky, so metals and glass pick up reflections
  {
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(skyDome.geometry, skyDome.material));

    const warm = new THREE.Mesh(
      new THREE.SphereGeometry(14, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0 })
    );
    warm.position.set(40, 12, 20);
    envScene.add(warm);

    const cool = new THREE.Mesh(
      new THREE.SphereGeometry(10, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0x9fd8ff })
    );
    cool.position.set(-40, 30, -40);
    envScene.add(cool);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(envScene, 0.04, 0.1, 400).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.55;
    pmrem.dispose();
  }

  // a scatter of stars high on the dome
  {
    const starCount = 700;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.85);
      const r = 280;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    scene.add(
      new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({
          color: 0xbfe9d0,
          size: 1.4,
          sizeAttenuation: true,
          transparent: true,
          opacity: 0.75,
          depthWrite: false,
        })
      )
    );
  }

  /* ------------------------------------------------------------------ */
  /* Lights + ground                                                     */
  /* ------------------------------------------------------------------ */
  const hemi = new THREE.HemisphereLight(0xffd8b0, 0x241812, 1.7);
  scene.add(hemi);

  const moon = new THREE.DirectionalLight(0xffc98a, 2.3);
  moon.position.set(60, 26, 30);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  // a tighter box: the game keeps it centred on the hero, so the same shadow
  // map resolution buys sharper shadows
  moon.shadow.camera.left = -35;
  moon.shadow.camera.right = 35;
  moon.shadow.camera.top = 35;
  moon.shadow.camera.bottom = -35;
  moon.shadow.camera.near = 1;
  moon.shadow.camera.far = 220;
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.04;
  scene.add(moon.target);
  scene.add(moon);

  return { skyDome, hemi, moon, moonDisc, moonHalo };
}

const DAY_LENGTH = 300; // seconds for a full day

const PALETTE = {
  day: { top: 0x2a6cb0, mid: 0x86b6d8, low: 0xf2dfb4, fog: 0x9fb6c6, sun: 0xfff1d0, hemiSky: 0xd8e8ff, hemiGround: 0x6b6a52, sunI: 2.9, hemiI: 1.8, fogD: 0.007 },
  dusk: { top: 0x0a1226, mid: 0x3a2a3c, low: 0xd97a3c, fog: 0x241a16, sun: 0xffc98a, hemiSky: 0xffd8b0, hemiGround: 0x241812, sunI: 2.3, hemiI: 1.7, fogD: 0.011 },
  night: { top: 0x04070f, mid: 0x081420, low: 0x123044, fog: 0x0a1018, sun: 0x9fb8ff, hemiSky: 0x243a55, hemiGround: 0x0c1014, sunI: 0.8, hemiI: 0.95, fogD: 0.012 },
};

const _c1 = new THREE.Color();
const _c2 = new THREE.Color();

function mixThree(a, b, c, wA, wB, wC, out) {
  out.setHex(a).multiplyScalar(wA);
  _c1.setHex(b).multiplyScalar(wB);
  _c2.setHex(c).multiplyScalar(wC);
  return out.add(_c1).add(_c2);
}

export function updateDayNight(dt, scene, sky) {
  const { skyDome, hemi, moon } = sky;
  const st = skyState;

  st.dayTime = (st.dayTime + dt / DAY_LENGTH) % 1;

  const ang = st.dayTime * Math.PI * 2;
  const elev = Math.sin(ang);
  const az = Math.cos(ang);

  // the light and its target follow the hero, so the tight shadow box stays on him
  const tx = sky.targetX || 0;
  const tz = sky.targetZ || 0;
  moon.position.set(tx + az * 90, Math.max(5, elev * 60), tz + 30);
  moon.target.position.set(tx, 0, tz);
  moon.target.updateMatrixWorld();
  moon.visible = elev > -0.2;

  const wDay = Math.max(0, Math.min(1, (elev - 0.05) / 0.3));
  const wNight = Math.max(0, Math.min(1, (-elev - 0.05) / 0.3));
  const wDusk = Math.max(0, 1 - wDay - wNight);
  st.nightFactor = Math.min(1, wNight + wDusk * 0.35);

  const D = PALETTE.day;
  const K = PALETTE.dusk;
  const N = PALETTE.night;

  mixThree(D.top, K.top, N.top, wDay, wDusk, wNight, skyDome.material.uniforms.top.value);
  mixThree(D.mid, K.mid, N.mid, wDay, wDusk, wNight, skyDome.material.uniforms.mid.value);
  mixThree(D.low, K.low, N.low, wDay, wDusk, wNight, skyDome.material.uniforms.low.value);
  mixThree(D.fog, K.fog, N.fog, wDay, wDusk, wNight, scene.fog.color);
  mixThree(D.sun, K.sun, N.sun, wDay, wDusk, wNight, moon.color);
  mixThree(D.hemiSky, K.hemiSky, N.hemiSky, wDay, wDusk, wNight, hemi.color);
  mixThree(D.hemiGround, K.hemiGround, N.hemiGround, wDay, wDusk, wNight, hemi.groundColor);

  moon.intensity = D.sunI * wDay + K.sunI * wDusk + N.sunI * wNight;
  hemi.intensity = D.hemiI * wDay + K.hemiI * wDusk + N.hemiI * wNight;
  scene.fog.density = D.fogD * wDay + K.fogD * wDusk + N.fogD * wNight;

  // remember the blended levels so a lightning flash can add to them
  st.fogBase = scene.fog.density;
  st.hemiBase = hemi.intensity;
  st.moonBase = moon.intensity;
}

// "06:42" for the HUD clock
export function formatClock() {
  const hours = (skyState.dayTime * 24) % 24;
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
