import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

// one shared glTF loader for the car, the hero and the guardians
const draco = new DRACOLoader();

draco.setDecoderPath(`${ASSET_BASE}draco/`);
const carLoader = new GLTFLoader();
carLoader.setDRACOLoader(draco);
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import RAPIER from "@dimforge/rapier3d-compat";
import {
  EMAIL,
  ASSET_BASE,
  worldSeed,
  worldRng,
  mulberry32,
  STATIONS,
} from "./config.js";
import {
  initAudio,
  blip,
  sfx,
  footstep,
  toggleMute,
  updateFootsteps,
  updateEngine,
  setWindLevel,
  setRainLevel,
} from "./audio.js";
import {
  initOverlays,
  isPhotoMode,
  toggleHelp,
  toggleTravel,
  togglePhoto,
  toggleFullscreen,
} from "./ui/overlays.js";
import { terrainHeight, createTerrain } from "./world/terrain.js";
import { createCity, makeCobbleTextures } from "./world/city.js";
import { createCamp } from "./world/camp.js";
import { createNotes } from "./world/notes.js";
import { createGhost } from "./game/ghost.js";
import { createGuardians, createMonument, DOOM_GOLD } from "./world/props.js";
import { skyState, createSky, updateDayNight, formatClock } from "./world/sky.js";
import { createEngine } from "./core/engine.js";
import { createState } from "./game/state.js";
import { createHero } from "./game/hero.js";
import { createCar } from "./game/car.js";
import { createLoop, INTRO_LEN } from "./game/loop.js";
import { createWeather } from "./world/weather.js";
import { createLamps } from "./game/lamps.js";
import { createSave } from "./game/save.js";
import { createGame } from "./game/game.js";
import { createInteraction } from "./ui/interaction.js";
import { createControls } from "./ui/controls.js";
import { prefersReducedMotion, resolveReduceMotion } from "./ui/a11y.js";

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

// the shared state the hero, the car and the loop all read and write
const state = createState();

/* Loading screen */
const loaderEl = document.getElementById("loader");
const loaderBar = document.getElementById("loader-bar");
const loaderText = document.getElementById("loader-text");

function setLoading(pct, text) {
  if (loaderBar) loaderBar.style.width = pct + "%";
  if (loaderText && text) loaderText.textContent = text;
}

// a recruiter can skip the game: ?classic opens the plain portfolio
if (new URLSearchParams(location.search).has("classic")) {
  location.replace("https://prathamesh-kulkarni-portfolio.vercel.app");
}

setLoading(8, "Waking the ruins…");

/* ------------------------------------------------------------------ */
/* Renderer, scene, camera                                             */
/* ------------------------------------------------------------------ */

const engine = createEngine();
const {
  canvas,
  renderer,
  scene,
  camera,
  composer,
  bloom,
  bokehPass,
  isCoarse,
  isSoftwareGL,
} = engine;

Object.assign(state, { scene, camera, renderer, composer });

setLoading(25, "Lighting the fog…");

/* ------------------------------------------------------------------ */
/* Sky dome + stars                                                    */
/* ------------------------------------------------------------------ */

// sky, lights and the day–night cycle live in world/sky.js
const sky = createSky(scene, renderer);
const { skyDome, hemi, moon, moonDisc, moonHalo } = sky;

// a cool rim from the opposite side so silhouettes read
const rim = new THREE.DirectionalLight(0x34d399, 0.35);
rim.position.set(30, 18, -30);
scene.add(rim);

// a wide fill over the plaza so the ground picks up a sheen
const plazaFill = new THREE.PointLight(0xffc27a, 140, 90, 2);
plazaFill.position.set(0, 26, 0);
scene.add(plazaFill);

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

const dirtTexture = makeDirtTexture();
dirtTexture.repeat.set(48, 48);

// hills, grass, rocks, bushes and dead trees live in world/terrain.js
createTerrain(scene, dirtTexture);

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

const city = createCity(scene, setLoading);
const {
  buildings,
  glowTexture,
  addLightPool,
  addGlow,
  castle,
  driftDebris,
} = city;

// the ring road and the camp out on the hills
createCamp(scene, terrainHeight, addLightPool, addGlow);

