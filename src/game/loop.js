// ---------------------------------------------------------------------------
// The loop: the frame tick (auto quality, lightning, the fixed physics step,
// every per-frame update, the cameras) and the walker that moves the hero
// around. Everything it needs from the rest of the game is handed in as deps,
// and the values it shares with the hero and the car sit in the state object.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import { maskOf, keysOf } from "./replay.js";
import { tierSpec } from "../core/quality.js";

// a short fly-in over the ruins when the run starts
export const INTRO_LEN = 3.6;

export function createLoop(state, deps) {
  const {
    pollGamepad,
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
    updateChase,
    drawMinimap,
    updateMarker,
    updateSentinelBar,
    updateDayNight,
    formatClock,
    blip,
    updateFootsteps,
    updateEngine,
    updateHero,
    capeUniforms,
    ghost,
    driveCar,
    syncCarMesh,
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
    eVerb,
    getWeather,
    getPanelOpen,
    getActiveGuide,
    getMobileActive,
    getMoveX,
    getMoveZ,
    getPadMoveX,
    getPadMoveZ,
    getLookYaw,
    getLookPitch,
  } = deps;

// optional: the run recorder/replayer and the two actions controls.js fires on
// a keydown edge. The loop still builds without any of them (the tests do that)
const replay = deps.replay || null;
const doJump = typeof deps.jump === "function" ? deps.jump : () => {};
const doDash = typeof deps.dash === "function" ? deps.dash : () => {};

// ---------------------------------------------------------------------------
// Replay. The fixed physics step is the unit a run log is written in: while
// recording, every step's input — the key mask and the look yaw/pitch — is
// offered to the log, and while replaying the log drives the step instead of
// the keyboard.
// ---------------------------------------------------------------------------

// the fixed steps since the run started; main.js resets it when a run starts
// or a replay is loaded
let replayStep = 0;
// the key set the walker reads for the current fixed step: the recorded one
// while replaying, null (so the live keys) otherwise
let stepKeys = null;
// the previous recorded mask, for the rising edges of jump and dash
let lastMask = 0;

const SPACE_BIT = maskOf(["Space"]);
const SHIFT_BIT = maskOf(["ShiftLeft"]);

// runs once per fixed step, before the walker: record the input, or read it
// back out of the log
function replayStepInput() {
  if (!replay || typeof replay.isReplaying !== "function") return;

  if (replay.isReplaying()) {
    const input = replay.inputAt(replayStep);
    const mask = input ? input.keys : 0;
    if (!stepKeys) stepKeys = new Set();
    stepKeys.clear();
    for (const code of keysOf(mask)) stepKeys.add(code);
    // the log stores the look as yaw/pitch, the same pair the touch controls
    // write: camera.rotation.set(pitch, yaw, 0)
    if (input) state.camera.rotation.set(input.pitch, input.yaw, 0);
    // jump and dash are keydown edges in controls.js, so a mask alone would
    // never fire them: replay them off the rising edge of their bit
    const rising = mask & ~lastMask;
    if (rising & SPACE_BIT) doJump();
    if (rising & SHIFT_BIT) doDash();
    lastMask = mask;
    return;
  }

  stepKeys = null;
  lastMask = 0;
  if (replay.mode === "record") {
    replay.recordFrame(replayStep, {
      keys: maskOf(state.keys),
      yaw: state.camera.rotation.y,
      pitch: state.camera.rotation.x,
    });
  }
}

const right = new THREE.Vector3();

let bobPhase = 0;
const FIXED_DT = 1 / 60;
let physAcc = 0;
let frameCount = 0;
let moveVX = 0;
let moveVZ = 0;

let flashTimer = 2.5;

let fpsSamples = 0;
let fpsTime = 0;
let qualityStep = 0;

// ---------------------------------------------------------------------------
// M7 — pause and resume.
//
// A hidden tab gets no frames, so the clock keeps its old timestamp and the
// first frame back would hand the whole hidden stretch over as one delta: a
// 30 s hidden tab would run 30 s of simulation on return (clamped to 0.05 s,
// but still a lurch, and the fixed-step accumulator would burst through its
// slices). Two halves fix it — the frame steps nothing while document.hidden,
// and the visibility change restarts the clock so the delta read on the way
// back is the time since the tab became visible again, not the time since the
// last frame before it went away.
// ---------------------------------------------------------------------------

// is the tab in the background right now? (no document at all — the node
// tests that never stub one — means no.)
function isHidden() {
  return typeof document !== "undefined" && !!document.hidden;
}

// Throw away the time the tab spent hidden. The clock is stopped and started
// again so its old timestamp is now; elapsedTime is put back where it was so
// the shader time (the embers, the cape, the sky) carries on instead of
// jumping back to zero.
function resetClock() {
  const clock = state.clock;
  if (!clock) return;
  const elapsed = typeof clock.elapsedTime === "number" ? clock.elapsedTime : 0;
  if (typeof clock.stop === "function" && typeof clock.start === "function") {
    clock.stop();
    clock.start();
    if (typeof clock.elapsedTime === "number") clock.elapsedTime = elapsed;
    return;
  }
  // a clock with no start/stop only has its pending delta swallowed
  if (typeof clock.getDelta === "function") clock.getDelta();
}

function onVisibilityChange() {
  if (isHidden()) {
    // stop the clock so nothing accumulates while the tab is away
    if (state.clock && typeof state.clock.stop === "function") state.clock.stop();
    return;
  }
  resetClock();
}

if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  document.addEventListener("visibilitychange", onVisibilityChange);
}

