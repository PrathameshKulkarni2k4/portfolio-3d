import * as THREE from "three";
import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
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
    color: 0x22c55e,
    pos: [-11, 0, -7],
    html: `
      <p><strong>Prathamesh Kulkarni</strong> — Software Developer at Xperate, Pune.
      B.Tech CSE (2026), GATE 2025 qualified, CGPA 8.74.</p>
      <p>I build full-stack products with the MERN stack and wire in AI where it earns its place.
      Currently building bespoke software for law firms and SME businesses.</p>
      <p><span class="pill">CGPA 8.74</span><span class="pill">GATE 2025</span>
      <span class="pill">200+ LeetCode</span><span class="pill">10 projects</span></p>
    `,
  },
  {
    id: "projects",
    label: "Projects",
    color: 0xf59e0b,
    pos: [11, 0, -7],
    html: `
      <ul>
        <li><a href="https://roombuddyforstudent.vercel.app" target="_blank" rel="noreferrer">RoomBuddy</a> — PG room booking, Socket.IO availability, JWT roles, Razorpay webhook</li>
        <li><a href="https://tiffinsplit.vercel.app" target="_blank" rel="noreferrer">TiffinSplit</a> — shared meal-cost splitter on Next.js + Supabase</li>
        <li><a href="https://prathameshkulkarni2k4.github.io/cinematch/" target="_blank" rel="noreferrer">CineMatch</a> — content-based movie recommender, 4,806 titles</li>
        <li><a href="https://github.com/PrathameshKulkarni2k4/flakeguard" target="_blank" rel="noreferrer">flakeguard</a> — CLI that finds and ranks flaky tests</li>
      </ul>
      <p><a href="https://prathamesh-kulkarni-portfolio.vercel.app" target="_blank" rel="noreferrer">Full portfolio →</a></p>
    `,
  },
  {
    id: "skills",
    label: "Skills",
    color: 0x84cc16,
    pos: [-11, 0, 9],
    html: `
      <p><span class="pill">TypeScript</span><span class="pill">JavaScript</span>
      <span class="pill">Java</span><span class="pill">Python</span><span class="pill">C++</span>
      <span class="pill">React</span><span class="pill">Next.js</span><span class="pill">Angular</span>
      <span class="pill">Node.js</span><span class="pill">Express</span><span class="pill">.NET</span>
      <span class="pill">MongoDB</span><span class="pill">PostgreSQL</span><span class="pill">Supabase</span>
      <span class="pill">Socket.IO</span><span class="pill">Flutter</span><span class="pill">Rust</span>
      <span class="pill">GitHub Actions</span></p>
    `,
  },
  {
    id: "contact",
    label: "Contact",
    color: 0xef4444,
    pos: [11, 0, 9],
    html: `
      <p><a href="mailto:${EMAIL}">${EMAIL}</a></p>
      <p><a href="https://github.com/PrathameshKulkarni2k4" target="_blank" rel="noreferrer">GitHub</a> ·
      <a href="https://www.linkedin.com/in/prathameshkulkarni2k4/" target="_blank" rel="noreferrer">LinkedIn</a> ·
      <a href="https://leetcode.com/u/PrathameshKulkarni2k4/" target="_blank" rel="noreferrer">LeetCode</a></p>
      <p><a href="/Prathamesh_Kulkarni_Resume.pdf" target="_blank" rel="noreferrer">Download resume →</a></p>
    `,
  },
];

/* ------------------------------------------------------------------ */
/* Renderer, scene, camera                                             */
/* ------------------------------------------------------------------ */

const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03100a);
scene.fog = new THREE.FogExp2(0x03100a, 0.021);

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
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.9,
  0.6,
  0.15
);
composer.addPass(bloom);

setLoading(25, "Lighting the fog…");

/* ------------------------------------------------------------------ */
/* Lights + ground                                                     */
/* ------------------------------------------------------------------ */

const hemi = new THREE.HemisphereLight(0x6ee7a8, 0x0a140e, 0.85);
scene.add(hemi);