/* ------------------------------------------------------------------ */
/* Station guardians — animated characters standing on each pad       */
/* ------------------------------------------------------------------ */

const guides = createGuardians({
  scene,
  loader: carLoader,
  assetBase: ASSET_BASE,
  glowTexture,
});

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
    // skip the animation work for guardians far behind you
    if (Math.hypot(pt.x - m.position.x, pt.z - m.position.z) > 70) continue;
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

const monument = createMonument(scene);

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
/* Weather — rain, snow, the cloud sheet and lightning                 */
/* ------------------------------------------------------------------ */

const weatherFx = createWeather(scene, {
  getPlayer: () => playerBody,
  sfx,
  state,
  skyState,
});
const { setWeather, rainGeo, driftSnow, driftRain, updateLightning, updateClouds } =
  weatherFx;
const getWeather = () => weatherFx.getWeather();

// the clock in the HUD corner
const clockEl = document.getElementById("stat-clock");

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
  const visible = getWeather() === 3 || getWeather() === 4;
  secret.group.visible = visible;
  if (!visible) return;

  secret.group.rotation.y += dt * 0.9;
  secret.group.position.y = secret.pos.y + Math.sin(t * 1.6) * 0.2;

  const pt = playerBody.translation();
  if (Math.hypot(pt.x - secret.pos.x, pt.z - secret.pos.z) < 2.4) {
    secret.taken = true;
    secret.group.visible = false;
    gameMod.burstAt(secret.pos.x, 0.4, secret.pos.z, 0x9fe8ff);
    sfx.pickup();
    gameMod.setObjective("Secret found — the relic answers only to fog and snow");
  }
}

/* ------------------------------------------------------------------ */
/* The save file: stones, notes, lamps and the best time, one versioned blob   */
/* in localStorage. Every module that writes progress is handed this store.   */
/* ------------------------------------------------------------------ */

const save = createSave();

/* ------------------------------------------------------------------ */
const { noteItems, updateNotes } = createNotes(scene, {
  worldSeed,
  getPlayer: () => playerBody,
  burstAt: (...args) => gameMod.burstAt(...args),
  sfx,
  saveProgress: () => gameMod.saveProgress(),
});
/* ------------------------------------------------------------------ */
/* The car                                                             */
/* ------------------------------------------------------------------ */

// the car mesh, the driving physics, getting in and out, and the storm
// chaser all live in game/car.js
const car = createCar(state, {
  loader: carLoader,
  assetBase: ASSET_BASE,
  getWeather,
  getGame: () => gameMod.game,
  getMobileActive: () => controlsMod.getMobileActive(),
  getMoveX: () => controlsMod.getMoveX(),
  getMoveZ: () => controlsMod.getMoveZ(),
  terrainHeight,
  hurt: (amount) => gameMod.hurt(amount),
  sfx,
  getPromptEl: () => interactionMod.promptEl,
  getEVerb: () => controlsMod.E_VERB,
});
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
const torchPool = addLightPool(0, 0, 0xffd9a0, 8, 0);
torchPool.visible = false;

const ghost = createGhost(scene, { getGame: () => game, getPlayer: () => playerBody });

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

// the hero model, his torch, the cape shader and the clip logic live in
// game/hero.js
const hero = createHero(state, {
  loader: carLoader,
  assetBase: ASSET_BASE,
  contactShadow,
  torchPool,
  burstAt: (...args) => gameMod.burstAt(...args),
  skyState,
  getPanelOpen: () => interactionMod.isPanelOpen(),
  getNearStation: () => state.nearStation,
});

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
    .setTranslation(car.CAR.start.x, car.CAR.start.y, car.CAR.start.z)
    .setLinearDamping(0.6)
    .setAngularDamping(5)
    .setCcdEnabled(true)
);
carBody.lockRotations(true, true);
world.createCollider(
  RAPIER.ColliderDesc.cuboid(0.95, 0.45, 2.1).setMass(900),
  carBody
);

Object.assign(state, { world, playerBody, playerCollider, charCtrl, carBody });

setLoading(93, "Warming the engine…");

/* ------------------------------------------------------------------ */
/* Lamps you can plant to light a dark corner                          */
/* ------------------------------------------------------------------ */

