// ---------------------------------------------------------------------------
// Controls: the pointer-lock camera, the keyboard shortcuts, the start button,
// the phone stick and drag-to-look, tap-to-move and the gamepad. Everything it
// triggers belongs to another module and is handed in as a dep.
// ---------------------------------------------------------------------------

import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";
import * as THREE from "three";

export function createControls(deps) {
  const {
    camera,
    canvas,
    state,
    sfx,
    initAudio,
    INTRO_LEN,
    ghost,
    game,
    getWeather,
    getPanelOpen,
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
    // replay wiring: startRun(seed) begins recording, shareReplay() turns the
    // run so far into a link. Both are optional so the tests can leave them out
    startRun,
    shareReplay,
  } = deps;

  const controls = new PointerLockControls(camera, document.body);
  state.controls = controls;

  const keys = new Set();
  state.keys = keys;
  window.addEventListener("keydown", (e) => {
    // Escape is the one key that still works in a replay: it lets you out
    if (e.code === "Escape") {
      closePanel();
      toggleHelp(false);
      return;
    }
    // during a replay the log is the only input, so a live keypress must not
    // start anything
    if (state.replay && state.replay.isReplaying && state.replay.isReplaying()) return;
    keys.add(e.code);
    if (e.code === "KeyE") {
      // the Wick Rule's two verbs — both are no-ops unless you are standing at
      // a dead post or a wick font on Lamplighter's Lane
      if (beginPlant) beginPlant();
      if (drawOil) drawOil();
      tryInteract();
    }
    if (e.code === "KeyH") toggleHelp();
    if (e.code === "KeyG") setWeather(getWeather() + 1);
    if (e.code === "KeyM") toggleTravel();
    if (e.code === "KeyP") togglePhoto();
    if (e.code === "KeyN") toggleMute();
    if (e.code === "KeyV") toggleFullscreen();
    if (e.code === "KeyT") {
      state.torchOn = !state.torchOn;
      sfx.torch();
    }
    if (e.code === "KeyL") placeLamp();
    if (e.code === "KeyF") blast();
    if (e.code === "KeyQ") portalHop();
    if (e.code === "KeyR" && shareReplay) shareReplay();
    if (e.code === "Space" && !state.driving) jump();
    if (e.code === "ShiftLeft" && !state.driving) dash();
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  const startEl = document.getElementById("start");
  const startBtn = document.getElementById("start-btn");
  startBtn.addEventListener("click", () => {
    initAudio();
    if (!game.started) {
      game.started = true;
      game.startAt = performance.now();
      state.introT = INTRO_LEN;
      ghost.reset();
      // the run is recorded from its first fixed step, seeded with the seed the
      // world was built from
      if (startRun) startRun();
    }
    if (isTouch) startMobile();
    else controls.lock();
  });
  controls.addEventListener("lock", () => startEl.classList.add("hidden"));
  controls.addEventListener("unlock", () => {
    if (!getPanelOpen() && !state.driving) startEl.classList.remove("hidden");
  });

  // a run opened from a replay link plays itself: no start button to press, no
  // fly-in, and no pointer lock — the log is the input
  if (state.replay && state.replay.isReplaying && state.replay.isReplaying()) {
    game.started = true;
    game.startAt = performance.now();
    state.introT = 0;
    startEl.classList.add("hidden");
  }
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

  /* ---- tap-to-move on touch: tap the ground and walk there ---- */

  const tapRay = new THREE.Raycaster();
  const tapNdc = new THREE.Vector2();
  const tapPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const tapHit = new THREE.Vector3();

  let tapStartX = 0;
  let tapStartY = 0;
  let tapStartT = 0;

  function tapToMove(clientX, clientY) {
    tapNdc.set(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1
    );
    tapRay.setFromCamera(tapNdc, camera);
    if (tapRay.ray.intersectPlane(tapPlane, tapHit)) {
      state.moveTarget = { x: tapHit.x, z: tapHit.z };
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!mobileActive || e.pointerId === stickPointer) return;
    lookPointer = e.pointerId;
    lookLastX = e.clientX;
    lookLastY = e.clientY;
    tapStartX = e.clientX;
    tapStartY = e.clientY;
    tapStartT = performance.now();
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
    if (e.pointerId === lookPointer) {
      lookPointer = null;
      // a short tap with no drag is a "walk there" order
      const moved = Math.hypot(e.clientX - tapStartX, e.clientY - tapStartY);
      if (moved < 10 && performance.now() - tapStartT < 400) {
        tapToMove(e.clientX, e.clientY);
      }
    }
  });
  canvas.addEventListener("pointercancel", (e) => {
    if (e.pointerId === lookPointer) lookPointer = null;
  });

  actBtn.addEventListener("click", () => {
    if (drawOil) drawOil();
    tryInteract();
  });

  const btnJump = document.getElementById("btn-jump");
  const btnBlast = document.getElementById("btn-blast");
  const btnDash = document.getElementById("btn-dash");
  const btnPlant = document.getElementById("btn-plant");
  if (btnJump) btnJump.addEventListener("click", () => jump());
  if (btnBlast) btnBlast.addEventListener("click", () => blast());
  if (btnDash) btnDash.addEventListener("click", () => dash());
  if (btnPlant && beginPlant) btnPlant.addEventListener("click", () => beginPlant());

  const E_VERB = isTouch ? "Tap" : "Press";
  /* ---- gamepad: left stick to move, face buttons for the actions ---- */

  let padMoveX = 0;
  let padMoveZ = 0;
  const padPrev = {};

  function pollGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads && Array.from(pads).find((p) => p && p.connected);
    if (!gp) {
      padMoveX = 0;
      padMoveZ = 0;
      return;
    }
    const dead = (v) => (Math.abs(v) < 0.18 ? 0 : v);
    padMoveX = dead(gp.axes[0] || 0);
    padMoveZ = dead(gp.axes[1] || 0);

    const pressed = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const edge = (i, fn) => {
      if (pressed(i) && !padPrev[i]) fn();
      padPrev[i] = pressed(i);
    };
    edge(0, () => {
      if (drawOil) drawOil();
      tryInteract();
    });
    edge(1, () => jump());
    edge(2, () => dash());
    edge(3, () => blast());
    edge(5, () => {
      state.torchOn = !state.torchOn;
      sfx.torch();
    });
    edge(9, () => toggleHelp());
  }

  return {
    controls,
    keys,
    isTouch,
    E_VERB,
    startEl,
    startBtn,
    pollGamepad,
    tapToMove,
    getMobileActive: () => mobileActive,
    getMoveX: () => moveX,
    getMoveZ: () => moveZ,
    getLookYaw: () => lookYaw,
    getLookPitch: () => lookPitch,
    getPadMoveX: () => padMoveX,
    getPadMoveZ: () => padMoveZ,
  };
}