const moon = new THREE.DirectionalLight(0x9ff5c0, 1.1);
moon.position.set(-20, 40, 18);
scene.add(moon);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(240, 240),
  new THREE.MeshStandardMaterial({ color: 0x06120c, roughness: 0.9, metalness: 0.2 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const grid = new THREE.GridHelper(240, 60, 0x1f5c3a, 0x0d2418);
grid.position.y = 0.01;
scene.add(grid);

/* ------------------------------------------------------------------ */
/* Buildings ring                                                      */
/* ------------------------------------------------------------------ */

const buildings = [];
const rng = mulberry32(7);

for (let i = 0; i < 46; i++) {
  const angle = (i / 46) * Math.PI * 2 + rng() * 0.25;
  const radius = 22 + rng() * 22;
  const w = 3 + rng() * 4;
  const d = 3 + rng() * 4;
  const h = 6 + rng() * 22;

  const mat = new THREE.MeshStandardMaterial({
    color: 0x0a1410,
    roughness: 0.6,
    metalness: 0.55,
    emissive: new THREE.Color(0x05170f),
    emissiveIntensity: 0.7,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  mesh.position.set(x, h / 2, z);
  mesh.rotation.y = rng() * Math.PI;
  scene.add(mesh);

  // neon window band near the top
  const bandColor = [0x22c55e, 0x84cc16, 0xf59e0b, 0x16a34a][i % 4];
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.12, 0.2, d + 0.12),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(bandColor),
      emissiveIntensity: 2.2,
    })
  );
  band.position.set(x, h - 0.8, z);
  band.rotation.y = mesh.rotation.y;
  scene.add(band);

  // a dark spire crowning each tower
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(Math.min(w, d) * 0.42, 4 + rng() * 5, 6),
    new THREE.MeshStandardMaterial({
      color: 0x08110d,
      roughness: 0.5,
      metalness: 0.7,
      emissive: new THREE.Color(0x0a2a19),
      emissiveIntensity: 0.8,
    })
  );
  spire.position.set(x, h + 2, z);
  spire.rotation.y = mesh.rotation.y;
  scene.add(spire);

  buildings.push({ x, z, w, d, h });
}

setLoading(45, "Raising the towers…");

/* ------------------------------------------------------------------ */
/* Station pads                                                        */
/* ------------------------------------------------------------------ */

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
      emissiveIntensity: 0.9,
    })
  );
  pad.position.set(x, 0.06, z);
  scene.add(pad);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.9, 0.05, 12, 64),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(st.color),
      emissiveIntensity: 2.4,
    })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.5, z);
  scene.add(ring);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 3.2, 8),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(st.color),
      emissiveIntensity: 1.6,
    })
  );
  pillar.position.set(x, 1.6, z);
  scene.add(pillar);

  const label = makeLabel(st.label);
  label.position.set(x, 3.9, z);
  scene.add(label);

  const light = new THREE.PointLight(st.color, 40, 22, 2);
  light.position.set(x, 3.2, z);
  scene.add(light);

  st.mesh = pad;
}

setLoading(60, "Setting the stations…");

/* ------------------------------------------------------------------ */
/* Doom monument — the hooded mask at the centre of the plaza          */
/* ------------------------------------------------------------------ */

const DOOM_GREEN = 0x22c55e;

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
    new THREE.TorusGeometry(3.4, 0.08, 12, 64),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(DOOM_GREEN),
      emissiveIntensity: 3,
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
    emissive: new THREE.Color(DOOM_GREEN),
    emissiveIntensity: 5,
  });
  for (const sx of [-0.32, 0.32]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.06), eyeMat);
    eye.position.set(sx, 8.5, 1.28);
    eye.rotation.z = sx < 0 ? 0.25 : -0.25;
    g.add(eye);
  }

  const light = new THREE.PointLight(DOOM_GREEN, 24, 30, 2);
  light.position.set(0, 4.5, 3.5);
  g.add(light);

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
    emissive: new THREE.Color(DOOM_GREEN),
    emissiveIntensity: 2.4,
  })
);
rift.position.set(0, 44, -30);
rift.rotation.x = Math.PI * 0.12;
scene.add(rift);

/* ------------------------------------------------------------------ */
/* Embers drifting up through the ruins                                */
/* ------------------------------------------------------------------ */