const lamps = createLamps(scene, {
  state,
  getPlayer: () => playerBody,
  terrainHeight,
  addLightPool,
  sfx,
  save,
});
const { placeLamp, placedLamps } = lamps;

/* ------------------------------------------------------------------ */
/* Game: stones, powers, patrols, the sentinel, the timer              */
/* ------------------------------------------------------------------ */

const gameMod = createGame(scene, {
  world,
  RAPIER,
  camera,
  state,
  sfx,
  ghost,
  noteItems,
  plaza,
  skyState,
  setWindLevel,
  setRainLevel,
  rainGeo,
  driftSnow,
  driftRain,
  updateLightning,
  updateClouds,
  getPlayer: () => playerBody,
  getCharCtrl: () => charCtrl,
  getWeather,
  save,
});
const {
  game,
  stones,
  sentinel,
  gate,
  burstAt,
  hurt,
  jump,
  dash,
  blast,
  portalHop,
  updateGame,
  updateSentinelBar,
  setObjective,
  saveProgress,
  isSentinelActive,
} = gameMod;

/* ------------------------------------------------------------------ */
/* Interaction: station panels and what the interact key does          */
/* ------------------------------------------------------------------ */

const interactionMod = createInteraction({
  state,
  sfx,
  car,
  guides,
  setGuideClip,
  getControls: () => controlsMod.controls,
  getStartEl: () => controlsMod.startEl,
  getMobileActive: () => controlsMod.getMobileActive(),
});
const { openPanel, closePanel, tryInteract, promptEl, isPanelOpen, getActiveGuide } =
  interactionMod;

/* ------------------------------------------------------------------ */
/* Controls: keyboard, pointer lock, touch and gamepad                 */
/* ------------------------------------------------------------------ */