function cinematicCamera(dt) {
  const activeGuide = getActiveGuide();
  if (!getPanelOpen() || !activeGuide) return;
  const gp = activeGuide.mesh.position;
  const pp = state.playerBody.translation();
  const dir = state.tmpA.set(pp.x - gp.x, 0, pp.z - gp.z);
  if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
  dir.normalize();

  // stand off to one side of the guide, and aim right of them so the
  // guardian sits in the left half while the panel takes the right
  const perpX = dir.z;
  const perpZ = -dir.x;
  state.camDesired.set(
    gp.x + dir.x * 4.2 + perpX * 2.0,
    2.35,
    gp.z + dir.z * 4.2 + perpZ * 2.0
  );
  state.camera.position.lerp(state.camDesired, 1 - Math.pow(0.002, dt));
  state.camTarget.set(gp.x + perpX * 1.0, 1.45, gp.z + perpZ * 1.0);
  state.camera.lookAt(state.camTarget);
}

function animate() {
  requestAnimationFrame(animate);
  const { clock, camera, renderer, composer } = state;
  // M7: a hidden tab steps nothing — no physics, no updaters, no render. The
  // clock is not read here either: the visibility listener restarts it on the
  // way back, so the first delta after a resume is small.
  if (isHidden()) return;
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
    } else if (fps < 20 && qualityStep === 2) {
      qualityStep = 3;
      bloom.enabled = false;
    }
  }

  // green lightning flickering over the ruins
  flashTimer -= dt;
  if (flashTimer <= 0) {
    flashTimer = getWeather() === 2 ? 0.7 + Math.random() * 2 : 4 + Math.random() * 8;
    state.flashLevel = getWeather() === 0 ? 0.5 : 1;
  }
  if (state.flashLevel > 0) {
    state.flashLevel = Math.max(0, state.flashLevel - dt * 3.5);
    hemi.intensity = skyState.hemiBase + state.flashLevel * 2.6;
    moon.intensity = skyState.moonBase + state.flashLevel * 2.2;
  }

  pollGamepad();

  if (isPhotoMode()) {
    // photo mode: the world holds still, the frame keeps rendering
    composer.render();
    return;
  }

  // fixed timestep: the simulation always advances in 1/60 s slices, so the
  // hero and the car behave the same at 30 fps and at 144 fps
  physAcc = Math.min(physAcc + dt, 0.1);
  let physSteps = 0;
  while (physAcc >= FIXED_DT && physSteps < 5) {
    // the log is written and read in fixed steps, so this is where the run's
    // input comes from
    replayStepInput();
    if (state.driving) driveCar(FIXED_DT);
    else walk(FIXED_DT);
    state.world.step();
    physAcc -= FIXED_DT;
    physSteps += 1;
    replayStep += 1;
  }

  driftEmbers(dt);
  driftDebris(dt, clock.elapsedTime);
  driftDust(dt, clock.elapsedTime);
  updateGame(dt);
  updateGuides(dt, clock.elapsedTime);
  updateBirds(dt, clock.elapsedTime);
  updateSecret(dt, clock.elapsedTime);
  updateNotes(dt, clock.elapsedTime);
  if (updateWick) updateWick(dt);
  updateChase(dt);
  ghost.record(dt);
  ghost.replay();
  updateHero(dt);
  capeUniforms.uTime.value = clock.elapsedTime;
  capeUniforms.uSpeed.value = Math.min(1, state.heroSpeed / 9);
  cinematicCamera(dt);

  // a short fly-in over the ruins when the run starts. With reduced motion on
  // it is skipped outright: the follow camera below eases in from wherever the
  // camera already is, so nothing jumps.
  if (state.introT > 0 && settings.reduceMotion) state.introT = 0;
  if (state.introT > 0) {
    state.introT -= dt;
    const k = Math.min(1, 1 - state.introT / INTRO_LEN);
    const ease = k * k * (3 - 2 * k);
    camera.position.set(
      46 + (0 - 46) * ease,
      30 + (2.6 - 30) * ease,
      58 + (16.4 - 58) * ease
    );
    camera.lookAt(0, 9 - 6 * ease, -2);
  }

  const activeGuide = getActiveGuide();
  if (bokehPass) {
    // only while a station panel is open, focused on its guardian — and only on
    // a quality tier that allows depth of field at all (M4). The adaptive
    // ladder still steps it down from there: qualityStep 1 turns it off.
    bokehPass.enabled =
      !!activeGuide && qualityStep === 0 && tierSpec(settings.quality).bokeh;
    if (activeGuide) {
      bokehPass.uniforms["focus"].value = camera.position.distanceTo(
        activeGuide.mesh.position
      );
    }
  }
  // field of view eases toward the current target
  if (Math.abs(camera.fov - state.fovTarget) > 0.02) {
    camera.fov += (state.fovTarget - camera.fov) * (1 - Math.pow(0.004, dt));
    camera.updateProjectionMatrix();
  }

  // a short shake when something hits you
  if (state.shake > 0 && !settings.reduceMotion) {
    state.shake = Math.max(0, state.shake - dt);
    const s = state.shake * 0.5;
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s;
  }

  if (frameCount % 6 === 0) {
    updateDayNight(dt * 6, state.scene, sky);
    if (clockEl) clockEl.textContent = formatClock();
  }

  // the shadow box follows the hero
  {
    const pt = state.playerBody.translation();
    sky.targetX = pt.x;
    sky.targetZ = pt.z;
  }

  // a quiet cricket chirp after dark
  if (skyState.nightFactor > 0.5 && Math.random() < dt * 0.7) {
    blip(1700 + Math.random() * 900, 0.05, "sine", 0.02);
  }

  // footsteps while walking on the ground, engine pitch while driving
  updateFootsteps(
    dt,
    !state.driving && state.heroSpeed > 0.5 && state.charCtrl.computedGrounded()
  );
  updateEngine(state.driving, state.carSpeed);
  composer.render();
  frameCount += 1;
  if (frameCount % 2 === 0) {
    drawMinimap();
    updateMarker();
    updateSentinelBar();
  }
}