const EMBER_COUNT = 600;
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
    color: 0x4ade80,
    size: 0.42,
    transparent: true,
    opacity: 0.85,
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

  const paint = new THREE.MeshStandardMaterial({
    color: 0x141824,
    metalness: 0.75,
    roughness: 0.35,
    emissive: new THREE.Color(0x0b1224),
    emissiveIntensity: 0.5,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 4.2), paint);
  body.position.y = 0;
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
  group.add(cabin);

  // underglow
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.06, 3.9),
    new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: new THREE.Color(0x22c55e),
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
    group.add(w);
    wheels.push(w);
  }

  // headlight cones
  const beam = new THREE.SpotLight(0xfff6c8, 40, 26, 0.5, 0.6, 1.4);
  beam.position.set(0, 0.1, 2.0);
  beam.target.position.set(0, -0.6, 12);
  group.add(beam);
  group.add(beam.target);

  return { group, wheels };
}

const carMesh = buildCarMesh();
scene.add(carMesh.group);

/* ------------------------------------------------------------------ */
/* Rapier physics (WASM)                                               */
/* ------------------------------------------------------------------ */

await RAPIER.init();

setLoading(85, "Compiling physics…");
const world = new RAPIER.World({ x: 0, y: -22, z: 0 });

// ground
world.createCollider(
  RAPIER.ColliderDesc.cuboid(120, 0.5, 120).setTranslation(0, -0.5, 0)
);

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
  if (e.code === "Escape") closePanel();
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

const startEl = document.getElementById("start");
const startBtn = document.getElementById("start-btn");
startBtn.addEventListener("click", () => {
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

const E_VERB = isTouch ? "Tap" : "Press";

/* ------------------------------------------------------------------ */
/* Interaction                                                         */
/* ------------------------------------------------------------------ */

const promptEl = document.getElementById("prompt");
const panelEl = document.getElementById("panel");
const panelTitle = document.getElementById("panel-title");
const panelBody = document.getElementById("panel-body");
document.getElementById("panel-close").addEventListener("click", closePanel);

let nearStation = null;
let nearCar = false;
let panelOpen = false;

function openPanel(st) {
  panelTitle.textContent = st.label;
  panelBody.innerHTML = st.html;
  panelEl.classList.remove("hidden");
  panelOpen = true;
  controls.unlock();
}

function closePanel() {
  if (!panelOpen) return;
  panelEl.classList.add("hidden");
  panelOpen = false;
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
  if (panelOpen) return;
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

const clock = new THREE.Clock();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
const camTarget = new THREE.Vector3();
const camDesired = new THREE.Vector3();
let vy = 0;

let flashTimer = 2.5;
let flashLevel = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  // green lightning flickering over the ruins
  flashTimer -= dt;
  if (flashTimer <= 0) {
    flashTimer = 3 + Math.random() * 7;
    flashLevel = 1;
  }
  if (flashLevel > 0) {
    flashLevel = Math.max(0, flashLevel - dt * 3.5);
    hemi.intensity = 0.85 + flashLevel * 2.6;
    moon.intensity = 1.1 + flashLevel * 2.2;
  }

  if (driving) {
    driveCar(dt);
  } else {
    walk(dt);
  }

  driftEmbers(dt);
  world.step();
  composer.render();
  drawMinimap();
}

function walk(dt) {
  const t = playerBody.translation();

  camera.getWorldDirection(forward);
  forward.y = 0;
  forward.normalize();
  right.crossVectors(forward, up).normalize();

  const speed = keys.has("ShiftLeft") ? 9 : 5.5;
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

  const len = Math.hypot(dx, dz);
  if (len > 0) {
    dx = (dx / len) * speed * dt;
    dz = (dz / len) * speed * dt;
  }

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
  camera.position.set(nt.x, nt.y + EYE, nt.z);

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

  if (nearCar) {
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

  carSpeed = Math.max(-CAR.reverseSpeed, Math.min(CAR.maxSpeed, carSpeed));

  // steering only bites when the car is moving
  const steerFactor = Math.min(Math.abs(carSpeed) / 9, 1);
  carYaw += steer * steerFactor * 1.9 * dt * Math.sign(carSpeed || 1);

  const fwd = new THREE.Vector3(Math.sin(carYaw), 0, Math.cos(carYaw));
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
window.__p3d = { enterCar, exitCar, carBody, playerBody, camera, keys, state: () => ({ carSpeed, driving, carYaw }) };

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
