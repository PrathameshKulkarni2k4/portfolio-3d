import * as THREE from "three";
import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

// one shared glTF loader for the car, the hero and the guardians
const draco = new DRACOLoader();
const ASSET_BASE = import.meta.env.BASE_URL;

// the whole layout is seeded from the date and hour, so every run differs
const worldSeed =
  Number(new Date().toISOString().slice(0, 13).replace(/\D/g, "")) % 100000;
const worldRng = mulberry32(worldSeed);
draco.setDecoderPath(`${ASSET_BASE}draco/`);
const carLoader = new GLTFLoader();
carLoader.setDRACOLoader(draco);
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import RAPIER from "@dimforge/rapier3d-compat";

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

const EMAIL = "prathameshkulkarni22092004@gmail.com";

/* Loading screen */
const loaderEl = document.getElementById("loader");
const loaderBar = document.getElementById("loader-bar");
const loaderText = document.getElementById("loader-text");

function setLoading(pct, text) {
  if (loaderBar) loaderBar.style.width = pct + "%";
  if (loaderText && text) loaderText.textContent = text;
}

setLoading(8, "Waking the ruins…");

const STATIONS = [
  {
    id: "about",
    label: "About",
    guide: "The Chronicler",
    color: 0x38bdf8,
    pos: [-11, 0, -7],
    html: `
      <div class="stat-grid">
        <div class="stat-card"><b>8.74</b><span>CGPA</span></div>
        <div class="stat-card"><b>2025</b><span>GATE qualified</span></div>
        <div class="stat-card"><b>200+</b><span>LeetCode solved</span></div>
        <div class="stat-card"><b>10</b><span>projects shipped</span></div>
      </div>
      <p class="lead">Software Developer at Xperate, Pune. B.Tech CSE (2026).</p>
      <p>I build full-stack products with the MERN stack and wire in AI where it
      earns its place — currently building bespoke software for law firms and
      SME businesses.</p>
    `,
  },
  {
    id: "projects",
    label: "Projects",
    guide: "The Architect",
    color: 0xf59e0b,
    pos: [11, 0, -7],
    html: `
      <a class="project-card" href="https://roombuddyforstudent.vercel.app" target="_blank" rel="noreferrer">
        <span class="project-name">RoomBuddy <i>↗</i></span>
        <span class="project-desc">PG room booking — Socket.IO availability, JWT roles, Razorpay webhook</span>
      </a>
      <a class="project-card" href="https://tiffinsplit.vercel.app" target="_blank" rel="noreferrer">
        <span class="project-name">TiffinSplit <i>↗</i></span>
        <span class="project-desc">Shared meal-cost splitter on Next.js + Supabase</span>
      </a>
      <a class="project-card" href="https://prathameshkulkarni2k4.github.io/cinematch/" target="_blank" rel="noreferrer">
        <span class="project-name">CineMatch <i>↗</i></span>
        <span class="project-desc">Content-based movie recommender, 4,806 titles</span>
      </a>
      <a class="project-card" href="https://github.com/PrathameshKulkarni2k4/flakeguard" target="_blank" rel="noreferrer">
        <span class="project-name">flakeguard <i>↗</i></span>
        <span class="project-desc">CLI that finds and ranks flaky tests</span>
      </a>
      <p class="link-row"><a href="https://prathamesh-kulkarni-portfolio.vercel.app" target="_blank" rel="noreferrer">See all ten projects →</a></p>
    `,
  },
  {
    id: "skills",
    label: "Skills",
    guide: "The Smith",
    color: 0xf97316,
    pos: [-11, 0, 9],
    html: `
      <p class="group-label">Languages</p>
      <div class="chips"><span class="pill">TypeScript</span><span class="pill">JavaScript</span>
      <span class="pill">Java</span><span class="pill">Python</span><span class="pill">C++</span><span class="pill">SQL</span></div>
      <p class="group-label">Frontend</p>
      <div class="chips"><span class="pill">React</span><span class="pill">Next.js</span>
      <span class="pill">Angular</span><span class="pill">Tailwind CSS</span><span class="pill">Vite</span></div>
      <p class="group-label">Backend &amp; data</p>
      <div class="chips"><span class="pill">Node.js</span><span class="pill">Express</span><span class="pill">.NET</span>
      <span class="pill">MongoDB</span><span class="pill">PostgreSQL</span><span class="pill">Supabase</span>
      <span class="pill">Socket.IO</span></div>
      <p class="group-label">Mobile, AI &amp; tooling</p>
      <div class="chips"><span class="pill">Flutter</span><span class="pill">Rust</span>
      <span class="pill">LLM APIs</span><span class="pill">GitHub Actions</span></div>
    `,
  },
  {
    id: "contact",
    label: "Contact",
    guide: "The Herald",
    color: 0xef4444,
    pos: [11, 0, 9],
    html: `
      <p class="lead">Open to full-stack and AI engineering roles.</p>
      <div class="cta-row">
        <a class="cta" href="mailto:${EMAIL}">Email me</a>
        <a class="cta ghost" href="${ASSET_BASE}Prathamesh_Kulkarni_Resume.pdf" target="_blank" rel="noreferrer">Download resume ↗</a>
      </div>
      <p class="link-row">
        <a href="https://github.com/PrathameshKulkarni2k4" target="_blank" rel="noreferrer">GitHub</a>
        <a href="https://www.linkedin.com/in/prathameshkulkarni2k4/" target="_blank" rel="noreferrer">LinkedIn</a>
        <a href="https://leetcode.com/u/PrathameshKulkarni2k4/" target="_blank" rel="noreferrer">LeetCode</a>
      </p>
    `,
  },
];

/* ------------------------------------------------------------------ */
/* Renderer, scene, camera                                             */
/* ------------------------------------------------------------------ */

const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.75;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const isCoarse = window.matchMedia("(pointer: coarse)").matches;

// software GL (headless, very old devices) skips shadows and depth of field
const glCtx = renderer.getContext();
const dbgInfo = glCtx.getExtension("WEBGL_debug_renderer_info");
const glRenderer = dbgInfo
  ? String(glCtx.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL))
  : "";
const isSoftwareGL = /swiftshader|llvmpipe|software/i.test(glRenderer);
if (isSoftwareGL) renderer.shadowMap.enabled = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03080e);
scene.fog = new THREE.FogExp2(0x241a16, 0.011);

const camera = new THREE.PerspectiveCamera(
  70,
  window.innerWidth / window.innerHeight,
  0.1,
  400
);
camera.position.set(0, 1.7, 12);
camera.rotation.order = "YXZ";

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2),
  0.42,
  0.5,
  0.36
);
composer.addPass(bloom);