function walk(dt) {
  const { camera, controls, charCtrl, playerCollider } = state;
  // the recorded key set wins while a replay is running, so a live keypress
  // cannot steer the run
  const keys = stepKeys || state.keys;
  const replaying = !!replay && typeof replay.isReplaying === "function" && replay.isReplaying();
  const playerBody = state.playerBody;
  const game = state.game;
  const mobileActive = getMobileActive();
  const moveX = getMoveX();
  const moveZ = getMoveZ();
  const padMoveX = getPadMoveX();
  const padMoveZ = getPadMoveZ();
  const forward = state.forward;
  const t = playerBody.translation();

  camera.getWorldDirection(forward);
  forward.y = 0;
  forward.normalize();
  right.crossVectors(forward, state.up).normalize();

  const dashing = performance.now() / 1000 < game.dashUntil;
  const speed = (keys.has("ShiftLeft") ? 9 : 5.5) * (dashing ? 3 : 1);
  let dx = 0;
  let dz = 0;

  // a replay has no pointer lock and no thumb on the stick, so the gate has to
  // let it through or the hero would stand still
  if ((controls.isLocked || mobileActive || replaying) && !getPanelOpen()) {
    if (mobileActive) {
      dx += forward.x * moveZ + right.x * moveX;
      dz += forward.z * moveZ + right.z * moveX;

      // the stick wins over a tap target
      if (moveX !== 0 || moveZ !== 0) state.moveTarget = null;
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

  // tap-to-move: walk to the last tapped point until you get there
  if (mobileActive && state.moveTarget && moveX === 0 && moveZ === 0) {
    const tx = state.moveTarget.x - t.x;
    const tz = state.moveTarget.z - t.z;
    const d = Math.hypot(tx, tz);
    if (d < 0.9) state.moveTarget = null;
    else {
      dx += tx / d;
      dz += tz / d;
    }
  }

  // the gamepad stick works without a pointer lock
  if (padMoveX || padMoveZ) {
    dx += forward.x * padMoveZ + right.x * padMoveX;
    dz += forward.z * padMoveZ + right.z * padMoveX;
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

  state.vy -= 22 * dt;
  let dy = state.vy * dt;

  charCtrl.computeColliderMovement(playerCollider, { x: dx, y: dy, z: dz });
  const moved = charCtrl.computedMovement();
  if (charCtrl.computedGrounded()) state.vy = 0;

  playerBody.setNextKinematicTranslation({
    x: t.x + moved.x,
    y: t.y + moved.y,
    z: t.z + moved.z,
  });

  const nt = playerBody.translation();

  state.heroSpeed = Math.hypot(moved.x, moved.z) / Math.max(dt, 0.0001);
  state.heroDirX = moved.x;
  state.heroDirZ = moved.z;

  // third-person camera: behind the hero, along the way you are looking
  if (len > 0) bobPhase += dt * (dashing ? 17 : 11);
  const bob = len > 0 && !settings.reduceMotion ? Math.sin(bobPhase) * 0.03 : 0;

  camera.getWorldDirection(state.tmpA);
  state.tmpA.y = 0;
  if (state.tmpA.lengthSq() < 0.0001) state.tmpA.set(0, 0, -1);
  state.tmpA.normalize();

  state.camDesired.set(
    nt.x - state.tmpA.x * 4.4,
    nt.y + 1.55 + bob,
    nt.z - state.tmpA.z * 4.4
  );
  camera.position.lerp(state.camDesired, 1 - Math.pow(0.0004, dt));

  state.fovTarget = dashing ? 78 : keys.has("ShiftLeft") ? 74 : 70;

  // the touch look would fight the recorded look, so it stands down in a replay
  if (mobileActive && !replaying) camera.rotation.set(getLookPitch(), getLookYaw(), 0);

  // proximity: stations first, then the car
  let found = null;
  for (const st of STATIONS) {
    const d = Math.hypot(nt.x - st.pos[0], nt.z - st.pos[2]);
    if (d < 2.4) found = st;
  }

  const ct = state.carBody.translation();
  const carDist = Math.hypot(nt.x - ct.x, nt.z - ct.z);
  const nowNearCar = carDist < 3.4;

  if (nowNearCar !== state.nearCar) state.nearCar = nowNearCar;

  if (found !== state.nearStation) {
    state.nearStation = found;
  }

  // a short message ("Replay link copied") holds the prompt until it expires,
  // then the prompt goes back to whatever is nearby
  const flash = state.promptFlash;
  const flashing = !!flash && performance.now() < flash.until;
  if (flash && !flashing) state.promptFlash = null;

  if (flashing) {
    promptEl.textContent = flash.text;
    promptEl.classList.remove("hidden");
  } else if (getPanelOpen()) {
    promptEl.classList.add("hidden");
  } else if (state.nearCar) {
    promptEl.textContent = `${eVerb} E — drive`;
    promptEl.classList.remove("hidden");
  } else if (state.nearStation) {
    promptEl.textContent = `${eVerb} E — ${state.nearStation.label}`;
    promptEl.classList.remove("hidden");
  } else {
    promptEl.classList.add("hidden");
  }

  // keep the car mesh in sync (it can be pushed around by the physics)
  syncCarMesh();
}

  return {
    animate,
    walk,
    cinematicCamera,
    skipIntro: () => {
      state.introT = 0;
    },
    // a new run (or a loaded replay) starts counting fixed steps from zero
    resetReplaySteps: () => {
      replayStep = 0;
      stepKeys = null;
      lastMask = 0;
    },
  };
}
