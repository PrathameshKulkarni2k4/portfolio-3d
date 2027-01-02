// ---------------------------------------------------------------------------
// Weather: the rain, the snow, the drifting cloud sheet and the lightning that
// only comes out in a storm. createWeather(scene, deps) builds all of it and
// hands back setWeather(), the getters the rest of the game reads, and the
// per-frame updaters the loop calls.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import { WEATHERS } from "../config.js";

export function createWeather(scene, deps) {
  const { getPlayer, sfx, state, skyState } = deps;

  /* ------------------------------------------------------------------ */
  /* Lightning strikes and clouds                                        */
  /* ------------------------------------------------------------------ */

  const boltGeo = new THREE.BufferGeometry();
  const boltMat = new THREE.LineBasicMaterial({
    color: 0xdfefff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bolt = new THREE.Line(boltGeo, boltMat);
  bolt.visible = false;
  bolt.frustumCulled = false;
  scene.add(bolt);

  const strikeLight = new THREE.PointLight(0xcfe4ff, 0, 70, 2);
  strikeLight.userData.pointLightRole = "lightning";
  scene.add(strikeLight);

  let strikeT = 0;
  let strikeTimer = 2;

  function lightningStrike() {
    const pt = getPlayer().translation();
    const a = Math.random() * Math.PI * 2;
    const r = 8 + Math.random() * 18;
    const x = pt.x + Math.cos(a) * r;
    const z = pt.z + Math.sin(a) * r;

    // a jagged bolt from the sky down to the ground
    const pts = [];
    const segs = 9;
    for (let i = 0; i <= segs; i++) {
      const k = i / segs;
      const jitter = (1 - k) * 5;
      pts.push(
        new THREE.Vector3(
          x + (Math.random() - 0.5) * jitter,
          60 * (1 - k),
          z + (Math.random() - 0.5) * jitter
        )
      );
    }
    boltGeo.setFromPoints(pts);
    bolt.visible = true;
    boltMat.opacity = 1;

    strikeLight.position.set(x, 5, z);
    strikeLight.intensity = 260;
    strikeT = 0.3;
    state.flashLevel = 1;
    sfx.thunder();
  }

  function updateLightning(dt) {
    if (strikeT > 0) {
      strikeT -= dt;
      const k = Math.max(strikeT, 0) / 0.3;
      boltMat.opacity = k;
      strikeLight.intensity = 260 * k;
      if (strikeT <= 0) bolt.visible = false;
    }

    if (weather === 2) {
      strikeTimer -= dt;
      if (strikeTimer <= 0) {
        strikeTimer = 1.1 + Math.random() * 1.8;
        lightningStrike();
      }
    }
  }

  // cloud layer: a drifting noise sheet high over the plaza
  const cloudTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const ctx = c.getContext("2d");
    for (let i = 0; i < 110; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 30 + Math.random() * 110;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(255,255,255,0.16)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    return t;
  })();

  const clouds = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 700),
    new THREE.MeshBasicMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  clouds.rotation.x = -Math.PI / 2;
  clouds.position.y = 95;
  scene.add(clouds);

  function updateClouds(dt) {
    cloudTex.offset.x += dt * 0.004;
    cloudTex.offset.y += dt * 0.0015;

    const target =
      weather === 2 ? 0.9 : weather === 1 ? 0.62 : weather === 3 ? 0.55 : weather === 4 ? 0.6 : 0.28;
    clouds.material.opacity += (target - clouds.material.opacity) * Math.min(1, dt * 1.5);

    // the clouds take the colour of the sky at dusk / night
    clouds.material.color.setRGB(
      0.55 + skyState.nightFactor * -0.25,
      0.6 + skyState.nightFactor * -0.28,
      0.7 + skyState.nightFactor * -0.3
    );
  }

  /* ---- rain ---- */

  const RAIN_COUNT = 900;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_COUNT * 6);
  for (let i = 0; i < RAIN_COUNT; i++) {
    const x = (Math.random() - 0.5) * 90;
    const y = Math.random() * 40;
    const z = (Math.random() - 0.5) * 90;
    rainPos[i * 6] = x;
    rainPos[i * 6 + 1] = y;
    rainPos[i * 6 + 2] = z;
    rainPos[i * 6 + 3] = x;
    rainPos[i * 6 + 4] = y - 1.1;
    rainPos[i * 6 + 5] = z;
  }
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({
      color: 0xffd9b0,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
  );
  scene.add(rain);

  /* ---- weather: clear, rain, storm, fog, snow ---- */

  let weather = 0;
  const weatherEl = document.getElementById("stat-weather");

  function setWeather(i) {
    weather = ((i % WEATHERS.length) + WEATHERS.length) % WEATHERS.length;
    if (weatherEl) weatherEl.textContent = WEATHERS[weather];
    rain.visible = weather === 1 || weather === 2;
    snow.visible = weather === 4;
  }

  const SNOW_COUNT = 700;
  const snowGeo = new THREE.BufferGeometry();
  const snowPos = new Float32Array(SNOW_COUNT * 3);
  for (let i = 0; i < SNOW_COUNT; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 70;
    snowPos[i * 3 + 1] = Math.random() * 30;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 70;
  }
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.16,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    })
  );
  snow.visible = false;
  scene.add(snow);

  function driftSnow(dt, t) {
    if (!snow.visible) return;
    const arr = snowGeo.attributes.position.array;
    for (let i = 0; i < SNOW_COUNT; i++) {
      arr[i * 3 + 1] -= dt * 1.6;
      arr[i * 3] += Math.sin(t * 0.8 + i) * dt * 0.4;
      if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 30;
    }
    snowGeo.attributes.position.needsUpdate = true;
  }

  function driftRain(dt) {
    const arr = rainGeo.attributes.position.array;
    const fall = 30 * dt;
    for (let i = 0; i < RAIN_COUNT; i++) {
      arr[i * 6 + 1] -= fall;
      arr[i * 6 + 4] -= fall;
      if (arr[i * 6 + 4] < 0) {
        const y = 40;
        arr[i * 6 + 1] = y;
        arr[i * 6 + 4] = y - 1.1;
      }
    }
    rainGeo.attributes.position.needsUpdate = true;
  }

  return {
    setWeather,
    getWeather: () => weather,
    rain,
    snow,
    rainGeo,
    driftRain,
    driftSnow,
    updateLightning,
    updateClouds,
  };
}
