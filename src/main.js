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
import { createPlaza } from "./world/plaza.js";
import { createEffects } from "./world/effects.js";
import { createShafts } from "./world/shafts.js";
import { createSecret } from "./world/secret.js";
import { createGuides } from "./world/guides.js";
import { createDust } from "./world/dust.js";
import { createStage, createShadowPass } from "./core/stage.js";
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
import { createGame } from "./game/game.js";
import { createInteraction } from "./ui/interaction.js";
import { createControls } from "./ui/controls.js";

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

// the two accent lights that sit on top of the sky's own rig
createStage(scene);

// the plaza floor — dirt, ground, rocks, grid and the cobbled disc
const plazaMod = createPlaza(scene, {
  worldRng,
  terrainHeight,
  addTerrain: (dirt) => createTerrain(scene, dirt),
  makeCobbleTextures,
});
const { ground, plaza, plazaRim, cobble } = plazaMod;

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

const guidesMod = createGuides(scene, {
  createGuardians,
  loader: carLoader,
  assetBase: ASSET_BASE,
  glowTexture,
  getPlayer: () => playerBody,
});
const { guides, setGuideClip, updateGuides } = guidesMod;

/* ------------------------------------------------------------------ */
/* Doom monument — the hooded mask at the centre of the plaza          */
/* ------------------------------------------------------------------ */

const monument = createMonument(scene);

setLoading(70, "Raising the monument…");

// the sky rift, the embers and the birds live in world/effects.js
const effects = createEffects(scene, { doomGold: DOOM_GOLD });
const { rift, embers, driftEmbers, updateBirds } = effects;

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

// the relic that only shows itself in fog or snow lives in world/secret.js
const { updateSecret } = createSecret(scene, {
  worldSeed,
  terrainHeight,
  getPlayer: () => playerBody,
  getWeather,
  burstAt: (...args) => gameMod.burstAt(...args),
  sfx,
  setObjective: (...args) => gameMod.setObjective(...args),
});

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

const ghost = createGhost(scene, { getGame: () => game, getPlayer: () => playerBody });

// the contact shadow under the hero and the drifting dust motes live in
// world/dust.js
const dustMod = createDust(scene, {
  getPlayer: () => playerBody,
  addLightPool,
});
const { contactShadow, torchPool, driftDust } = dustMod;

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
createShadowPass(scene, {
  exclude: [skyDome, moonDisc, moonHalo, plazaRim, gate],
  ground,
  plaza,
});

// a few shafts of light falling from the rift
createShafts(scene, { addGlow, addLightPool });

/* ---- accessibility settings, kept in localStorage ---- */

const SETTINGS_KEY = "p3d-settings";
const settings = { sens: 1, reduceMotion: false, bigText: false };
{
  try {
    Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"));
  } catch {
    /* ignore */
  }
}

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
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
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
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      /* ignore */
    }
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

window.__p3d = { cobble, heroActions: hero.actions, chaser: car.chaser, setWeather, ghost, get moveTarget() { return state.moveTarget; }, tapToMove: controlsMod.tapToMove, get placedLamps() { return placedLamps; }, placeLamp, skipIntro: loop.skipIntro, enterCar: car.enterCar, exitCar: car.exitCar, carBody, carMesh: car.carMesh, playerBody, camera, keys, game, stones, noteItems, sentinel, blast, jump, dash, portalHop, guides, getHero: hero.getHero, state: () => ({ carSpeed: state.carSpeed, driving: state.driving, carYaw: state.carYaw, heroState: hero.getState() }) };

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


