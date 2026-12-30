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

const STATIONS = [
  {
    id: "about",
    label: "About",
    color: 0x22d3ee,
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
    color: 0xa855f7,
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
    color: 0x4ade80,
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
    color: 0xf472b6,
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
scene.background = new THREE.Color(0x05060a);
scene.fog = new THREE.FogExp2(0x05060a, 0.022);

const camera = new THREE.PerspectiveCamera(
  70,
  window.innerWidth / window.innerHeight,
  0.1,
  400
);
camera.position.set(0, 1.7, 12);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.9,
  0.6,
  0.15
);
composer.addPass(bloom);

/* ------------------------------------------------------------------ */
/* Lights + ground                                                     */
/* ------------------------------------------------------------------ */

scene.add(new THREE.HemisphereLight(0x8ea2ff, 0x0a0c14, 0.9));

const moon = new THREE.DirectionalLight(0xbfd4ff, 1.2);
moon.position.set(-20, 40, 18);
scene.add(moon);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(240, 240),
  new THREE.MeshStandardMaterial({ color: 0x0a0c14, roughness: 0.95, metalness: 0.1 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const grid = new THREE.GridHelper(240, 60, 0x2b3350, 0x161b2c);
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
    color: 0x0b0e18,
    roughness: 0.75,
    metalness: 0.25,
    emissive: new THREE.Color(0x0a1020),
    emissiveIntensity: 0.6,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  mesh.position.set(x, h / 2, z);
  mesh.rotation.y = rng() * Math.PI;
  scene.add(mesh);

  // neon window band near the top
  const bandColor = [0x38bdf8, 0xa78bfa, 0x34d399, 0xf472b6][i % 4];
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

  buildings.push({ x, z, w, d, h });
}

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

/* ------------------------------------------------------------------ */
/* Rapier physics (WASM)                                               */
/* ------------------------------------------------------------------ */

await RAPIER.init();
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
  controls.lock();
});
controls.addEventListener("lock", () => startEl.classList.add("hidden"));
controls.addEventListener("unlock", () => {
  if (!panelOpen) startEl.classList.remove("hidden");
});

/* ------------------------------------------------------------------ */
/* Interaction                                                         */
/* ------------------------------------------------------------------ */

const promptEl = document.getElementById("prompt");
const panelEl = document.getElementById("panel");
const panelTitle = document.getElementById("panel-title");
const panelBody = document.getElementById("panel-body");
document.getElementById("panel-close").addEventListener("click", closePanel);

let nearStation = null;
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
  controls.lock();
}

function tryInteract() {
  if (panelOpen || !nearStation) return;
  openPanel(nearStation);
}

/* ------------------------------------------------------------------ */
/* Loop                                                                */
/* ------------------------------------------------------------------ */

const clock = new THREE.Clock();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
let vy = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  const t = playerBody.translation();

  // desired horizontal velocity from the camera yaw
  camera.getWorldDirection(forward);
  forward.y = 0;
  forward.normalize();
  right.crossVectors(forward, up).normalize();

  const speed = keys.has("ShiftLeft") ? 9 : 5.5;
  let dx = 0;
  let dz = 0;

  if (controls.isLocked && !panelOpen) {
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

  // camera follows the capsule
  const nt = playerBody.translation();
  camera.position.set(nt.x, nt.y + EYE, nt.z);

  // proximity check
  let found = null;
  for (const st of STATIONS) {
    const d = Math.hypot(nt.x - st.pos[0], nt.z - st.pos[2]);
    if (d < 2.4) found = st;
  }
  if (found !== nearStation) {
    nearStation = found;
    if (found) {
      promptEl.textContent = `Press E — ${found.label}`;
      promptEl.classList.remove("hidden");
    } else {
      promptEl.classList.add("hidden");
    }
  }

  world.step();
  composer.render();
}

animate();

/* ------------------------------------------------------------------ */
/* Resize                                                              */
/* ------------------------------------------------------------------ */

window.addEventListener("resize", () => {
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