const controlsMod = createControls({
  camera,
  canvas,
  state,
  sfx,
  initAudio,
  INTRO_LEN,
  ghost,
  game,
  getWeather,
  getPanelOpen: isPanelOpen,
  tryInteract,
  closePanel,
  setWeather,
  placeLamp,
  blast,
  portalHop,
  jump,
  dash,
  toggleHelp,
  toggleTravel,
  togglePhoto,
  toggleFullscreen,
  toggleMute,
});
const { controls, keys, E_VERB } = controlsMod;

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
  if (isSentinelActive()) {
    target = state.tmpB.copy(sentinel.position);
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
    if (best) target = state.tmpB.copy(best.pos);
  }

  if (!target) {
    markerEl.classList.add("hidden");
    return;
  }
  markerEl.classList.remove("hidden");

  const dist = Math.hypot(target.x - pt.x, target.z - pt.z);
  markerDist.textContent = `${Math.round(dist)} m`;

  const v = state.tmpA.copy(target).project(camera);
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

  const p = state.driving ? carBody.translation() : playerBody.translation();
  let fx;
  let fz;
  if (state.driving) {
    fx = Math.sin(state.carYaw);
    fz = Math.cos(state.carYaw);
  } else {
    camera.getWorldDirection(state.forward);
    fx = state.forward.x;
    fz = state.forward.z;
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
  if (!state.driving) {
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
  if (isSentinelActive()) {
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
  ctx.fillStyle = state.driving ? "#22d3ee" : "#ffffff";
  ctx.fill();
  ctx.restore();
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

/* ---- accessibility settings, kept in localStorage ---- */

const SETTINGS_KEY = "p3d-settings";
const settings = { sens: 1, reduceMotion: false, bigText: false };
let storedSettings = {};
{
  try {
    storedSettings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") || {};
  } catch {
    /* ignore */
  }
}
Object.assign(settings, storedSettings);

// The OS-level "reduce motion" preference is the default for our own setting,
// so a player who never opens the help panel still gets the calmer camera.
// An explicit choice on the checkbox always wins (resolveReduceMotion), and
// while the value is still the OS default it is not written to localStorage,
// so flipping the OS switch later still takes effect.
let motionFromSystem = typeof storedSettings.reduceMotion !== "boolean";
settings.reduceMotion = resolveReduceMotion(
  storedSettings.reduceMotion,
  prefersReducedMotion(window)
);

const sensEl = document.getElementById("set-sens");
const motionEl = document.getElementById("set-motion");
const bigEl = document.getElementById("set-big");

function applySettings() {
  controls.pointerSpeed = settings.sens;
  document.body.classList.toggle("big-text", !!settings.bigText);
  if (sensEl) sensEl.value = String(settings.sens);
  if (motionEl) motionEl.checked = !!settings.reduceMotion;
  if (bigEl) bigEl.checked = !!settings.bigText;
  try {
    const toSave = { ...settings };
    if (motionFromSystem) delete toSave.reduceMotion;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(toSave));
  } catch {
    /* ignore */
  }
}

if (sensEl) {
  sensEl.addEventListener("input", () => {
    settings.sens = Number(sensEl.value);
    applySettings();
  });
}
if (motionEl) {
  motionEl.addEventListener("change", () => {
    settings.reduceMotion = motionEl.checked;
    motionFromSystem = false; // the player has now made the choice themselves
    applySettings();
  });
}
if (bigEl) {
  bigEl.addEventListener("change", () => {
    settings.bigText = bigEl.checked;
    applySettings();
  });
}

applySettings();

const shotBtn = document.getElementById("share-shot");
if (shotBtn) {
  shotBtn.addEventListener("click", () => {
    // render one frame, then grab it — the WebGL buffer is only valid right after
    composer.render();
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = "portfolio-3d.png";
    a.click();
  });
}

const resetBtn = document.getElementById("reset-progress");
if (resetBtn) {
  resetBtn.addEventListener("click", () => {
    // the store clears the save, the legacy v1 blob, the old best time and
    // the ghost run — a wipe really is a wipe
    save.clear();
    location.reload();
  });
}

initOverlays({
  onTravel: (st) =>
    playerBody.setTranslation({ x: st.pos[0] + 2.6, y: 1.1, z: st.pos[2] + 2.6 }, true),
  lock: () => controls.lock(),
  unlock: () => controls.unlock(),
  isMobile: () => controlsMod.getMobileActive(),
});

/* ------------------------------------------------------------------ */
/* Loop                                                                */
/* ------------------------------------------------------------------ */

// the frame tick and the walker live in game/loop.js. it is wired last, once
// every dep it reads already exists
const loop = createLoop(state, {
  pollGamepad: controlsMod.pollGamepad,
  isPhotoMode,
  driftEmbers,
  driftDebris,
  driftDust,
  updateGame,
  updateGuides,
  updateBirds,
  updateSecret,
  updateNotes,
  updateChase: car.updateChase,
  drawMinimap,
  updateMarker,
  updateSentinelBar,
  updateDayNight,
  formatClock,
  blip,
  updateFootsteps,
  updateEngine,
  updateHero: hero.update,
  capeUniforms: hero.capeUniforms,
  ghost,
  driveCar: car.driveCar,
  syncCarMesh: car.syncCarMesh,
  settings,
  skyState,
  sky,
  hemi,
  moon,
  bokehPass,
  bloom,
  clockEl,
  STATIONS,
  promptEl,
  eVerb: E_VERB,
  getWeather,
  getPanelOpen: isPanelOpen,
  getActiveGuide,
  getMobileActive: controlsMod.getMobileActive,
  getMoveX: controlsMod.getMoveX,
  getMoveZ: controlsMod.getMoveZ,
  getPadMoveX: controlsMod.getPadMoveX,
  getPadMoveZ: controlsMod.getPadMoveZ,
  getLookYaw: controlsMod.getLookYaw,
  getLookPitch: controlsMod.getLookPitch,
});

window.__p3d = { cobble, heroActions: hero.actions, chaser: car.chaser, setWeather, ghost, save, get moveTarget() { return state.moveTarget; }, tapToMove: controlsMod.tapToMove, get placedLamps() { return placedLamps; }, placeLamp, skipIntro: loop.skipIntro, enterCar: car.enterCar, exitCar: car.exitCar, carBody, carMesh: car.carMesh, playerBody, camera, keys, game, stones, noteItems, sentinel, blast, jump, dash, portalHop, guides, getHero: hero.getHero, state: () => ({ carSpeed: state.carSpeed, driving: state.driving, carYaw: state.carYaw, heroState: hero.getState() }) };

loop.animate();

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


