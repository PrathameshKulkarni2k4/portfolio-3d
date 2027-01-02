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
  setWorldSeed,
  STATIONS,
  FIRST_STEPS,
} from "./config.js";
import {
  initAudio,
  installAudioUnlock,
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
import { createPhysics } from "./core/physics.js";
import { createCamp } from "./world/camp.js";
import { createLane } from "./world/lane.js";
import { createNotes } from "./world/notes.js";
import { createGhost } from "./game/ghost.js";
import { createGuardians, createMonument, DOOM_GOLD } from "./world/props.js";
import { skyState, createSky, updateDayNight, formatClock } from "./world/sky.js";
import { createEngine } from "./core/engine.js";
import { createState } from "./game/state.js";
import { createHero } from "./game/hero.js";
import { createCar } from "./game/car.js";
import { createLoop, INTRO_LEN } from "./game/loop.js";
import { createReplay } from "./game/replay.js";
import { createWeather } from "./world/weather.js";
import { createLamps } from "./game/lamps.js";
import { createWick } from "./game/wick.js";
import { createSave } from "./game/save.js";
import { createGame } from "./game/game.js";
import { createInteraction } from "./ui/interaction.js";
import { createControls } from "./ui/controls.js";
import { createMinimap } from "./ui/minimap.js";
import { createSettings, SETTINGS_KEY } from "./ui/settings.js";
import { installResize } from "./core/resize.js";
import {
  createLoadProgress, createDeferredLoader, formatLoaderText,
} from "./core/loadProgress.js";
import {
  applyBloomTier,
  applyPointLightTier,
  applyShadowTier,
  readStoredQuality,
  setActiveTier,
  tierSpec,
} from "./core/quality.js";

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

// the shared state the hero, the car and the loop all read and write
const state = createState();

/* ------------------------------------------------------------------ */
/* Replay — a run is its seed plus its input log                       */
/* ------------------------------------------------------------------ */

// created before anything else is built: a run opened from a link re-seeds the
// world first, so the layout is the one that was recorded. A missing or
// unreadable hash leaves the default seed and the live mode alone.
const replay = createReplay(state, {});
state.replay = replay;
if (replay.load(location.hash)) setWorldSeed(replay.seed);

/* Loading screen */
const loaderEl = document.getElementById("loader");
const loaderBar = document.getElementById("loader-bar");
const loaderText = document.getElementById("loader-text");

// the beat the loader is showing; the model percentage rides on the end of it
let beat = "Waking the ruins…";
let loaderDone = false;

function setLoading(pct, text) {
  if (loaderBar) loaderBar.style.width = pct + "%";
  if (loaderText && text) { beat = text; loaderText.textContent = text; }
}

// M8: the bytes that have arrived, added to the beat that is showing. After
// the loader has faded out there is no text left to write.
function setModelPercent(pct) {
  if (loaderDone || !loaderText) return;
  loaderText.textContent = formatLoaderText(beat, pct);
}

// a recruiter can skip the game: ?classic opens the plain portfolio
if (new URLSearchParams(location.search).has("classic")) {
  location.replace("https://prathamesh-kulkarni-portfolio.vercel.app");
}

setLoading(8, "Waking the ruins…");

/* Loading progress in bytes (M8) — one meter over the three model files. The
   hero is needed for the first frame; the car and the guardians are not, so
   their loads wait in lateLoader's queue until the plaza is on screen. */
const modelBytes = createLoadProgress({
  names: ["hero.glb", "car.glb", "guardian.glb"],
  onUpdate: setModelPercent,
});
const heroLoader = modelBytes.wrapLoader(carLoader);
const lateLoader = createDeferredLoader(heroLoader);

/* ------------------------------------------------------------------ */
/* Renderer, scene, camera                                             */
/* ------------------------------------------------------------------ */

// the quality tier (M4): the stored Low / Medium / High choice if there is one.
// With no stored choice the engine falls back to the mobile tier on a coarse
// pointer and the full tier on a desktop — it needs the answer before it
// builds the composer, so it is read here rather than in the settings panel.
const storedTier = readStoredQuality(localStorage, SETTINGS_KEY);

const engine = createEngine({ tier: storedTier });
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
  tier: startTier,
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

// Volume 2, district 1 — Lamplighter's Lane, in ring 3's wedge 4
const lane = createLane(scene, { terrainHeight, addLightPool, addGlow });

/* ------------------------------------------------------------------ */
/* Station guardians — animated characters standing on each pad       */
/* ------------------------------------------------------------------ */

const guidesMod = createGuides(scene, {
  createGuardians,
  loader: lateLoader,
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
  // the tower footprints, so a note is never seeded inside a wall
  buildings,
  // M6: the first page picked up completes the opening objective
  onFirstNote: () => setObjective(FIRST_STEPS.stones),
});
/* ------------------------------------------------------------------ */
/* The car                                                             */
/* ------------------------------------------------------------------ */

// the car mesh, the driving physics, getting in and out, and the storm
// chaser all live in game/car.js
const car = createCar(state, {
  loader: lateLoader,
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
/* The hero — an archaeologist (Carve Lanternhill, CC0)               */
/* ------------------------------------------------------------------ */

// the hero model, his torch, the cape shader and the clip logic live in
// game/hero.js
const hero = createHero(state, {
  loader: heroLoader,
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

// the Rapier world, its colliders and the player/car bodies live in
// core/physics.js
const {
  world,
  playerBody,
  playerCollider,
  charCtrl,
  carBody,
  EYE,
} = createPhysics({
  RAPIER,
  terrainHeight,
  buildings,
  carStart: car.CAR.start,
  laneColliders: lane.colliders,
});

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
const { placeLamp, placedLamps, buildLamp, updateLamps, extinguishAll } = lamps;

/* ------------------------------------------------------------------ */
/* The Wick Rule — oil, planted lamps and the shadow volumes of the lane */
/* ------------------------------------------------------------------ */

const wick = createWick(scene, {
  state,
  getPlayer: () => playerBody,
  lane,
  buildLamp,
  updateLamps,
  extinguishAll,
  sfx,
});
const { updateWick, beginPlant, drawOil } = wick;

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
/* Replay: starting a run, and turning one into a link                 */
/* ------------------------------------------------------------------ */

// the start button begins the recording, seeded with the seed the layout was
// built from, and the fixed-step counter goes back to zero
function startRun() {
  replay.start(worldSeed);
  loop.resetReplaySteps();
}

// R: the run so far becomes the address bar and the clipboard. The prompt
// element is the one message surface the game already has.
function shareReplay() {
  replay.stop();
  const url = replay.toUrl();
  location.hash = url.slice(url.indexOf("#"));
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).catch(() => {});
  }
  state.promptFlash = { text: "Replay link copied", until: performance.now() + 2200 };
}

/* ------------------------------------------------------------------ */
/* Controls: keyboard, pointer lock, touch and gamepad                 */
/* ------------------------------------------------------------------ */

// M6: iOS Safari only runs an AudioContext that was created or resumed inside a
// user gesture, and the start button's click can still leave it suspended. The
// first pointerdown / touchstart anywhere resumes it (or creates it) once, then
// the listeners take themselves off.
installAudioUnlock(window);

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
  beginPlant,
  drawOil,
  blast,
  portalHop,
  jump,
  dash,
  toggleHelp,
  toggleTravel,
  togglePhoto,
  toggleFullscreen,
  toggleMute,
  replay,
  startRun,
  shareReplay,
});
const { controls, keys, E_VERB } = controlsMod;

/* ------------------------------------------------------------------ */
/* Minimap                                                             */
/* ------------------------------------------------------------------ */

const minimap = createMinimap({
  state,
  camera,
  STATIONS,
  getBuildings: () => buildings,
  getStones: () => stones,
  getNotes: () => noteItems,
  getSentinel: () => sentinel,
  isSentinelActive,
  getPlayer: () => playerBody,
  getCarBody: () => carBody,
  getLane: () => lane,
});
const { sizeMinimap, drawMinimap, updateMarker } = minimap;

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

/* ------------------------------------------------------------------ */
/* The quality tier (M4) — what Low / Medium / High changes at runtime  */
/* ------------------------------------------------------------------ */

// The tier is the base configuration: how many point lights the scene keeps,
// the moon's shadow map size, the bloom buffer size and whether depth of field
// may run. The adaptive ladder in game/loop.js still steps down on top of it
// and never back up, so a lagging device in the Low tier ends up with less
// than the Low tier, never more.
function applyQualityTier(tier) {
  const t = setActiveTier(tier);
  const lights = applyPointLightTier(scene, t);
  const shadowSize = applyShadowTier(moon, t);
  const bloomPx = applyBloomTier(bloom, window.innerWidth, window.innerHeight, t);
  // the depth-of-field pass is created only for a tier that allows it; when it
  // exists, game/loop.js decides per frame whether it runs
  if (bokehPass) bokehPass.enabled = false;
  return { tier: t, lights, shadowSize, bloomPx };
}

applyQualityTier(startTier);

/* ---- accessibility settings, kept in localStorage ---- */

// the settings panel, the screenshot button and the reset button live in
// ui/settings.js
const { settings } = createSettings({
  getControls: () => controls,
  composer,
  canvas,
  clearSave: () => save.clear(),
  // the floating-stick toggle reaches the touch code through this hook
  setFloatingStick: (on) => controlsMod.setFloatingStick(on),
  // the quality toggle reaches the renderer through this hook
  setQualityTier: (tier) => applyQualityTier(tier),
});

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
  updateWick,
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
  replay,
  jump,
  dash,
});