// filmic finish: vignette + a little grain
const VignetteGrain = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float time;
    varying vec2 vUv;
    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float d = distance(vUv, vec2(0.5));
      float vig = smoothstep(0.9, 0.25, d);
      c.rgb *= mix(0.78, 1.0, vig);
      c.rgb += (rand(vUv + fract(time)) - 0.5) * 0.02;
      gl_FragColor = c;
    }
  `,
};
const vignette = new ShaderPass(VignetteGrain);
composer.addPass(vignette);

// colour grade: contrast, saturation, split tone and a touch of chromatic aberration
const GradePass = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec2 dir = vUv - 0.5;
      float d = length(dir);
      vec2 off = dir * d * 0.0012;
      vec4 c;
      c.r = texture2D(tDiffuse, vUv + off).r;
      c.g = texture2D(tDiffuse, vUv).g;
      c.b = texture2D(tDiffuse, vUv - off).b;
      c.a = 1.0;

      vec3 col = c.rgb;

      // anamorphic streak: bright pixels smear sideways
      vec3 streak = vec3(0.0);
      for (int i = 1; i <= 6; i++) {
        float o = float(i) * 0.0045;
        vec3 a = texture2D(tDiffuse, vUv + vec2(o, 0.0)).rgb;
        vec3 b = texture2D(tDiffuse, vUv - vec2(o, 0.0)).rgb;
        streak += max(a - 0.62, 0.0) + max(b - 0.62, 0.0);
      }
      col += streak * 0.018 * vec3(0.95, 0.85, 0.65);

      col = (col - 0.5) * 1.12 + 0.5;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, 1.14);
      col += (1.0 - l) * vec3(-0.012, 0.0, 0.03);
      col += l * vec3(0.03, 0.012, -0.01);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
const grade = new ShaderPass(GradePass);
composer.addPass(grade);

// depth of field on desktop only
let bokehPass = null;
if (!isCoarse && !isSoftwareGL) {
  bokehPass = new BokehPass(scene, camera, {
    focus: 18,
    aperture: 0.00022,
    maxblur: 0.0018,
  });
  // off while walking: a fixed focus distance blurred most of the frame
  bokehPass.enabled = false;
  composer.insertPass(bokehPass, 1);
}

setLoading(25, "Lighting the fog…");

/* ------------------------------------------------------------------ */
/* Sky dome + stars                                                    */
/* ------------------------------------------------------------------ */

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
moon.shadow.camera.left = -70;
moon.shadow.camera.right = 70;
moon.shadow.camera.top = 70;
moon.shadow.camera.bottom = -70;
moon.shadow.camera.near = 1;
moon.shadow.camera.far = 220;
moon.shadow.bias = -0.0006;
moon.shadow.normalBias = 0.04;
scene.add(moon);

/* ------------------------------------------------------------------ */
/* Day–night cycle: the sun moves, the sky follows                     */
/* ------------------------------------------------------------------ */

const DAY_LENGTH = 300; // seconds for a full day
let dayTime = 0.3; // start in the golden hour
let nightFactor = 0;
let hemiBase = 1.7;
let moonBase = 2.3;
let fogBase = 0.011;

const PALETTE = {
  day: {
    top: 0x2a6cb0,
    mid: 0x86b6d8,
    low: 0xf2dfb4,
    fog: 0x9fb6c6,
    sun: 0xfff1d0,
    hemiSky: 0xd8e8ff,
    hemiGround: 0x6b6a52,
    sunI: 2.9,
    hemiI: 1.8,
    fogD: 0.007,
  },
  dusk: {
    top: 0x0a1226,
    mid: 0x3a2a3c,
    low: 0xd97a3c,
    fog: 0x241a16,
    sun: 0xffc98a,
    hemiSky: 0xffd8b0,
    hemiGround: 0x241812,
    sunI: 2.3,
    hemiI: 1.7,
    fogD: 0.011,
  },
  night: {
    top: 0x04070f,
    mid: 0x081420,
    low: 0x123044,
    fog: 0x0a1018,
    sun: 0x9fb8ff,
    hemiSky: 0x243a55,
    hemiGround: 0x0c1014,
    sunI: 0.8,
    hemiI: 0.95,
    fogD: 0.012,
  },
};

const _c1 = new THREE.Color();
const _c2 = new THREE.Color();

function mixThree(a, b, c, wA, wB, wC, out) {
  out.setHex(a).multiplyScalar(wA);
  _c1.setHex(b).multiplyScalar(wB);
  _c2.setHex(c).multiplyScalar(wC);
  return out.add(_c1).add(_c2);
}

function updateDayNight(dt) {
  dayTime = (dayTime + dt / DAY_LENGTH) % 1;

  const ang = dayTime * Math.PI * 2;
  const elev = Math.sin(ang);
  const az = Math.cos(ang);

  moon.position.set(az * 90, Math.max(5, elev * 60), 30);
  moon.visible = elev > -0.2;

  const wDay = Math.max(0, Math.min(1, (elev - 0.05) / 0.3));
  const wNight = Math.max(0, Math.min(1, (-elev - 0.05) / 0.3));
  const wDusk = Math.max(0, 1 - wDay - wNight);
  nightFactor = Math.min(1, wNight + wDusk * 0.35);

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
  fogBase = scene.fog.density;

  // remember the blended levels so a lightning flash can add to them
  hemiBase = hemi.intensity;
  moonBase = moon.intensity;
}

// a cool rim from the opposite side so silhouettes read
const rim = new THREE.DirectionalLight(0x34d399, 0.35);
rim.position.set(30, 18, -30);
scene.add(rim);

// a wide fill over the plaza so the ground picks up a sheen
const plazaFill = new THREE.PointLight(0xffc27a, 140, 90, 2);
plazaFill.position.set(0, 26, 0);
scene.add(plazaFill);

function makeTileTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#141a22";
  ctx.fillRect(0, 0, 512, 512);

  const n = 4;
  const size = 512 / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = 78 + Math.floor(Math.random() * 30);
      ctx.fillStyle = `rgb(${v}, ${v + 5}, ${v + 12})`;
      ctx.fillRect(x * size + 3, y * size + 3, size - 6, size - 6);
      ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
      ctx.fillRect(x * size + 3, y * size + 3, size - 6, 3);
      ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
      ctx.fillRect(x * size + 3, y * size + size - 6, size - 6, 3);
    }
  }

  // a little grain so the tiles are not perfectly flat
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
  }

  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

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

const tileTexture = makeTileTexture();
tileTexture.repeat.set(12, 12);

const dirtTexture = makeDirtTexture();
dirtTexture.repeat.set(48, 48);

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

/* ------------------------------------------------------------------ */
/* Terrain: low hills, grass and rocks outside the plaza               */
/* ------------------------------------------------------------------ */

function terrainHeight(x, z) {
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

// a scatter of rocks, instanced
{
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x3a3a36,
    roughness: 0.95,
    metalness: 0.05,
  });
  const COUNT = 46;
  const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), rockMat, COUNT);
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
const plaza = new THREE.Mesh(
  new THREE.CircleGeometry(26, 64),
  new THREE.MeshStandardMaterial({
    map: tileTexture,
    color: 0xe6edf5,
    roughness: 0.45,
    metalness: 0.35,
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

/* ------------------------------------------------------------------ */
/* Buildings ring                                                      */
/* ------------------------------------------------------------------ */

function makeWindowTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, 128, 256);

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 8; x++) {
      const r = Math.random();
      if (r < 0.42) {
        const warm = Math.random() < 0.78;
        const a = 0.3 + Math.random() * 0.55;
        ctx.fillStyle = warm
          ? `rgba(255, 214, 150, ${a})`
          : `rgba(170, 220, 255, ${a})`;
        ctx.fillRect(x * 16 + 4, y * 16 + 4, 9, 9);
      }
    }
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

const windowTexture = makeWindowTexture();


/* ------------------------------------------------------------------ */

const buildings = [];
const rng = mulberry32(worldSeed);

const towerStone = new THREE.MeshStandardMaterial({
  color: 0x18222c,
  roughness: 0.9,
  metalness: 0.1,
});
const roofMat = new THREE.MeshStandardMaterial({
  color: 0x121a22,
  roughness: 0.8,
  metalness: 0.2,
});

const towerSpecs = [];
for (let i = 0; i < 46; i++) {
  const angle = (i / 46) * Math.PI * 2 + rng() * 0.25;
  const radius = 22 + rng() * 22;
  const w = 3.2 + rng() * 3.6;
  const d = 3.2 + rng() * 3.6;
  const h = 7 + rng() * 22;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  const tierH = h > 16 ? 2.5 + rng() * 3 : 0;
  const top = h + tierH;
  const mastH = 3 + rng() * 4;
  towerSpecs.push({ x, z, w, d, h, tierH, top, mastH, i });
  buildings.push({ x, z, w, d, h });
}

{
  const dummy = new THREE.Object3D();

  // one shared facade material for every tower (window map, fixed repeat)
  windowTexture.repeat.set(2, 4);
  const facade = new THREE.MeshStandardMaterial({
    color: 0x1b2632,
    roughness: 0.82,
    metalness: 0.12,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.85,
    emissiveMap: windowTexture,
  });

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
  const sphereGeo = new THREE.SphereGeometry(1, 8, 6);

  const make = (geo, mat, count) => {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  const place = (mesh, index, x, y, z, sx, sy, sz, ry = 0) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  };

  const n = towerSpecs.length;
  const shafts = make(boxGeo, facade, n);
  const plinths = make(boxGeo, towerStone, n);
  const cornices = make(boxGeo, towerStone, n);
  const roofs = make(boxGeo, roofMat, n);
  const masts = make(cylinderGeo, roofMat, n);

  const tiers = make(
    boxGeo,
    facade,
    towerSpecs.filter((t) => t.tierH > 0).length
  );
  let ti = 0;

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: new THREE.Color(0xff5a3c),
    emissiveIntensity: 3.5,
  });
  const beacons = make(sphereGeo, beaconMat, n);

  const bandSpecs = towerSpecs.filter((t) => t.i % 3 === 0);
  const bandAmber = make(
    boxGeo,
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0xffc27a),
      emissiveIntensity: 1.4,
    }),
    bandSpecs.filter((t) => t.i % 2).length
  );
  const bandCyan = make(
    boxGeo,
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0x7dd3fc),
      emissiveIntensity: 1.4,
    }),
    bandSpecs.filter((t) => !(t.i % 2)).length
  );
  let ba = 0;
  let bc = 0;

  for (let k = 0; k < n; k++) {
    const t = towerSpecs[k];
    place(shafts, k, t.x, t.h / 2, t.z, t.w, t.h, t.d);
    place(plinths, k, t.x, 1.1, t.z, t.w + 1.1, 2.2, t.d + 1.1);
    place(cornices, k, t.x, t.h - 0.5, t.z, t.w + 0.5, 0.45, t.d + 0.5);
    place(roofs, k, t.x, t.top + 0.55, t.z, t.w * 0.45, 1.1, t.d * 0.45);
    place(masts, k, t.x, t.top + 1.1 + t.mastH / 2, t.z, 0.06, t.mastH, 0.06);
    place(beacons, k, t.x, t.top + 1.1 + t.mastH, t.z, 0.11, 0.11, 0.11);

    if (t.tierH > 0) {
      place(tiers, ti++, t.x, t.h + t.tierH / 2, t.z, t.w * 0.72, t.tierH, t.d * 0.72);
    }

    if (t.i % 3 === 0) {
      if (t.i % 2) place(bandAmber, ba++, t.x, t.h - 1.4, t.z, t.w + 0.08, 0.12, t.d + 0.08);
      else place(bandCyan, bc++, t.x, t.h - 1.4, t.z, t.w + 0.08, 0.12, t.d + 0.08);
    }
  }

  for (const m of [shafts, plinths, cornices, roofs, masts, tiers, beacons, bandAmber, bandCyan]) {
    m.instanceMatrix.needsUpdate = true;
  }
}

setLoading(45, "Raising the towers…");

/* ------------------------------------------------------------------ */
/* Station pads                                                        */
/* ------------------------------------------------------------------ */

function makeGlowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const glowTexture = makeGlowTexture();

// a flat glow lying on the floor, reading as a wet reflection of the light above
function addLightPool(x, z, color, size, opacity) {
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: glowTexture,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(x, 0.05, z);
  pool.scale.set(size, size, 1);
  scene.add(pool);
  return pool;
}

function addGlow(x, y, z, color, size, opacity = 0.8) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sprite.position.set(x, y, z);
  sprite.scale.set(size, size, 1);
  scene.add(sprite);
  return sprite;
}

function makeLabel(text) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.font = "600 56px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#e0e7ff";
  ctx.fillText(text, 256, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  sprite.scale.set(5.2, 1.3, 1);
  return sprite;
}

for (const st of STATIONS) {
  const [x, , z] = st.pos;

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 1.7, 0.12, 40),
    new THREE.MeshStandardMaterial({
      color: 0x0a0c14,
      emissive: new THREE.Color(st.color),
      emissiveIntensity: 0.3,
    })
  );
  pad.position.set(x, 0.06, z);
  scene.add(pad);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.9, 0.04, 12, 64),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(st.color),
      emissiveIntensity: 1.1,
    })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.5, z);
  scene.add(ring);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 3.2, 8),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(st.color),
      emissiveIntensity: 0.8,
    })
  );
  pillar.position.set(x, 1.6, z);
  scene.add(pillar);

  const label = makeLabel(st.label);
  label.position.set(x, 3.9, z);
  scene.add(label);

  const light = new THREE.PointLight(st.color, 9, 18, 2);
  light.position.set(x, 3.2, z);
  scene.add(light);

  addGlow(x, 1.2, z, st.color, 7, 0.5);
  addLightPool(x, z, st.color, 10, 0.28);

  st.mesh = pad;
}

setLoading(60, "Setting the stations…");

/* ------------------------------------------------------------------ */
/* The castle, the lamps and the floating debris                       */
/* ------------------------------------------------------------------ */

function buildDoomCastle() {
  const g = new THREE.Group();

  const winTex = windowTexture.clone();
  winTex.needsUpdate = true;
  winTex.repeat.set(6, 6);

  const stone = new THREE.MeshStandardMaterial({
    color: 0x0a1410,
    roughness: 0.7,
    metalness: 0.45,
    emissive: new THREE.Color(0x9dffc4),
    emissiveIntensity: 0.55,
    emissiveMap: winTex,
  });

  const keep = new THREE.Mesh(new THREE.BoxGeometry(26, 22, 16), stone);
  keep.position.y = 11;
  g.add(keep);

  const towers = [
    [-15, 30, 7],
    [15, 30, 7],
    [-15, 18, 5],
    [15, 18, 5],
  ];
  for (const [x, h, r] of towers) {
    for (const z of [-7, 7]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, h, 12), stone);
      t.position.set(x, h / 2, z);
      g.add(t);

      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(r * 1.25, 7, 12),
        new THREE.MeshStandardMaterial({
          color: 0x060f0b,
          roughness: 0.5,
          metalness: 0.6,
          emissive: new THREE.Color(0x16a34a),
          emissiveIntensity: 1.1,
        })
      );
      cap.position.set(x, h + 3.5, z);
      g.add(cap);
    }
  }

  // the tall spire over the keep, with a green eye
  const spire = new THREE.Mesh(new THREE.ConeGeometry(6, 22, 8), stone);
  spire.position.y = 33;
  g.add(spire);

  const eye = new THREE.Mesh(
    new THREE.SphereGeometry(1.6, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0xffb347),
      emissiveIntensity: 4,
    })
  );
  eye.position.set(0, 34, 6.5);
  g.add(eye);

  const glow = new THREE.PointLight(0xffb347, 90, 70, 2);
  glow.position.set(0, 24, 12);
  g.add(glow);

  return g;
}

const castle = buildDoomCastle();
castle.position.set(0, 0, -62);
scene.add(castle);

// lamps round the plaza
const lampMat = new THREE.MeshStandardMaterial({
  color: 0x000000,
  emissive: new THREE.Color(0xffd9a0),
  emissiveIntensity: 3.2,
});

// soft additive cone under each lamp so the light reads as volume
const lampConeMat = new THREE.MeshBasicMaterial({
  color: 0xffd9a0,
  transparent: true,
  opacity: 0.022,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const poleMat = new THREE.MeshStandardMaterial({ color: 0x0b1510, roughness: 0.6, metalness: 0.7 });

for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2 + 0.4;
  const x = Math.cos(a) * 19;
  const z = Math.sin(a) * 19;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4.6, 8), poleMat);
  pole.position.set(x, 2.3, z);
  scene.add(pole);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), lampMat);
  bulb.position.set(x, 4.8, z);
  scene.add(bulb);

  addGlow(x, 4.8, z, 0xffd9a0, 4.2, 0.75);
  addLightPool(x, z, 0xffd9a0, 11, 0.34);

  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(1.7, 4.2, 18, 1, true),
    lampConeMat
  );
  cone.position.set(x, 2.5, z);
  scene.add(cone);

  if (i % 4 === 0) {
    const l = new THREE.PointLight(0xffd9a0, 26, 28, 2);
    l.position.set(x, 4.8, z);
    scene.add(l);
  }
}

// debris drifting above the ruins
const debris = [];
{
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x0d1a13,
    roughness: 0.9,
    metalness: 0.2,
    emissive: new THREE.Color(0x0a2a19),
    emissiveIntensity: 0.4,
  });
  for (let i = 0; i < 26; i++) {
    const size = 0.6 + Math.random() * 1.8;
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), rockMat);
    const a = Math.random() * Math.PI * 2;
    const r = 16 + Math.random() * 46;
    rock.position.set(Math.cos(a) * r, 10 + Math.random() * 26, Math.sin(a) * r);
    rock.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    rock.userData.spin = (Math.random() - 0.5) * 0.25;
    rock.userData.baseY = rock.position.y;
    rock.userData.phase = Math.random() * Math.PI * 2;
    scene.add(rock);
    debris.push(rock);
  }
}

function driftDebris(dt, t) {
  for (const r of debris) {
    r.rotation.y += r.userData.spin * dt;
    r.rotation.x += r.userData.spin * 0.5 * dt;
    r.position.y = r.userData.baseY + Math.sin(t * 0.4 + r.userData.phase) * 0.8;
  }
}

/* ------------------------------------------------------------------ */
/* Station guardians — animated characters standing on each pad       */
/* ------------------------------------------------------------------ */


const guides = [];
let activeGuide = null;

carLoader.load(
  `${ASSET_BASE}models/guardian.glb`,
  (gltf) => {
    for (const st of STATIONS) {
      const model = cloneSkinned(gltf.scene);

      model.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material && o.material.name === "Main") {
          o.material = o.material.clone();
          o.material.color.setHex(st.color);
          o.material.emissive = new THREE.Color(st.color);
          o.material.emissiveIntensity = 0.35;
        }
      });

      // the skinned bounding box of this rig reads far too large, so use a
      // fixed scale instead (the armature carries a 100x scale internally)
      const scale = 0.82;
      model.scale.setScalar(scale);
      model.position.y = 0;

      // glowing eyes: the rig's dark material picks up the station colour
      model.traverse((o) => {
        if (o.isMesh && o.material && o.material.name === "Black") {
          o.material = o.material.clone();
          o.material.color.setHex(0x1a1206);
          o.material.emissive = new THREE.Color(0xfff0c4);
          o.material.emissiveIntensity = 1.5;
        }
      });

      const group = new THREE.Group();
      group.add(model);

      // soft aura behind the figure
      const aura = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color: st.color,
          transparent: true,
          opacity: 0.07,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      aura.position.set(0, 1.25, -0.1);
      aura.scale.set(3.4, 3.4, 1);
      group.add(aura);

      // a rune ring turning slowly above the head
      const rune = new THREE.Mesh(
        new THREE.TorusGeometry(0.8, 0.018, 6, 48),
        new THREE.MeshStandardMaterial({
          color: 0x000000,
          emissive: new THREE.Color(st.color),
          emissiveIntensity: 0.8,
        })
      );
      rune.rotation.x = Math.PI / 2;
      rune.position.y = 2.45;
      group.add(rune);

      group.position.set(st.pos[0], 0, st.pos[2]);
      scene.add(group);

      const mixer = new THREE.AnimationMixer(model);
      const clips = {};
      for (const clip of gltf.animations) {
        clips[clip.name] = mixer.clipAction(clip);
      }
      if (clips.Idle) clips.Idle.play();

      guides.push({ st, mesh: group, mixer, clips, aura, rune, awake: false, state: "Idle" });
    }
  },
  undefined,
  (err) => console.warn("guardian model failed to load", err)
);

function setGuideClip(g, name) {
  if (!g.clips || !g.clips[name] || g.state === name) return;
  const from = g.clips[g.state];
  const to = g.clips[name];
  to.reset().play();
  if (from) to.crossFadeFrom(from, 0.25, false);
  g.state = name;
}

function updateGuides(dt, t) {
  const pt = playerBody.translation();
  for (const g of guides) {
    const m = g.mesh;
    if (g.awake) {
      m.rotation.y = Math.atan2(pt.x - m.position.x, pt.z - m.position.z);
    } else {
      m.rotation.y += dt * 0.25;
    }
    if (g.rune) g.rune.rotation.z += dt * (g.awake ? 1.6 : 0.5);
    if (g.aura) {
      g.aura.material.opacity = g.awake
        ? 0.16 + Math.sin(t * 5) * 0.04
        : 0.07 + Math.sin(t * 1.4 + m.position.x) * 0.02;
    }
    if (g.mixer) g.mixer.update(dt);
  }
}

/* ------------------------------------------------------------------ */
/* Doom monument — the hooded mask at the centre of the plaza          */
/* ------------------------------------------------------------------ */

const DOOM_GOLD = 0xffb347;

function buildDoomMonument() {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({
    color: 0x0a120e,
    roughness: 0.4,
    metalness: 0.85,
    emissive: new THREE.Color(0x062014),
    emissiveIntensity: 0.8,
  });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 1.0, 24), metal);
  plinth.position.y = 0.5;
  g.add(plinth);

  const step = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 0.8, 24), metal);
  step.position.y = 1.4;
  g.add(step);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.06, 12, 64),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(DOOM_GOLD),
      emissiveIntensity: 1.3,
    })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.6;
  g.add(ring);

  const cloak = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.0, 5.2, 10), metal);
  cloak.position.y = 4.4;
  g.add(cloak);

  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), metal);
  shoulders.scale.set(1.15, 0.55, 0.9);
  shoulders.position.y = 6.9;
  g.add(shoulders);

  const hood = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.6, 12), metal);
  hood.position.y = 9.2;
  g.add(hood);

  const mask = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0x8b968f, roughness: 0.45, metalness: 0.9 })
  );
  mask.scale.set(0.8, 1.05, 0.62);
  mask.position.set(0, 8.25, 0.5);
  g.add(mask);

  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: new THREE.Color(DOOM_GOLD),
    emissiveIntensity: 5,
  });
  for (const sx of [-0.32, 0.32]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.06), eyeMat);
    eye.position.set(sx, 8.5, 1.28);
    eye.rotation.z = sx < 0 ? 0.25 : -0.25;
    g.add(eye);
  }

  const light = new THREE.PointLight(DOOM_GOLD, 14, 26, 2);
  light.position.set(0, 4.5, 3.5);
  g.add(light);

  /* ---- extra detail: a proper hooded figure ---- */

  // a lower step and a rune band round the plinth
  const stepLow = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.5, 0.4, 24), metal);
  stepLow.position.y = 0.2;
  g.add(stepLow);

  const runeBand = new THREE.Mesh(
    new THREE.TorusGeometry(3.72, 0.05, 8, 64),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(DOOM_GOLD),
      emissiveIntensity: 1.6,
    })
  );
  runeBand.rotation.x = Math.PI / 2;
  runeBand.position.y = 1.0;
  g.add(runeBand);

  // cloak folds: a ring of thin vertical ridges down the robe
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const fold = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.12, 4.6, 6),
      metal
    );
    fold.position.set(Math.cos(a) * 1.55, 4.4, Math.sin(a) * 1.55);
    fold.rotation.y = -a;
    g.add(fold);
  }

  // chest plate and a golden clasp
  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.5), metal);
  chest.position.set(0, 6.4, 0.85);
  g.add(chest);

  const clasp = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.3, 0),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(DOOM_GOLD),
      emissiveIntensity: 2.6,
    })
  );
  clasp.position.set(0, 6.5, 1.15);
  g.add(clasp);

  // shoulder spikes
  for (const sx of [-1, 1]) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.4, 8), metal);
    spike.position.set(sx * 1.5, 7.5, 0);
    spike.rotation.z = sx * -0.5;
    g.add(spike);

    // arms hanging at the sides
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 3.2, 8), metal);
    arm.position.set(sx * 1.75, 5.4, 0.1);
    arm.rotation.z = sx * 0.12;
    g.add(arm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), metal);
    hand.position.set(sx * 1.95, 3.7, 0.1);
    g.add(hand);
  }

  // a crown of spikes round the hood
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 5), metal);
    spike.position.set(Math.cos(a) * 0.85, 10.1, Math.sin(a) * 0.85 - 0.15);
    spike.rotation.z = Math.cos(a) * 0.4;
    spike.rotation.x = -Math.sin(a) * 0.4;
    g.add(spike);
  }

  // brow ridge and jaw line on the mask
  const brow = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.2), metal);
  brow.position.set(0, 8.95, 1.0);
  g.add(brow);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 0.25), metal);
  jaw.position.set(0, 7.75, 0.95);
  g.add(jaw);

  /* ---- a second detail layer: collar, belt, boots, orb ---- */

  const collar = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.16, 8, 32), metal);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 7.6, 0);
  g.add(collar);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.32, 0.4, 16), metal);
  belt.position.y = 3.5;
  g.add(belt);

  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.42, 0.2),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(DOOM_GOLD),
      emissiveIntensity: 1.8,
    })
  );
  buckle.position.set(0, 3.5, 1.2);
  g.add(buckle);

  // knee plates and boots
  for (const sx of [-1, 1]) {
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), metal);
    knee.position.set(sx * 0.62, 2.35, 0.28);
    g.add(knee);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.9), metal);
    boot.position.set(sx * 0.62, 2.1, 0.28);
    g.add(boot);
  }

  // a glowing orb held between the hands
  const orb = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.42, 1),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(DOOM_GOLD),
      emissiveIntensity: 2.2,
    })
  );
  orb.position.set(0, 3.4, 1.4);
  g.add(orb);

  // a hood rim so the cowl reads as fabric, not a cone
  const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.12, 8, 32), metal);
  hoodRim.rotation.x = Math.PI / 2;
  hoodRim.position.set(0, 8.05, 0.15);
  g.add(hoodRim);

  return g;
}

const monument = buildDoomMonument();
monument.position.set(0, 0, -2);
scene.add(monument);

setLoading(70, "Raising the monument…");

// the sky rift — a glowing green ring hanging over the plaza
const rift = new THREE.Mesh(
  new THREE.TorusGeometry(26, 0.45, 16, 96),
  new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: new THREE.Color(DOOM_GOLD),
    emissiveIntensity: 2.4,
  })
);
rift.position.set(0, 44, -30);
rift.rotation.x = Math.PI * 0.12;
scene.add(rift);

/* ------------------------------------------------------------------ */
/* Embers drifting up through the ruins                                */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/* Birds circling over the plaza                                       */
/* ------------------------------------------------------------------ */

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
scene.add(strikeLight);

let strikeT = 0;
let strikeTimer = 2;

function lightningStrike() {
  const pt = playerBody.translation();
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
  flashLevel = 1;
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
    0.55 + nightFactor * -0.25,
    0.6 + nightFactor * -0.28,
    0.7 + nightFactor * -0.3
  );
}

/* ------------------------------------------------------------------ */
/* A relic that only shows itself in fog or snow                       */
/* ------------------------------------------------------------------ */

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
  const visible = weather === 3 || weather === 4;
  secret.group.visible = visible;
  if (!visible) return;

  secret.group.rotation.y += dt * 0.9;
  secret.group.position.y = secret.pos.y + Math.sin(t * 1.6) * 0.2;

  const pt = playerBody.translation();
  if (Math.hypot(pt.x - secret.pos.x, pt.z - secret.pos.z) < 2.4) {
    secret.taken = true;
    secret.group.visible = false;
    burstAt(secret.pos.x, 0.4, secret.pos.z, 0x9fe8ff);
    sfx.pickup();
    setObjective("Secret found — the relic answers only to fog and snow");
  }
}

/* ------------------------------------------------------------------ */
/* The car                                                             */
/* ------------------------------------------------------------------ */

const CAR = {
  start: new THREE.Vector3(5.5, 0.95, 8.5),
  maxSpeed: 24,
  reverseSpeed: 8,
  accel: 15,
  brake: 30,
  drag: 0.45,
};

function buildCarMesh() {
  const group = new THREE.Group();
  const tails = [];

  const paint = new THREE.MeshStandardMaterial({
    color: 0x141824,
    metalness: 0.75,
    roughness: 0.35,
    emissive: new THREE.Color(0x0b1224),
    emissiveIntensity: 0.5,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 4.2), paint);
  body.position.y = 0;
  body.userData.placeholder = true;
  group.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.5, 2.0),
    new THREE.MeshStandardMaterial({
      color: 0x0b1020,
      metalness: 0.5,
      roughness: 0.15,
      emissive: new THREE.Color(0x1e293b),
      emissiveIntensity: 0.7,
    })
  );
  cabin.position.set(0, 0.5, -0.15);
  cabin.userData.placeholder = true;
  group.add(cabin);

  // underglow
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.06, 3.9),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 3,
    })
  );
  glow.position.y = -0.42;
  group.add(glow);

  // headlights
  for (const x of [-0.6, 0.6]) {
    const light = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.12, 0.06),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(0xfff6c8),
        emissiveIntensity: 4,
      })
    );
    light.position.set(x, 0.02, 2.12);
    group.add(light);

    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.12, 0.06),
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissive: new THREE.Color(0xff2d55),
        emissiveIntensity: 3,
      })
    );
    tail.position.set(x, 0.02, -2.12);
    group.add(tail);
    tails.push(tail);
  }

  // wheels
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x0a0a0a,
    roughness: 0.9,
  });
  const wheels = [];
  for (const [x, z] of [
    [-0.98, 1.35],
    [0.98, 1.35],
    [-0.98, -1.35],
    [0.98, -1.35],
  ]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(x, -0.15, z);
    w.userData.placeholder = true;
    group.add(w);
    wheels.push(w);
  }

  // headlight cones
  const beam = new THREE.SpotLight(0xfff6c8, 40, 26, 0.5, 0.6, 1.4);
  beam.position.set(0, 0.1, 2.0);
  beam.target.position.set(0, -0.6, 12);
  group.add(beam);
  group.add(beam.target);

  return { group, wheels, tails };
}

const carMesh = buildCarMesh();
scene.add(carMesh.group);

// the real car: three.js's Ferrari 458 glb (MIT), swapped in over the placeholder
carLoader.load(
  `${ASSET_BASE}models/car.glb`,
  (gltf) => {
    const model = gltf.scene;

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = 4.2 / Math.max(size.x, size.z);
    model.scale.setScalar(scale);
    model.rotation.y = Math.PI; // the model faces -z, our car faces +z

    const box2 = new THREE.Box3().setFromObject(model);
    const centre = new THREE.Vector3();
    box2.getCenter(centre);
    model.position.x -= centre.x;
    model.position.z -= centre.z;
    model.position.y -= box2.min.y + 0.45; // wheels on the ground

    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      if (o.material) o.material.envMapIntensity = 1.4;
    });

    model.traverse((o) => {
      if (/^wheel_(fl|fr|rl|rr)$/.test(o.name)) carMesh.wheels.push(o);
    });

    carMesh.group.traverse((o) => {
      if (o.userData.placeholder) o.visible = false;
    });

    carMesh.group.add(model);
  },
  undefined,
  (err) => console.warn("car model failed to load", err)
);

/* ------------------------------------------------------------------ */
/* Contact shadow under the hero + drifting dust motes                 */
/* ------------------------------------------------------------------ */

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
const torchPool = addLightPool(0, 0, 0xffd9a0, 5.5, 0);
torchPool.visible = false;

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
  const p = playerBody.translation();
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

/* ------------------------------------------------------------------ */
/* The hero — an animated character (three.js Soldier, MIT)            */
/* ------------------------------------------------------------------ */

let hero = null;
let heroMixer = null;
const heroActions = {};
let heroState = "Idle";
let heroSpeed = 0;
let heroDirX = 0;
let heroDirZ = 0;

/* a torch the hero carries once the light goes */
let torchOn = true;
const torchGroup = new THREE.Group();
{
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.05, 0.55, 8),
    new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.85, metalness: 0.3 })
  );
  const head = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.05, 0.14, 8),
    new THREE.MeshStandardMaterial({
      color: 0x111111,
      emissive: new THREE.Color(0xffb347),
      emissiveIntensity: 2.4,
    })
  );
  head.position.y = 0.33;
  torchGroup.add(handle, head);
  torchGroup.position.set(0.36, 1.02, 0.26);
  torchGroup.rotation.x = 0.4;
}
const torchLight = new THREE.SpotLight(0xffd9a0, 0, 30, 0.52, 0.45, 1.1);
torchLight.position.set(0.3, 1.25, 0.3);
torchLight.target.position.set(0.3, 0.5, 10);

carLoader.load(
  `${ASSET_BASE}models/hero.glb`,
  (gltf) => {
    const model = gltf.scene;

    // work out which way the model faces from where the visor sits
    const rootBox = new THREE.Box3().setFromObject(model);
    const visor = model.getObjectByName("vanguard_visor");
    let facesPlusZ = true;
    if (visor) {
      const vb = new THREE.Box3().setFromObject(visor);
      const vc = vb.getCenter(new THREE.Vector3());
      const rc = rootBox.getCenter(new THREE.Vector3());
      facesPlusZ = vc.z >= rc.z;
    }

    const height = rootBox.max.y - rootBox.min.y;
    const scale = 1.85 / height;
    model.scale.setScalar(scale);
    model.position.y = -rootBox.min.y * scale;

    if (!facesPlusZ) model.rotation.y = Math.PI;

    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material) o.material.envMapIntensity = 1.2;
      }
    });

    hero = new THREE.Group();
    hero.add(model);
    hero.add(torchGroup);
    hero.add(torchLight);
    hero.add(torchLight.target);
    scene.add(hero);

    heroMixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      if (clip.name === "Idle" || clip.name === "Walk" || clip.name === "Run") {
        heroActions[clip.name] = heroMixer.clipAction(clip);
      }
    }
    if (heroActions.Idle) {
      heroActions.Idle.play();
      heroState = "Idle";
    }
  },
  undefined,
  (err) => console.warn("hero model failed to load", err)
);

function updateHero(dt) {
  const t = playerBody.translation();

  // contact shadow: follows the feet, fades and widens as the hero leaves the ground
  const feetY = t.y - 0.95;
  const lift = Math.max(0, feetY);
  contactShadow.position.x = t.x;
  contactShadow.position.z = t.z;
  contactShadow.material.opacity = Math.max(0, 0.75 - lift * 0.5);
  const k = 1 + lift * 0.35;
  contactShadow.scale.set(k, k, 1);
  contactShadow.visible = !driving;

  if (!hero) return;

  hero.position.set(t.x, t.y - 0.95, t.z);
  hero.visible = !driving;

  // airborne lean, a squash and a puff of dust on landing
  const grounded = charCtrl.computedGrounded();
  if (grounded) {
    // only a real fall kicks up dust — walking over the plaza used to trigger it
    if (!wasGrounded && airTime > 0.25) {
      burstAt(t.x, 0.12, t.z, 0xffd9a0);
      landSquash = 0.26;
    }
    airTime = 0;
  } else {
    airTime += dt;
  }
  wasGrounded = grounded;
  hero.rotation.x = grounded ? 0 : -0.16;
  if (landSquash > 0) {
    landSquash -= dt;
    hero.scale.y = 1 - Math.sin(Math.max(landSquash, 0) * 12) * 0.12;
  } else {
    hero.scale.y = 1;
  }

  // the torch comes out once the sun is down, or whenever you switch it on
  const torchLit = torchOn && nightFactor > 0.15 && !driving;
  torchGroup.visible = torchLit;
  torchLight.intensity = torchLit
    ? (24 + nightFactor * 14) * (0.88 + Math.random() * 0.24)
    : 0;

  torchPool.visible = torchLit;
  if (torchLit) {
    torchPool.position.x = t.x + Math.sin(hero.rotation.y) * 2.2;
    torchPool.position.z = t.z + Math.cos(hero.rotation.y) * 2.2;
    torchPool.material.opacity = 0.1 + Math.sin(clock.elapsedTime * 7) * 0.02;
  }

  // face the way you are moving, otherwise the way you are looking
  let targetYaw = hero.rotation.y;
  if (heroSpeed > 0.4) {
    targetYaw = Math.atan2(heroDirX, heroDirZ);
  } else if (!driving) {
    camera.getWorldDirection(tmpA);
    tmpA.y = 0;
    if (tmpA.lengthSq() > 0.001) targetYaw = Math.atan2(tmpA.x, tmpA.z);
  }

  let diff = targetYaw - hero.rotation.y;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  hero.rotation.y += diff * Math.min(1, dt * 12);

  // pick the clip that matches the speed
  const want = heroSpeed > 5.8 ? "Run" : heroSpeed > 0.4 ? "Walk" : "Idle";
  if (want !== heroState && heroActions[want]) {
    const from = heroActions[heroState];
    const to = heroActions[want];
    to.reset().play();
    if (from) to.crossFadeFrom(from, 0.2, false);
    heroState = want;
  }

  if (heroMixer) heroMixer.update(dt);
}

/* ------------------------------------------------------------------ */
/* Rapier physics (WASM)                                               */
/* ------------------------------------------------------------------ */

await RAPIER.init();

setLoading(85, "Compiling physics…");
const world = new RAPIER.World({ x: 0, y: -22, z: 0 });

// ground: a flat slab under the plaza ...
world.createCollider(
  RAPIER.ColliderDesc.cuboid(120, 0.5, 120).setTranslation(0, -0.5, 0)
);

// ... and a heightfield for the hills, built from the same terrainHeight()
{
  const N = 96;
  const SIZE = 420;
  const heights = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i <= N; i++) {
      const x = -SIZE / 2 + (i / N) * SIZE;
      const z = -SIZE / 2 + (j / N) * SIZE;
      heights[j * (N + 1) + i] = terrainHeight(x, z);
    }
  }
  const hf = RAPIER.ColliderDesc.heightfield(N, N, heights, {
    x: SIZE,
    y: 1,
    z: SIZE,
  }).setTranslation(0, -0.03, 0);
  world.createCollider(hf);
}

// buildings
for (const b of buildings) {
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(b.w / 2, b.h / 2, b.d / 2).setTranslation(
      b.x,
      b.h / 2,
      b.z
    )
  );
}

// monument collider
world.createCollider(
  RAPIER.ColliderDesc.cylinder(5.5, 3.3).setTranslation(0, 5.5, -2)
);

const playerBody = world.createRigidBody(
  RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1.1, 12)
);
const playerCollider = world.createCollider(
  RAPIER.ColliderDesc.capsule(0.6, 0.35),
  playerBody
);

const charCtrl = world.createCharacterController(0.05);
charCtrl.enableAutostep(0.4, 0.2, true);
charCtrl.enableSnapToGround(0.4);
charCtrl.setApplyImpulsesToDynamicBodies(true);

const EYE = 0.9;

// the car body: dynamic, rotations locked, yaw set by hand
const carBody = world.createRigidBody(
  RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(CAR.start.x, CAR.start.y, CAR.start.z)
    .setLinearDamping(0.6)
    .setAngularDamping(5)
    .setCcdEnabled(true)
);
carBody.lockRotations(true, true);
world.createCollider(
  RAPIER.ColliderDesc.cuboid(0.95, 0.45, 2.1).setMass(900),
  carBody
);

let carYaw = 0;
let carSpeed = 0;
let driving = false;

setLoading(93, "Warming the engine…");

/* ------------------------------------------------------------------ */
/* Controls                                                            */
/* ------------------------------------------------------------------ */

const controls = new PointerLockControls(camera, document.body);

const keys = new Set();
window.addEventListener("keydown", (e) => {
  keys.add(e.code);
  if (e.code === "KeyE") tryInteract();
  if (e.code === "Escape") {
    closePanel();
    toggleHelp(false);
  }
  if (e.code === "KeyH") toggleHelp();
  if (e.code === "KeyG") setWeather(weather + 1);
  if (e.code === "KeyM") toggleTravel();
  if (e.code === "KeyP") togglePhoto();
  if (e.code === "KeyN") toggleMute();
  if (e.code === "KeyV") toggleFullscreen();
  if (e.code === "KeyT") {
    torchOn = !torchOn;
    sfx.torch();
  }
  if (e.code === "KeyF") blast();
  if (e.code === "KeyQ") portalHop();
  if (e.code === "Space" && !driving) jump();
  if (e.code === "ShiftLeft" && !driving) dash();
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

const helpEl = document.getElementById("help");
const helpBtn = document.getElementById("help-btn");
const helpClose = document.getElementById("help-close");

let photoMode = false;
const photoHint = document.getElementById("photo-hint");

function togglePhoto() {
  photoMode = !photoMode;
  document.body.classList.toggle("photo", photoMode);
  if (photoHint) photoHint.classList.toggle("hidden", !photoMode);
}

let muted = false;
function toggleMute() {
  if (!audioCtx) return;
  muted = !muted;
  if (muted) audioCtx.suspend();
  else audioCtx.resume();
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.();
}

const travelEl = document.getElementById("travel");
const travelList = document.getElementById("travel-list");

function buildTravel() {
  if (!travelList || travelList.childElementCount) return;
  STATIONS.forEach((st, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `<span>${i + 1} · ${st.label}</span><span>${st.guide}</span>`;
    b.addEventListener("click", () => travelTo(st));
    travelList.appendChild(b);
  });
}

function toggleTravel(force) {
  if (!travelEl) return;
  const show = force !== undefined ? force : travelEl.classList.contains("hidden");
  buildTravel();
  travelEl.classList.toggle("hidden", !show);
  if (show) {
    if (!mobileActive) controls.unlock();
  } else if (!mobileActive) {
    controls.lock();
  }
}

function travelTo(st) {
  playerBody.setTranslation({ x: st.pos[0] + 2.6, y: 1.1, z: st.pos[2] + 2.6 }, true);
  toggleTravel(false);
}

function toggleHelp(force) {
  const show = force !== undefined ? force : helpEl.classList.contains("hidden");
  helpEl.classList.toggle("hidden", !show);
}

if (helpBtn) helpBtn.addEventListener("click", () => toggleHelp());
if (helpClose) helpClose.addEventListener("click", () => toggleHelp(false));

const startEl = document.getElementById("start");
const startBtn = document.getElementById("start-btn");
startBtn.addEventListener("click", () => {
  initAudio();
  if (!game.started) {
    game.started = true;
    game.startAt = performance.now();
  }
  if (isTouch) startMobile();
  else controls.lock();
});
controls.addEventListener("lock", () => startEl.classList.add("hidden"));
controls.addEventListener("unlock", () => {
  if (!panelOpen && !driving) startEl.classList.remove("hidden");
});

/* ------------------------------------------------------------------ */
/* Touch controls (phones)                                             */
/* ------------------------------------------------------------------ */

const isTouch =
  window.matchMedia("(pointer: coarse)").matches ||
  "ontouchstart" in window;

const touchEl = document.getElementById("touch");
const stickEl = document.getElementById("stick");
const knobEl = document.getElementById("knob");
const actBtn = document.getElementById("act");

let mobileActive = false;
let moveX = 0;
let moveZ = 0;
let lookYaw = 0;
let lookPitch = 0;

function startMobile() {
  mobileActive = true;
  startEl.classList.add("hidden");
  touchEl.classList.remove("hidden");
}

if (isTouch) {
  startBtn.textContent = "Tap to enter";
  const small = document.querySelector(".start .small");
  if (small) small.textContent = "left stick to move · drag to look · E to act";
  const hint = document.querySelector(".hint");
  if (hint) hint.style.display = "none";
}

// left thumb stick → moveX / moveZ in [-1, 1]
let stickPointer = null;
function updateStick(e) {
  const r = stickEl.getBoundingClientRect();
  const max = r.width / 2 - 14;
  let dx = e.clientX - (r.left + r.width / 2);
  let dy = e.clientY - (r.top + r.height / 2);
  const len = Math.hypot(dx, dy);
  if (len > max) {
    dx = (dx / len) * max;
    dy = (dy / len) * max;
  }
  knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
  moveX = dx / max;
  moveZ = -dy / max;
}

function endStick() {
  stickPointer = null;
  knobEl.style.transform = "translate(0, 0)";
  moveX = 0;
  moveZ = 0;
}

stickEl.addEventListener("pointerdown", (e) => {
  stickPointer = e.pointerId;
  stickEl.setPointerCapture(e.pointerId);
  updateStick(e);
});
stickEl.addEventListener("pointermove", (e) => {
  if (e.pointerId === stickPointer) updateStick(e);
});
stickEl.addEventListener("pointerup", endStick);
stickEl.addEventListener("pointercancel", endStick);

// drag on the scene to look around
let lookPointer = null;
let lookLastX = 0;
let lookLastY = 0;

canvas.addEventListener("pointerdown", (e) => {
  if (!mobileActive || e.pointerId === stickPointer) return;
  lookPointer = e.pointerId;
  lookLastX = e.clientX;
  lookLastY = e.clientY;
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId !== lookPointer) return;
  lookYaw -= (e.clientX - lookLastX) * 0.0045;
  lookPitch -= (e.clientY - lookLastY) * 0.0045;
  lookPitch = Math.max(-1.15, Math.min(1.15, lookPitch));
  lookLastX = e.clientX;
  lookLastY = e.clientY;
});
canvas.addEventListener("pointerup", (e) => {
  if (e.pointerId === lookPointer) lookPointer = null;
});
canvas.addEventListener("pointercancel", (e) => {
  if (e.pointerId === lookPointer) lookPointer = null;
});

actBtn.addEventListener("click", () => tryInteract());

const btnJump = document.getElementById("btn-jump");
const btnBlast = document.getElementById("btn-blast");
const btnDash = document.getElementById("btn-dash");
if (btnJump) btnJump.addEventListener("click", () => jump());
if (btnBlast) btnBlast.addEventListener("click", () => blast());
if (btnDash) btnDash.addEventListener("click", () => dash());

const E_VERB = isTouch ? "Tap" : "Press";

/* ------------------------------------------------------------------ */
/* Interaction                                                         */
/* ------------------------------------------------------------------ */

const promptEl = document.getElementById("prompt");
const panelGuideEl = document.getElementById("panel-guide");
const panelEmblemEl = document.getElementById("panel-emblem");
const panelEl = document.getElementById("panel");
const panelTitle = document.getElementById("panel-title");
const panelBody = document.getElementById("panel-body");
document.getElementById("panel-close").addEventListener("click", closePanel);

let nearStation = null;
let nearCar = false;
let panelOpen = false;

function openPanel(st) {
  panelTitle.textContent = st.label;
  panelGuideEl.textContent = st.guide || "";
  panelEmblemEl.textContent = st.label[0];
  panelEl.style.setProperty(
    "--accent",
    "#" + st.color.toString(16).padStart(6, "0")
  );
  panelBody.innerHTML = st.html;
  panelEl.classList.remove("hidden");
  panelOpen = true;
  sfx.panel();

  activeGuide = guides.find((g) => g.st === st) || null;
  if (activeGuide) {
    activeGuide.awake = true;
    setGuideClip(activeGuide, "Wave");
  }
  promptEl.classList.add("hidden");

  controls.unlock();
}

function closePanel() {
  if (!panelOpen) return;
  panelEl.classList.add("hidden");
  panelOpen = false;
  sfx.panel();
  if (activeGuide) {
    activeGuide.awake = false;
    setGuideClip(activeGuide, "Idle");
    activeGuide = null;
  }
  startEl.classList.add("hidden");
  if (!mobileActive) controls.lock();
}

function enterCar() {
  driving = true;
  keys.clear();
  promptEl.textContent = `${E_VERB} E — exit car`;
  promptEl.classList.remove("hidden");
  // keep pointer lock so Esc still works, but stop the walking body
  if (!mobileActive && !controls.isLocked) controls.lock();
}

function exitCar() {
  driving = false;
  const t = carBody.translation();
  // step out to the left of the car
  const side = new THREE.Vector3(Math.cos(carYaw), 0, -Math.sin(carYaw));
  playerBody.setTranslation(
    { x: t.x + side.x * 2.6, y: 1.1, z: t.z + side.z * 2.6 },
    true
  );
  carSpeed = 0;
  carBody.setLinvel({ x: 0, y: carBody.linvel().y, z: 0 }, true);
  promptEl.classList.add("hidden");
  nearCar = false;
}

function tryInteract() {
  if (panelOpen) {
    closePanel();
    return;
  }
  if (driving) {
    exitCar();
    return;
  }
  if (nearCar) {
    enterCar();
    return;
  }
  if (nearStation) openPanel(nearStation);
}

/* ------------------------------------------------------------------ */
/* Game: stones, powers, patrols, the sentinel, the timer              */
/* ------------------------------------------------------------------ */

const hud = {
  stones: document.getElementById("stat-stones"),
  time: document.getElementById("stat-time"),
  best: document.getElementById("stat-best"),
  health: document.getElementById("health-bar"),
  objective: document.getElementById("objective"),
  victory: document.getElementById("victory"),
  victoryStats: document.getElementById("victory-stats"),
};

const game = {
  stones: 0,
  total: 6,
  health: 100,
  started: false,
  startAt: 0,
  finishAt: 0,
  finished: false,
  best: Number(localStorage.getItem("p3d-best") || 0),
  gateOpen: false,
  lastHurt: -10,
  blastReady: 0,
  dashReady: 0,
  dashUntil: 0,
  portalReady: 0,
  shieldReadyAt: Infinity,
};

const POWERS = [
  "super jump",
  "dash",
  "repulsor blast",
  "portal hop",
  "car boost",
  "the gate",
];

/* ---- sound: small WebAudio synth, no files ---- */

let audioCtx = null;

function initAudio() {
  if (audioCtx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audioCtx = new AC();
  startAmbience();
  loadSoundFiles();
}

const soundBuffers = {};

async function loadSoundFiles() {
  if (!audioCtx) return;
  for (const name of ["wind", "step1", "step2", "step3", "drone"]) {
    try {
      const res = await fetch(`${ASSET_BASE}audio/${name}.wav`);
      const buf = await res.arrayBuffer();
      soundBuffers[name] = await audioCtx.decodeAudioData(buf);
    } catch {
      /* fall back to the synth */
    }
  }
  if (soundBuffers.drone) {
    const music = audioCtx.createBufferSource();
    music.buffer = soundBuffers.drone;
    music.loop = true;
    const g = audioCtx.createGain();
    g.gain.value = 0.22;
    music.connect(g).connect(audioCtx.destination);
    music.start();
  }

  if (soundBuffers.wind) {
    if (windSource) {
      try {
        windSource.stop();
      } catch {
        /* already stopped */
      }
    }
    const src = audioCtx.createBufferSource();
    src.buffer = soundBuffers.wind;
    src.loop = true;
    const g = audioCtx.createGain();
    g.gain.value = 0.55;
    src.connect(g).connect(audioCtx.destination);
    src.start();
    windSource = src;
  }
}

function blip(freq, dur, type = "sine", vol = 0.2, slideTo = null) {
  if (!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type;
  const t0 = audioCtx.currentTime;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g).connect(audioCtx.destination);
  o.start(t0);
  o.stop(t0 + dur);
}

let windSource = null;
let windGain = null;
let engineOsc = null;
let engineGain = null;
let stepTimer = 0;

function startAmbience() {
  if (!audioCtx || windSource) return;

  const len = Math.floor(audioCtx.sampleRate * 2);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

  // wind: looping noise through a low-pass filter
  windSource = audioCtx.createBufferSource();
  windSource.buffer = buf;
  windSource.loop = true;
  const filter = audioCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 380;
  const gain = audioCtx.createGain();
  gain.gain.value = 0.045;
  windGain = gain;
  windSource.connect(filter).connect(gain).connect(audioCtx.destination);
  windSource.start();

  // engine: a sawtooth whose pitch follows the car speed
  engineOsc = audioCtx.createOscillator();
  engineOsc.type = "sawtooth";
  engineOsc.frequency.value = 60;
  engineGain = audioCtx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(engineGain).connect(audioCtx.destination);
  engineOsc.start();
}

function footstep() {
  if (!audioCtx) return;

  if (soundBuffers.step1) {
    const names = ["step1", "step2", "step3"].filter((n) => soundBuffers[n]);
    const src = audioCtx.createBufferSource();
    src.buffer = soundBuffers[names[Math.floor(Math.random() * names.length)]];
    src.playbackRate.value = 0.85 + Math.random() * 0.3;
    const g = audioCtx.createGain();
    g.gain.value = 0.6;
    src.connect(g).connect(audioCtx.destination);
    src.start();
    return;
  }

  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(90 + Math.random() * 30, audioCtx.currentTime);
  g.gain.setValueAtTime(0.05, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
  o.connect(g).connect(audioCtx.destination);
  o.start();
  o.stop(audioCtx.currentTime + 0.12);
}

const sfx = {
  pickup() {
    blip(660, 0.12, "triangle", 0.25);
    setTimeout(() => blip(990, 0.18, "triangle", 0.22), 90);
  },
  jump() {
    blip(300, 0.18, "sine", 0.16, 620);
  },
  dash() {
    blip(180, 0.2, "sawtooth", 0.12, 520);
  },
  blast() {
    blip(140, 0.22, "square", 0.16, 60);
  },
  hurt() {
    blip(120, 0.25, "sawtooth", 0.2, 60);
  },
  thunder() {
    blip(55, 0.9, "sawtooth", 0.22, 30);
  },
  panel() {
    blip(520, 0.08, "sine", 0.1);
    setTimeout(() => blip(780, 0.1, "sine", 0.08), 70);
  },
  torch() {
    blip(220, 0.12, "triangle", 0.12, 480);
  },
  sentinel() {
    blip(70, 1.2, "sawtooth", 0.28, 35);
  },
  victory() {
    [523, 659, 784, 1046].forEach((f, i) =>
      setTimeout(() => blip(f, 0.5, "triangle", 0.2), i * 140)
    );
  },
};

/* ---- the six stones ---- */

// six stones round the plaza, placed from the world seed
const STONE_SPOTS = [];
{
  const sr = mulberry32(worldSeed + 17);
  const base = sr() * Math.PI * 2;
  for (let i = 0; i < 6; i++) {
    const a = base + (i / 6) * Math.PI * 2 + (sr() - 0.5) * 0.55;
    const r = 13 + sr() * 12;
    STONE_SPOTS.push([Math.cos(a) * r, 1.4, Math.sin(a) * r]);
  }
}

const stoneMat = new THREE.MeshStandardMaterial({
  color: 0x000000,
  emissive: new THREE.Color(0xffd166),
  emissiveIntensity: 3.2,
});

const stones = [];
for (const [x, y, z] of STONE_SPOTS) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), stoneMat);
  g.add(core);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.1, 0.05, 8, 32),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0xffd166),
      emissiveIntensity: 2.2,
    })
  );
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  const stoneLight = new THREE.PointLight(0xffd166, 12, 12, 2);
  g.add(stoneLight);
  g.position.set(x, y, z);
  scene.add(g);
  stones.push({
    group: g,
    core,
    ring,
    light: stoneLight,
    taken: false,
    pos: new THREE.Vector3(x, y, z),
  });
}

/* ---- patrol bots ---- */

const bots = [];
const botMat = new THREE.MeshStandardMaterial({
  color: 0x0b1410,
  metalness: 0.7,
  roughness: 0.4,
  emissive: new THREE.Color(0xef4444),
  emissiveIntensity: 0.8,
});
const botEyeMat = new THREE.MeshStandardMaterial({
  color: 0x000000,
  emissive: new THREE.Color(0xff2d55),
  emissiveIntensity: 4,
});

for (let i = 0; i < 4; i++) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 10), botMat));
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), botEyeMat);
  eye.position.set(0, 0.1, 0.5);
  g.add(eye);
  scene.add(g);
  bots.push({
    group: g,
    angle: (i / 4) * Math.PI * 2,
    radius: 13 + i * 3,
    speed: 0.22 + i * 0.05,
    height: 1.3,
    dead: false,
    respawnAt: 0,
  });
}

/* ---- the gate and the sentinel ---- */

const gate = new THREE.Mesh(
  new THREE.BoxGeometry(16, 7, 0.6),
  new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: new THREE.Color(0xffb347),
    emissiveIntensity: 2.4,
    transparent: true,
    opacity: 0.7,
  })
);
gate.position.set(0, 3.5, -50);
scene.add(gate);

const gateCollider = world.createCollider(
  RAPIER.ColliderDesc.cuboid(8, 3.5, 0.4).setTranslation(0, 3.5, -50)
);

const sentinel = new THREE.Group();
sentinel.add(
  new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.2, 1),
    new THREE.MeshStandardMaterial({
      color: 0x0a1410,
      metalness: 0.8,
      roughness: 0.3,
      emissive: new THREE.Color(0xff5a3c),
      emissiveIntensity: 0.7,
    })
  )
);
const sentinelEye = new THREE.Mesh(
  new THREE.SphereGeometry(0.6, 12, 10),
  new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: new THREE.Color(0xff5a3c),
    emissiveIntensity: 5,
  })
);
sentinelEye.position.set(0, 0, 2);
sentinel.add(sentinelEye);
const sentinelRing = new THREE.Mesh(
  new THREE.TorusGeometry(3.2, 0.1, 8, 48),
  new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: new THREE.Color(0xff5a3c),
    emissiveIntensity: 2.2,
  })
);
sentinelRing.rotation.x = Math.PI / 2;
sentinel.add(sentinelRing);
const sentinelLight = new THREE.PointLight(0xff5a3c, 0, 30, 2);
sentinel.add(sentinelLight);
sentinel.position.set(0, 5, -56);
sentinel.visible = false;
scene.add(sentinel);

let sentinelActive = false;
let sentinelShotTimer = 3;
let sentinelChargeTimer = 9;
let sentinelCharge = 0;

// glowing bolts the sentinel fires at you
const sentinelShots = [];
{
  const shotGeo = new THREE.SphereGeometry(0.32, 10, 8);
  const shotMat = new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: new THREE.Color(0xff5a3c),
    emissiveIntensity: 4,
  });
  for (let i = 0; i < 6; i++) {
    const mesh = new THREE.Mesh(shotGeo, shotMat);
    mesh.visible = false;
    scene.add(mesh);
    sentinelShots.push({ mesh, active: false, vel: new THREE.Vector3(), life: 0 });
  }
}

// everything the restore needs is declared by now
const SAVE_KEY = "p3d-save-v1";
restoreProgress();

function fireSentinelShot() {
  const shot = sentinelShots.find((x) => !x.active);
  if (!shot) return;
  const pt = playerBody.translation();
  shot.active = true;
  shot.life = 3;
  shot.mesh.visible = true;
  shot.mesh.position.copy(sentinel.position);
  shot.vel
    .set(pt.x - sentinel.position.x, pt.y + 0.6 - sentinel.position.y, pt.z - sentinel.position.z)
    .normalize()
    .multiplyScalar(18);
  blip(180, 0.18, "square", 0.14, 80);
}
let sentinelHp = 100;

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

const WEATHERS = ["Clear", "Rain", "Storm", "Fog", "Snow"];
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

/* ---- HUD helpers ---- */

function fmtTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

let lastHudKey = "";

function updateHud() {
  const ms = game.started
    ? (game.finished ? game.finishAt : performance.now()) - game.startAt
    : 0;
  const key = `${game.stones}|${Math.floor(ms / 1000)}|${Math.round(game.health)}`;
  if (key === lastHudKey) return;
  lastHudKey = key;
  hud.stones.textContent = `${game.stones} / ${game.total}`;
  hud.time.textContent = fmtTime(ms);
  hud.best.textContent = game.best ? fmtTime(game.best) : "—";
  hud.health.style.width = `${Math.max(0, game.health)}%`;
}

const sentinelBar = document.getElementById("sentinel-bar");
const sentinelFill = document.getElementById("sentinel-fill");

function updateSentinelBar() {
  if (!sentinelBar) return;
  sentinelBar.classList.toggle("hidden", !sentinelActive);
  if (sentinelActive && sentinelFill) {
    sentinelFill.style.width = `${Math.max(0, Math.min(100, sentinelHp))}%`;
  }
}

function setObjective(text) {
  if (hud.objective) hud.objective.textContent = text;
}

// the ability buttons only exist once the stone that grants them is taken
function syncPowerButtons() {
  if (btnJump) btnJump.style.display = game.stones >= 1 ? "" : "none";
  if (btnDash) btnDash.style.display = game.stones >= 2 ? "" : "none";
  if (btnBlast) btnBlast.style.display = game.stones >= 3 ? "" : "none";
}
syncPowerButtons();

/* ---- damage, pickup, powers ---- */

function hurt(amount) {
  if (game.finished) return;
  const now = performance.now() / 1000;
  if (now - game.lastHurt < 0.9) return;
  game.lastHurt = now;

  // the Aegis shield (stone six) eats one hit, then recharges for 8 s
  if (game.shieldReadyAt !== undefined && game.shieldReadyAt <= now) {
    game.shieldReadyAt = now + 8;
    sfx.dash();
    setObjective("Aegis shield absorbed the hit — recharging");
    return;
  }

  game.health -= amount;
  shake = 0.3;
  sfx.hurt();
  if (game.health <= 0) {
    game.health = 100;
    playerBody.setTranslation({ x: 0, y: 1.1, z: 12 }, true);
    setObjective("You were overwhelmed — back at the plaza");
  }
}

const burstRing = new THREE.Mesh(
  new THREE.RingGeometry(0.6, 0.85, 32),
  new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
);
burstRing.rotation.x = -Math.PI / 2;
burstRing.visible = false;
scene.add(burstRing);
let burstT = 0;

function burstAt(x, y, z, color) {
  burstRing.position.set(x, y, z);
  burstRing.material.color.setHex(color);
  burstRing.scale.setScalar(1);
  burstRing.material.opacity = 0.55;
  burstRing.visible = true;
  burstT = 0.7;
}

function saveProgress() {
  try {
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({
        taken: stones.map((st) => st.taken),
        best: game.best,
      })
    );
  } catch {
    /* storage may be blocked */
  }
}

function restoreProgress() {
  let data = null;
  try {
    data = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
  } catch {
    data = null;
  }
  if (!data || !Array.isArray(data.taken)) return;

  stones.forEach((st, i) => {
    if (!data.taken[i]) return;
    st.taken = true;
    st.core.visible = false;
    st.ring.visible = false;
    st.light.intensity = 0;
  });
  game.stones = stones.filter((st) => st.taken).length;
  syncPowerButtons();

  if (game.stones >= game.total) {
    game.gateOpen = true;
    gate.visible = false;
    world.removeCollider(gateCollider, true);
    sentinelActive = true;
    sentinel.visible = true;
    sentinelLight.intensity = 40;
    setObjective("Destroy the sentinel at the castle");
  } else if (game.stones > 0) {
    setObjective(`Stone ${game.stones}/6 — unlocked: ${POWERS[game.stones - 1]}`);
  }
}

function collectStone(s) {
  s.taken = true;
  // hide the meshes but keep the light in the scene: removing a light makes
  // three.js recompile every shader, which was the hitch on pickup
  s.core.visible = false;
  s.ring.visible = false;
  s.light.intensity = 0;
  game.stones += 1;
  sfx.pickup();
  syncPowerButtons();
  burstAt(s.pos.x, 0.4, s.pos.z, 0xffd166);

  if (game.stones >= game.total) {
    game.gateOpen = true;
    gate.visible = false;
    world.removeCollider(gateCollider, true);
    sentinelActive = true;
    sentinel.visible = true;
    sentinelLight.intensity = 40;
    sfx.sentinel();
    game.shieldReadyAt = performance.now() / 1000;
    setObjective("Aegis shield armed — destroy the sentinel at the castle");
  } else {
    setObjective(`Stone ${game.stones}/6 — unlocked: ${POWERS[game.stones - 1]}`);
  }
  saveProgress();
}

function jump() {
  if (game.stones < 1 || driving) return;
  if (!charCtrl.computedGrounded()) return;
  vy = 12.5;
  sfx.jump();
}

function dash() {
  if (game.stones < 2 || driving) return;
  const now = performance.now() / 1000;
  if (now < game.dashReady) return;
  game.dashReady = now + 1.2;
  game.dashUntil = now + 0.3;
  sfx.dash();
}

function blast() {
  if (game.stones < 3 || game.finished) return;
  const now = performance.now() / 1000;
  if (now < game.blastReady) return;
  game.blastReady = now + 0.55;
  sfx.blast();

  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const origin = camera.position.clone();

  if (sentinelActive) {
    const to = sentinel.position.clone().sub(origin);
    const dist = to.length();
    if (dist < 45 && to.normalize().dot(dir) > 0.82) {
      sentinelHp -= 25;
      sentinelEye.material.emissiveIntensity = 9;
      setTimeout(() => {
        sentinelEye.material.emissiveIntensity = 5;
      }, 120);
      if (sentinelHp <= 0) win();
    }
  }

  for (const b of bots) {
    if (b.dead) continue;
    const to = b.group.position.clone().sub(origin);
    const dist = to.length();
    if (dist < 26 && to.normalize().dot(dir) > 0.8) {
      b.dead = true;
      b.group.visible = false;
      b.respawnAt = now + 9;
    }
  }
}

function portalHop() {
  if (game.stones < 4) return;
  const now = performance.now() / 1000;
  if (now < game.portalReady) return;
  game.portalReady = now + 3;

  const t = playerBody.translation();
  let nearest = 0;
  let bestD = Infinity;
  STATIONS.forEach((st, i) => {
    const d = Math.hypot(t.x - st.pos[0], t.z - st.pos[2]);
    if (d < bestD) {
      bestD = d;
      nearest = i;
    }
  });
  const next = STATIONS[(nearest + 1) % STATIONS.length];
  playerBody.setTranslation(
    { x: next.pos[0] + 2.6, y: 1.1, z: next.pos[2] + 2.6 },
    true
  );
  sfx.dash();
}

function win() {
  if (game.finished) return;
  game.finished = true;
  game.finishAt = performance.now();
  sentinelActive = false;
  sentinel.visible = false;
  sfx.victory();

  const ms = game.finishAt - game.startAt;
  if (!game.best || ms < game.best) {
    game.best = ms;
    localStorage.setItem("p3d-best", String(ms));
  }
  hud.victoryStats.textContent = `Time ${fmtTime(ms)} · best ${fmtTime(game.best)}`;
  hud.victory.classList.remove("hidden");
}

/* ---- per-frame game update ---- */

function updateGame(dt) {
  const t = clock.elapsedTime;
  const now = performance.now() / 1000;
  const pt = playerBody.translation();

  for (const s of stones) {
    if (s.taken) continue;
    s.group.rotation.y += dt * 1.1;
    s.core.rotation.x += dt * 0.8;
    s.group.position.y = s.pos.y + Math.sin(t * 2 + s.pos.x) * 0.22;
    if (Math.hypot(pt.x - s.pos.x, pt.z - s.pos.z) < 1.9) collectStone(s);
  }

  for (const b of bots) {
    if (b.dead) {
      if (now > b.respawnAt) {
        b.dead = false;
        b.group.visible = true;
      }
      continue;
    }
    b.angle += b.speed * dt;
    const x = Math.cos(b.angle) * b.radius;
    const z = Math.sin(b.angle) * b.radius;
    b.group.position.set(x, b.height + Math.sin(t * 3 + b.angle) * 0.12, z);
    b.group.rotation.y = -b.angle;
    if (Math.hypot(pt.x - x, pt.z - z) < 1.5) hurt(12);
  }

  if (sentinelActive) {
    sentinel.position.y = 5 + Math.sin(t * 1.4) * 0.4;
    sentinel.rotation.y += dt * 0.5;
    sentinelRing.rotation.z += dt * 0.8;

    const toP = tmpB.set(
      pt.x - sentinel.position.x,
      0,
      pt.z - sentinel.position.z
    );
    const dist = toP.length();

    // phase two below half health: faster, charges more often, two bolts
    const enraged = sentinelHp <= 50;
    sentinelEye.material.emissiveIntensity = enraged ? 9 : 5;

    // charge: it winds up, then rushes you
    sentinelChargeTimer -= dt;
    if (sentinelChargeTimer <= 0 && dist < 45) {
      sentinelChargeTimer = enraged ? 5 : 9;
      sentinelCharge = 1.1;
      sfx.sentinel();
    }
    if (sentinelCharge > 0) sentinelCharge -= dt;

    const chaseSpeed = sentinelCharge > 0 ? 13 : enraged ? 5 : 3.2;
    if (dist < 70 && dist > 3.4) {
      toP.normalize();
      sentinel.position.x += toP.x * chaseSpeed * dt;
      sentinel.position.z += toP.z * chaseSpeed * dt;
    }
    if (dist < 3.4) hurt(14);

    // a bolt every few seconds
    sentinelShotTimer -= dt;
    if (sentinelShotTimer <= 0 && dist < 45) {
      sentinelShotTimer = enraged ? 1.7 : 2.6;
      fireSentinelShot();
      if (enraged) fireSentinelShot();
    }
  }

  // bolts in flight
  for (const shot of sentinelShots) {
    if (!shot.active) continue;
    shot.life -= dt;
    shot.mesh.position.addScaledVector(shot.vel, dt);
    const d = Math.hypot(
      shot.mesh.position.x - pt.x,
      shot.mesh.position.y - (pt.y + 0.6),
      shot.mesh.position.z - pt.z
    );
    if (d < 1.2) {
      hurt(10);
      shot.active = false;
      shot.mesh.visible = false;
    } else if (shot.life <= 0) {
      shot.active = false;
      shot.mesh.visible = false;
    }
  }

  if (burstT > 0) {
    burstT -= dt;
    const p = 1 - Math.max(burstT, 0) / 0.7;
    burstRing.scale.setScalar(1 + p * 2.4);
    burstRing.material.opacity = Math.max(0, 0.55 * (1 - p));
    if (burstT <= 0) burstRing.visible = false;
  }

  const rainCount =
    weather === 1 ? 520 : weather === 2 ? 900 : weather === 3 ? 160 : 0;
  rainGeo.setDrawRange(0, rainCount * 2);

  // weather tweaks the light: thicker fog, wet tiles, louder wind
  scene.fog.density =
    fogBase * (weather === 3 ? 2.8 : weather === 1 || weather === 2 ? 1.3 : 1);
  if (weather === 1 || weather === 2) {
    plaza.material.roughness += (0.16 - plaza.material.roughness) * Math.min(1, dt * 2);
  } else {
    plaza.material.roughness += (0.45 - plaza.material.roughness) * Math.min(1, dt * 2);
  }
  if (windGain) {
    const target = weather === 2 ? 0.14 : weather === 1 ? 0.09 : 0.045;
    windGain.gain.value += (target - windGain.gain.value) * Math.min(1, dt * 2);
  }
  driftSnow(dt, clock.elapsedTime);
  updateLightning(dt);
  updateClouds(dt);
  driftRain(dt);
  updateHud();
}

/* ------------------------------------------------------------------ */
/* Minimap                                                             */
/* ------------------------------------------------------------------ */

const mm = document.getElementById("minimap");
const mmCtx = mm.getContext("2d");

function sizeMinimap() {
  const dpr = Math.min(window.devicePixelRatio, 2);
  const rect = mm.getBoundingClientRect();
  mm.width = Math.round(rect.width * dpr);
  mm.height = Math.round(rect.height * dpr);
}
sizeMinimap();

const MM_RANGE = 42; // world units from the centre to the edge

const markerEl = document.getElementById("marker");
const markerArrow = document.getElementById("marker-arrow");
const markerDist = document.getElementById("marker-dist");

function updateMarker() {
  if (!markerEl) return;
  const pt = playerBody.translation();

  let target = null;
  if (sentinelActive) {
    target = tmpB.copy(sentinel.position);
  } else {
    let best = null;
    let bd = Infinity;
    for (const s of stones) {
      if (s.taken) continue;
      const d = Math.hypot(s.pos.x - pt.x, s.pos.z - pt.z);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    if (best) target = tmpB.copy(best.pos);
  }

  if (!target) {
    markerEl.classList.add("hidden");
    return;
  }
  markerEl.classList.remove("hidden");

  const dist = Math.hypot(target.x - pt.x, target.z - pt.z);
  markerDist.textContent = `${Math.round(dist)} m`;

  const v = tmpA.copy(target).project(camera);
  let x = v.x;
  let y = v.y;
  const behind = v.z > 1;
  if (behind) {
    x = -x;
    y = -y;
  }

  const W = window.innerWidth;
  const H = window.innerHeight;
  const onScreen = !behind && Math.abs(x) < 0.85 && Math.abs(y) < 0.8;

  if (onScreen) {
    markerEl.style.transform = `translate(${(x * 0.5 + 0.5) * W}px, ${(-y * 0.5 + 0.5) * H}px)`;
    markerArrow.style.transform = "rotate(0deg)";
    markerEl.classList.add("onscreen");
  } else {
    const ang = Math.atan2(y, x);
    const sx = W / 2 + Math.cos(ang) * W * 0.42;
    const sy = H / 2 - Math.sin(ang) * H * 0.38;
    markerEl.style.transform = `translate(${sx}px, ${sy}px)`;
    markerArrow.style.transform = `rotate(${90 - (ang * 180) / Math.PI}deg)`;
    markerEl.classList.remove("onscreen");
  }
}

function drawMinimap() {
  const S = mm.width;
  const k = S / (MM_RANGE * 2);
  const ctx = mmCtx;

  const p = driving ? carBody.translation() : playerBody.translation();
  let fx;
  let fz;
  if (driving) {
    fx = Math.sin(carYaw);
    fz = Math.cos(carYaw);
  } else {
    camera.getWorldDirection(forward);
    fx = forward.x;
    fz = forward.z;
  }

  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = "rgba(8,10,18,0.78)";
  ctx.fillRect(0, 0, S, S);

  const cx = p.x;
  const cz = p.z;
  const mapX = (x) => (x - cx) * k + S / 2;
  const mapY = (z) => (z - cz) * k + S / 2;

  // buildings
  ctx.fillStyle = "rgba(120,140,190,0.22)";
  for (const b of buildings) {
    if (Math.hypot(b.x - cx, b.z - cz) > MM_RANGE + 6) continue;
    ctx.fillRect(mapX(b.x - b.w / 2), mapY(b.z - b.d / 2), b.w * k, b.d * k);
  }

  // stations, clamped to the rim when out of range
  ctx.font = `${Math.round(S * 0.062)}px Inter, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const st of STATIONS) {
    let sx = mapX(st.pos[0]);
    let sy = mapY(st.pos[2]);
    const dx = sx - S / 2;
    const dy = sy - S / 2;
    const dist = Math.hypot(dx, dy);
    const max = S / 2 - S * 0.09;
    let clamped = false;
    if (dist > max) {
      sx = S / 2 + (dx / dist) * max;
      sy = S / 2 + (dy / dist) * max;
      clamped = true;
    }
    const col = "#" + st.color.toString(16).padStart(6, "0");
    ctx.beginPath();
    ctx.arc(sx, sy, clamped ? S * 0.026 : S * 0.036, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.globalAlpha = clamped ? 0.6 : 1;
    ctx.fill();
    ctx.globalAlpha = 1;

    if (!clamped) {
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText(st.label, sx, sy - S * 0.09);
    }
  }

  // the car, while on foot
  if (!driving) {
    const ct = carBody.translation();
    const cxm = mapX(ct.x);
    const cym = mapY(ct.z);
    if (Math.hypot(cxm - S / 2, cym - S / 2) < S / 2 - 2) {
      ctx.fillStyle = "#22d3ee";
      ctx.fillRect(cxm - S * 0.028, cym - S * 0.045, S * 0.056, S * 0.09);
    }
  }

  // the six stones
  for (const st of stones) {
    if (st.taken) continue;
    const sx = mapX(st.pos.x);
    const sy = mapY(st.pos.z);
    if (Math.hypot(sx - S / 2, sy - S / 2) < S / 2 - 2) {
      ctx.beginPath();
      ctx.arc(sx, sy, S * 0.022, 0, Math.PI * 2);
      ctx.fillStyle = "#ffd166";
      ctx.fill();
    }
  }

  // the sentinel
  if (sentinelActive) {
    const sx = mapX(sentinel.position.x);
    const sy = mapY(sentinel.position.z);
    ctx.beginPath();
    ctx.arc(sx, sy, S * 0.03, 0, Math.PI * 2);
    ctx.fillStyle = "#ef4444";
    ctx.fill();
  }

  // the heading arrow, always at the centre
  ctx.save();
  ctx.translate(S / 2, S / 2);
  ctx.rotate(Math.atan2(fz, fx) + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(0, -S * 0.055);
  ctx.lineTo(S * 0.038, S * 0.045);
  ctx.lineTo(0, S * 0.022);
  ctx.lineTo(-S * 0.038, S * 0.045);
  ctx.closePath();
  ctx.fillStyle = driving ? "#22d3ee" : "#ffffff";
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Loop                                                                */
/* ------------------------------------------------------------------ */

function cinematicCamera(dt) {
  if (!panelOpen || !activeGuide) return;
  const gp = activeGuide.mesh.position;
  const pp = playerBody.translation();
  const dir = tmpA.set(pp.x - gp.x, 0, pp.z - gp.z);
  if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
  dir.normalize();

  // stand off to one side of the guide, and aim right of them so the
  // guardian sits in the left half while the panel takes the right
  const perpX = dir.z;
  const perpZ = -dir.x;
  camDesired.set(
    gp.x + dir.x * 4.2 + perpX * 2.0,
    2.35,
    gp.z + dir.z * 4.2 + perpZ * 2.0
  );
  camera.position.lerp(camDesired, 1 - Math.pow(0.002, dt));
  camTarget.set(gp.x + perpX * 1.0, 1.45, gp.z + perpZ * 1.0);
  camera.lookAt(camTarget);
}

const clock = new THREE.Clock();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
const camTarget = new THREE.Vector3();
const camDesired = new THREE.Vector3();
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();

let bobPhase = 0;
let shake = 0;
let wasGrounded = true;
let landSquash = 0;
let airTime = 0;
let fovTarget = 70;
let frameCount = 0;
let vy = 0;
let moveVX = 0;
let moveVZ = 0;

let flashTimer = 2.5;
let flashLevel = 0;

let fpsSamples = 0;
let fpsTime = 0;
let qualityStep = 0;

function animate() {
  requestAnimationFrame(animate);
  const raw = clock.getDelta();
  const dt = Math.min(raw, 0.05);

  // auto quality: measure the frame rate and drop the heavy passes if it lags
  fpsSamples += 1;
  fpsTime += raw;
  if (fpsTime > 2) {
    const fps = fpsSamples / fpsTime;
    fpsSamples = 0;
    fpsTime = 0;
    if (fps < 34 && qualityStep === 0) {
      qualityStep = 1;
      if (bokehPass) bokehPass.enabled = false;
    } else if (fps < 26 && qualityStep === 1) {
      qualityStep = 2;
      renderer.shadowMap.enabled = false;
      bloom.strength = 0.4;
    }
  }

  // green lightning flickering over the ruins
  flashTimer -= dt;
  if (flashTimer <= 0) {
    flashTimer = weather === 2 ? 0.7 + Math.random() * 2 : 4 + Math.random() * 8;
    flashLevel = weather === 0 ? 0.5 : 1;
  }
  if (flashLevel > 0) {
    flashLevel = Math.max(0, flashLevel - dt * 3.5);
    hemi.intensity = hemiBase + flashLevel * 2.6;
    moon.intensity = moonBase + flashLevel * 2.2;
  }

  if (photoMode) {
    // photo mode: the world holds still, the frame keeps rendering
    composer.render();
    return;
  }

  if (driving) {
    driveCar(dt);
  } else {
    walk(dt);
  }

  driftEmbers(dt);
  driftDebris(dt, clock.elapsedTime);
  driftDust(dt, clock.elapsedTime);
  updateGame(dt);
  updateGuides(dt, clock.elapsedTime);
  updateBirds(dt, clock.elapsedTime);
  updateSecret(dt, clock.elapsedTime);
  updateHero(dt);
  cinematicCamera(dt);

  if (bokehPass) {
    // only while a station panel is open, focused on its guardian
    bokehPass.enabled = !!activeGuide && qualityStep === 0;
    if (activeGuide) {
      bokehPass.uniforms["focus"].value = camera.position.distanceTo(
        activeGuide.mesh.position
      );
    }
  }
  // field of view eases toward the current target
  if (Math.abs(camera.fov - fovTarget) > 0.02) {
    camera.fov += (fovTarget - camera.fov) * (1 - Math.pow(0.004, dt));
    camera.updateProjectionMatrix();
  }

  // a short shake when something hits you
  if (shake > 0) {
    shake = Math.max(0, shake - dt);
    const s = shake * 0.5;
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s;
  }

  if (frameCount % 6 === 0) updateDayNight(dt * 6);

  // a quiet cricket chirp after dark
  if (nightFactor > 0.5 && Math.random() < dt * 0.7) {
    blip(1700 + Math.random() * 900, 0.05, "sine", 0.02);
  }

  // footsteps while walking on the ground, engine pitch while driving
  if (!driving && heroSpeed > 0.5 && charCtrl.computedGrounded()) {
    stepTimer -= dt;
    if (stepTimer <= 0) {
      stepTimer = 0.42;
      footstep();
    }
  } else {
    stepTimer = 0;
  }

  if (engineOsc && engineGain) {
    engineGain.gain.value = driving ? 0.035 : 0;
    engineOsc.frequency.value = 55 + Math.abs(carSpeed) * 6;
  }
  world.step();
  composer.render();
  frameCount += 1;
  if (frameCount % 2 === 0) {
    drawMinimap();
    updateMarker();
    updateSentinelBar();
  }
}

function walk(dt) {
  const t = playerBody.translation();

  camera.getWorldDirection(forward);
  forward.y = 0;
  forward.normalize();
  right.crossVectors(forward, up).normalize();

  const dashing = performance.now() / 1000 < game.dashUntil;
  const speed = (keys.has("ShiftLeft") ? 9 : 5.5) * (dashing ? 3 : 1);
  let dx = 0;
  let dz = 0;

  if ((controls.isLocked || mobileActive) && !panelOpen) {
    if (mobileActive) {
      dx += forward.x * moveZ + right.x * moveX;
      dz += forward.z * moveZ + right.z * moveX;
    }
    if (keys.has("KeyW") || keys.has("ArrowUp")) {
      dx += forward.x;
      dz += forward.z;
    }
    if (keys.has("KeyS") || keys.has("ArrowDown")) {
      dx -= forward.x;
      dz -= forward.z;
    }
    if (keys.has("KeyD") || keys.has("ArrowRight")) {
      dx += right.x;
      dz += right.z;
    }
    if (keys.has("KeyA") || keys.has("ArrowLeft")) {
      dx -= right.x;
      dz -= right.z;
    }
  }

  // ease into and out of movement instead of snapping to full speed
  const len = Math.hypot(dx, dz);
  let tvx = 0;
  let tvz = 0;
  if (len > 0) {
    tvx = (dx / len) * speed;
    tvz = (dz / len) * speed;
  }
  const ease = 1 - Math.pow(0.0009, dt);
  moveVX += (tvx - moveVX) * ease;
  moveVZ += (tvz - moveVZ) * ease;
  dx = moveVX * dt;
  dz = moveVZ * dt;

  vy -= 22 * dt;
  let dy = vy * dt;

  charCtrl.computeColliderMovement(playerCollider, { x: dx, y: dy, z: dz });
  const moved = charCtrl.computedMovement();
  if (charCtrl.computedGrounded()) vy = 0;

  playerBody.setNextKinematicTranslation({
    x: t.x + moved.x,
    y: t.y + moved.y,
    z: t.z + moved.z,
  });

  const nt = playerBody.translation();

  heroSpeed = Math.hypot(moved.x, moved.z) / Math.max(dt, 0.0001);
  heroDirX = moved.x;
  heroDirZ = moved.z;

  // third-person camera: behind the hero, along the way you are looking
  if (len > 0) bobPhase += dt * (dashing ? 17 : 11);
  const bob = len > 0 ? Math.sin(bobPhase) * 0.03 : 0;

  camera.getWorldDirection(tmpA);
  tmpA.y = 0;
  if (tmpA.lengthSq() < 0.0001) tmpA.set(0, 0, -1);
  tmpA.normalize();

  camDesired.set(
    nt.x - tmpA.x * 4.4,
    nt.y + 1.55 + bob,
    nt.z - tmpA.z * 4.4
  );
  camera.position.lerp(camDesired, 1 - Math.pow(0.0004, dt));

  fovTarget = dashing ? 78 : keys.has("ShiftLeft") ? 74 : 70;

  if (mobileActive) camera.rotation.set(lookPitch, lookYaw, 0);

  // proximity: stations first, then the car
  let found = null;
  for (const st of STATIONS) {
    const d = Math.hypot(nt.x - st.pos[0], nt.z - st.pos[2]);
    if (d < 2.4) found = st;
  }

  const ct = carBody.translation();
  const carDist = Math.hypot(nt.x - ct.x, nt.z - ct.z);
  const nowNearCar = carDist < 3.4;

  if (nowNearCar !== nearCar) nearCar = nowNearCar;

  if (found !== nearStation) {
    nearStation = found;
  }

  if (panelOpen) {
    promptEl.classList.add("hidden");
  } else if (nearCar) {
    promptEl.textContent = `${E_VERB} E — drive`;
    promptEl.classList.remove("hidden");
  } else if (nearStation) {
    promptEl.textContent = `${E_VERB} E — ${nearStation.label}`;
    promptEl.classList.remove("hidden");
  } else {
    promptEl.classList.add("hidden");
  }

  // keep the car mesh in sync (it can be pushed around by the physics)
  syncCarMesh();
}

function driveCar(dt) {
  const throttle =
    (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) -
    (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) +
    (mobileActive ? Math.round(moveZ) : 0);
  const steer =
    (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0) -
    (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) -
    (mobileActive ? Math.round(moveX) : 0);
  const braking = keys.has("Space");

  if (braking) {
    const sign = Math.sign(carSpeed);
    carSpeed -= sign * CAR.brake * dt;
    if (Math.sign(carSpeed) !== sign) carSpeed = 0;
  } else if (throttle !== 0) {
    carSpeed += throttle * CAR.accel * dt;
  }

  // drag, always
  carSpeed *= Math.pow(1 - CAR.drag, dt);
  if (Math.abs(carSpeed) < 0.05 && throttle === 0) carSpeed = 0;

  const boost = keys.has("ShiftLeft") && game.stones >= 5 ? 1.5 : 1;
  carSpeed = Math.max(
    -CAR.reverseSpeed,
    Math.min(CAR.maxSpeed * boost, carSpeed)
  );

  // steering only bites when the car is moving
  const steerFactor = Math.min(Math.abs(carSpeed) / 9, 1);
  carYaw += steer * steerFactor * 1.9 * dt * Math.sign(carSpeed || 1);

  const fwd = tmpA.set(Math.sin(carYaw), 0, Math.cos(carYaw));
  const lin = carBody.linvel();
  carBody.setLinvel(
    { x: fwd.x * carSpeed, y: lin.y, z: fwd.z * carSpeed },
    true
  );

  const q = new THREE.Quaternion().setFromAxisAngle(up, carYaw);
  carBody.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);

  syncCarMesh();

  // wheel spin
  const spin = carSpeed * dt * 2.4;
  for (const w of carMesh.wheels) w.rotation.x += spin;

  fovTarget = 70 + Math.min(Math.abs(carSpeed) / 24, 1) * 4 + (boost > 1 ? 6 : 0);

  if (carMesh.tails) {
    const braking = keys.has("Space");
    for (const tail of carMesh.tails) {
      tail.material.emissiveIntensity = braking ? 8 : 3;
    }
  }

  // chase camera
  const ct = carBody.translation();
  camDesired.set(
    ct.x - fwd.x * 8.5,
    ct.y + 4.2,
    ct.z - fwd.z * 8.5
  );
  camera.position.lerp(camDesired, 1 - Math.pow(0.001, dt));
  camTarget.set(ct.x + fwd.x * 3, ct.y + 0.8, ct.z + fwd.z * 3);
  camera.lookAt(camTarget);
}

function syncCarMesh() {
  const t = carBody.translation();
  carMesh.group.position.set(t.x, t.y, t.z);
  carMesh.group.rotation.y = carYaw;
}

// small hook so a headless test can drive the car without pointer lock
const victoryBtn = document.getElementById("victory-btn");
if (victoryBtn) victoryBtn.addEventListener("click", () => location.reload());

// every solid mesh casts and receives the moon's shadow
{
  const noShadow = new Set([skyDome, moonDisc, moonHalo, plazaRim, gate]);
  scene.traverse((o) => {
    if (!o.isMesh || noShadow.has(o)) return;
    if (o.material && (o.material.transparent || o.material.isShaderMaterial)) return;
    o.receiveShadow = true;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    if (o.geometry.boundingSphere.radius > 1.6) o.castShadow = true;
  });
  ground.receiveShadow = true;
  plaza.receiveShadow = true;
}

// a few shafts of light falling from the rift
{
  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xffd9a0,
    transparent: true,
    opacity: 0.04,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const [sx, sz, sr] of [
    [-14, -6, 7],
    [12, 4, 9],
    [0, 16, 8],
  ]) {
    const shaft = new THREE.Mesh(new THREE.ConeGeometry(sr, 46, 20, 1, true), shaftMat);
    shaft.position.set(sx, 24, sz);
    scene.add(shaft);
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

  addGlow(0, 9.5, -2, 0xffd9a0, 12, 0.25);
  addLightPool(0, -2, 0xffd9a0, 15, 0.16);
}

window.__p3d = { enterCar, exitCar, carBody, carMesh, playerBody, camera, keys, game, stones, sentinel, blast, jump, dash, portalHop, guides, getHero: () => hero, state: () => ({ carSpeed, driving, carYaw, heroState }) };

animate();

setLoading(100, "Enter the ruins");
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    loaderEl.classList.add("done");
    setTimeout(() => loaderEl.remove(), 700);
  });
});

/* ------------------------------------------------------------------ */
/* Resize                                                              */
/* ------------------------------------------------------------------ */

window.addEventListener("resize", () => {
  sizeMinimap();
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

/* ------------------------------------------------------------------ */

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