window.__p3d = { cobble, replay, heroActions: hero.actions, chaser: car.chaser, setWeather, ghost, save, get moveTarget() { return state.moveTarget; }, tapToMove: controlsMod.tapToMove, get placedLamps() { return placedLamps; }, placeLamp, wick, lane, skipIntro: loop.skipIntro, enterCar: car.enterCar, exitCar: car.exitCar, carBody, carMesh: car.carMesh, playerBody, camera, keys, game, stones, noteItems, sentinel, blast, jump, dash, portalHop, guides, getHero: hero.getHero, state: () => ({ carSpeed: state.carSpeed, driving: state.driving, carYaw: state.carYaw, heroState: hero.getState() }), quality: () => ({ tier: settings.quality, ...tierSpec(settings.quality) }) };

loop.animate();

// M6: what a stranger is told to do first. The marker points at the nearest
// note until one is picked up, so this line and that arrow agree.
setObjective(FIRST_STEPS.note);

setLoading(100, "Enter the ruins");
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    // M8: the plaza is on screen — the car and the guardians can load now
    loaderDone = true;
    lateLoader.start();
    loaderEl.classList.add("done");
    setTimeout(() => loaderEl.remove(), 700);
  });
});

/* ------------------------------------------------------------------ */
/* Resize                                                              */
/* ------------------------------------------------------------------ */

// M7: one handler for the three events that change innerWidth/innerHeight on
// a phone — resize, the rotation's orientationchange, and the iOS URL bar
// collapsing (a visualViewport resize). It resizes the renderer, the composer
// and the bloom buffer, and leaves the pixel ratio alone.
installResize({
  win: window,
  camera,
  renderer,
  composer,
  bloom,
  quality: () => settings.quality,
  applyBloomTier,
  before: () => sizeMinimap(),
});

/* ------------------------------------------------------------------ */


