// ---------------------------------------------------------------------------
// Controls: the pointer-lock camera, the keyboard shortcuts, the start button,
// the phone stick and drag-to-look, tap-to-move and the gamepad. Everything it
// triggers belongs to another module and is handed in as a dep.
// ---------------------------------------------------------------------------

import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";
import * as THREE from "three";
import { createGestureHint, HINT_TEXT } from "./firstRunHint.js";
import { createRotateHint, isLandscapePhone } from "./rotateHint.js";
import { initFullscreenButton } from "./fullscreenButton.js";

/* ------------------------------------------------------------------ */
/* The stick maths (M2)                                               */
/* ------------------------------------------------------------------ */

// A thumb that wobbles less than this many px around the stick's centre is
// resting, not steering: the player does not move. 6 px is about a millimetre
// and a half on a phone, so a thumb that is holding still never drifts.
export const STICK_DEAD_ZONE = 6;

// The knob stops this many px short of the ring's edge, so it never covers the
// border. The travel is ring width / 2 - this, i.e. 46 px for a 120 px ring.
export const STICK_RIM_INSET = 14;

/** The knob's travel in px for a ring of `ringWidth` px. */
export function stickTravel(ringWidth) {
  const w = Number(ringWidth) || 120;
  return Math.max(w / 2 - STICK_RIM_INSET, 1);
}

/* ------------------------------------------------------------------ */
/* The gesture rules (M3)                                              */
/* ------------------------------------------------------------------ */

// One gesture, one meaning:
//
//   tap on the scene        → walk there (a move target on the ground)
//   drag on the scene       → look (right half) or the stick (left half)
//   press in the left half  → the floating stick; lift without dragging and
//                             the same press is a walk order instead
//   a button, the ring or a panel → that control's own action, never a walk
//
// A touch is a TAP when it travels less than TAP_MAX_PX from where it landed
// AND lifts within TAP_MAX_MS of landing. 10 px is a little under 3 mm on a
// phone — smaller than the wobble of a thumb resting on the glass, and smaller
// than any deliberate drag. Anything further is a drag: on the right half it
// turns the camera, on the left half it steers the stick, and neither orders a
// walk. A press that lasts longer than 400 ms is a hold, not a tap.
export const TAP_MAX_PX = 10;
export const TAP_MAX_MS = 400;

/**
 * Thumb offset from the stick's centre in px → the knob's offset (clamped to
 * the rim) and the move axes.
 *
 *   x, y       the move axes in [-1, 1]: x right, y up (screen coordinates are
 *              y-down, so callers flip y for moveZ)
 *   knobX/Y    where the knob is drawn, clamped to the rim
 *   strength   0 inside the dead zone, then rescaled so the rim is full speed
 *
 * Inside `dead` px of the centre the axes are exactly 0. Beyond it the range
 * `dead … max` is mapped onto 0 … 1, so the ring's edge still means full
 * speed and the dead zone costs no top-end travel. The offset itself is never
 * clamped before the direction is taken, so a thumb that slides past the rim
 * keeps steering at full speed and picks up again when it comes back.
 */
export function stickVector(dx, dy, max = stickTravel(120), dead = STICK_DEAD_ZONE) {
  const len = Math.hypot(dx, dy);
  const ux = len > 0 ? dx / len : 0;
  const uy = len > 0 ? dy / len : 0;
  const clamped = Math.min(len, max);
  let strength = 0;
  if (len > dead && max > dead) strength = Math.min((len - dead) / (max - dead), 1);
  return {
    x: ux * strength,
    y: uy * strength,
    knobX: ux * clamped,
    knobY: uy * clamped,
    strength,
  };
}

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

  // M5: the one-time gesture hint. It lives in the HUD, outside the touch
  // layer, so it never takes a touch away from the stick or a button.
  const gestureHint = createGestureHint({
    el: document.getElementById("gesture-hint"),
  });

  // M10: the landscape nudge. Portrait is the one-handed layout, so a phone
  // held on its side gets one small line suggesting upright — once per phone,
  // dismissible, and it never takes a touch away from the game.
  const rotateHint = createRotateHint({
    el: document.getElementById("rotate-hint"),
    isLandscape: () => isLandscapePhone(window),
  });
  const rotateClose = document.getElementById("rotate-hint-close");
  if (rotateClose) rotateClose.addEventListener("click", () => rotateHint.dismiss());

  let mobileActive = false;
  let moveX = 0;
  let moveZ = 0;
  let lookYaw = 0;
  let lookPitch = 0;

  function startMobile() {
    mobileActive = true;
    startEl.classList.add("hidden");
    touchEl.classList.remove("hidden");
    // the first visit on a phone gets the three gestures for about three
    // seconds, or until the first touch; every visit after that gets nothing
    gestureHint.show();
    // M10: a phone that starts on its side gets the landscape line instead of
    // a nudge later; the orientation listeners below cover a mid-game turn
    rotateHint.refresh();
  }

  if (isTouch) {
    // a turn of the phone: the landscape line appears on the first sideways
    // moment and goes away when the phone is held upright again. Cheap, and
    // only on a touch device — the desktop never sees the line.
    window.addEventListener("orientationchange", () => rotateHint.refresh());
    window.addEventListener("resize", () => rotateHint.refresh());

    // the start card, in the words a phone uses: tap, not click
    startBtn.textContent = "Tap to enter";
    const sub = document.querySelector(".start .sub");
    if (sub)
      sub.textContent =
        "Full-stack & AI engineer. A walkable 3D CV — tap in, then walk to the glowing note.";
    const small = document.querySelector(".start .small");
    if (small) small.textContent = HINT_TEXT;
    const keyHint = document.querySelector(".hint");
    if (keyHint) keyHint.style.display = "none";
  }

  // left thumb stick → moveX / moveZ in [-1, 1]
  //
  // The stick has two modes. Floating (the default, M2): a touch anywhere in
  // the left half of the screen puts the ring under the thumb and steers from
  // there. Fixed: the ring stays in its bottom-left corner and only a touch
  // inside it steers. The mode is a setting, kept in localStorage with the
  // rest of them (see ui/settings.js).
  let floatingStick = true;
  try {
    const saved = JSON.parse(localStorage.getItem("p3d-settings") || "{}") || {};
    if (typeof saved.floatingStick === "boolean") floatingStick = saved.floatingStick;
  } catch {
    /* no storage, or broken JSON: the floating stick is the default */
  }

  let stickPointer = null;
  // where the stick is centred, in client coordinates — the touch point when
  // floating, the ring's centre when fixed
  let stickOriginX = 0;
  let stickOriginY = 0;
  let stickMax = stickTravel(120);

  function applyStickMode() {
    // the floating ring is hidden and untouchable until a thumb lands; the
    // fixed ring sits in its corner and takes the touch itself
    if (stickEl.classList) stickEl.classList.toggle("floating", floatingStick);
    if (stickEl.classList) stickEl.classList.remove("live");
    if (!floatingStick) {
      // hand the ring back to the stylesheet's bottom-left corner
      stickEl.style.left = "";
      stickEl.style.top = "";
      stickEl.style.bottom = "";
    }
  }

  function setFloatingStick(on) {
    floatingStick = !!on;
    if (stickPointer === null) applyStickMode();
    return floatingStick;
  }

  applyStickMode();

  function updateStick(e) {
    const v = stickVector(e.clientX - stickOriginX, e.clientY - stickOriginY, stickMax);
    knobEl.style.transform = `translate(${v.knobX}px, ${v.knobY}px)`;
    // `|| 0` so a dead-zone rest is a plain 0 and never -0
    moveX = v.x || 0;
    moveZ = -v.y || 0;
  }

  function endStick() {
    stickPointer = null;
    knobEl.style.transform = "translate(0, 0)";
    moveX = 0;
    moveZ = 0;
    if (stickEl.classList) stickEl.classList.remove("live");
  }

  // M5: any touch on the touch layer — the ring or an action button — puts the
  // gesture hint away early
  touchEl.addEventListener("pointerdown", () => gestureHint.dismiss());

  // the fixed stick: the ring itself takes the touch, and the origin is the
  // middle of the ring wherever the stylesheet has put it
  stickEl.addEventListener("pointerdown", (e) => {
    const r = stickEl.getBoundingClientRect();
    stickOriginX = r.left + r.width / 2;
    stickOriginY = r.top + r.height / 2;
    stickMax = stickTravel(r.width);
    stickPointer = e.pointerId;
    if (stickEl.setPointerCapture) stickEl.setPointerCapture(e.pointerId);
    updateStick(e);
  });
  stickEl.addEventListener("pointermove", (e) => {
    if (e.pointerId === stickPointer) updateStick(e);
  });
  stickEl.addEventListener("pointerup", endStick);
  stickEl.addEventListener("pointercancel", endStick);

  // the floating stick: a touch in the left half of the screen puts the ring
  // under the thumb. The pointer is captured on the canvas, so the thumb can
  // slide right off the ring and the maths keeps tracking it.
  function beginFloatingStick(e) {
    const r = stickEl.getBoundingClientRect();
    const w = r.width || 120;
    const h = r.height || w;
    stickMax = stickTravel(w);
    stickOriginX = e.clientX;
    stickOriginY = e.clientY;
    stickPointer = e.pointerId;
    // centre the ring on the touch point, over the stylesheet's corner
    stickEl.style.left = `${e.clientX - w / 2}px`;
    stickEl.style.top = `${e.clientY - h / 2}px`;
    stickEl.style.bottom = "auto";
    if (stickEl.classList) stickEl.classList.add("live");
    if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
    updateStick(e);
  }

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
  // the one pointer that landed on the scene — a pointerup that never had a
  // pointerdown on the scene is not a tap
  let tapPointer = null;

  /**
   * Is this pointer event on the scene itself?
   *
   * The canvas is the scene. A pointerdown whose target is a button, the ring
   * or a panel belongs to that control and must not also start a look drag, a
   * stick or a walk order. The same test runs on the way up: a finger that
   * lands on the scene and lifts over a button was not a tap on the ground.
   * An event with no target at all (a synthetic one in the tests) is the
   * scene.
   */
  function onScene(e) {
    return !e.target || e.target === canvas;
  }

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

  /** A short touch that did not travel is a "walk there" order, either half. */
  function isTap(e) {
    const moved = Math.hypot(e.clientX - tapStartX, e.clientY - tapStartY);
    return moved < TAP_MAX_PX && performance.now() - tapStartT < TAP_MAX_MS;
  }

  canvas.addEventListener("pointerdown", (e) => {
    // the first touch on the scene puts the gesture hint away, even if this
    // pointer turns out to be one the stick or a drag will ignore
    gestureHint.dismiss();
    if (!mobileActive || e.pointerId === stickPointer) return;
    // a press on a button, the ring or a panel is that control's, not the
    // scene's: it must not start a look drag, a stick or a walk order
    if (!onScene(e)) return;
    tapStartX = e.clientX;
    tapStartY = e.clientY;
    tapStartT = performance.now();
    tapPointer = e.pointerId;
    // the left half of the screen is the stick's: the ring appears under the
    // thumb and this pointer steers, it does not look
    if (floatingStick && e.clientX < window.innerWidth / 2 && stickPointer === null) {
      beginFloatingStick(e);
      return;
    }
    lookPointer = e.pointerId;
    lookLastX = e.clientX;
    lookLastY = e.clientY;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerId === stickPointer) {
      updateStick(e);
      return;
    }
    if (e.pointerId !== lookPointer) return;
    lookYaw -= (e.clientX - lookLastX) * 0.0045;
    lookPitch -= (e.clientY - lookLastY) * 0.0045;
    lookPitch = Math.max(-1.15, Math.min(1.15, lookPitch));
    lookLastX = e.clientX;
    lookLastY = e.clientY;
  });
  canvas.addEventListener("pointerup", (e) => {
    // a walk order needs the whole gesture on the scene: it started on the
    // canvas, it ended on the canvas, it did not travel and it was quick
    const tapped = e.pointerId === tapPointer && onScene(e) && isTap(e);
    if (e.pointerId === tapPointer) tapPointer = null;
    if (e.pointerId === stickPointer) {
      endStick();
      // a short tap with no drag still walks there, dead zone and all
      if (tapped) tapToMove(e.clientX, e.clientY);
      return;
    }
    if (e.pointerId === lookPointer) {
      lookPointer = null;
      // a short tap with no drag is a "walk there" order; a drag is a look
      if (tapped) tapToMove(e.clientX, e.clientY);
    }
  });
  canvas.addEventListener("pointercancel", (e) => {
    if (e.pointerId === tapPointer) tapPointer = null;
    if (e.pointerId === stickPointer) endStick();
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

  // M11: the fullscreen button hides itself where the API is missing (iPhone
  // Safari has no page fullscreen), so the phone never gets a dead control.
  // The toggle is the game's one toggleFullscreen, handed in as a dep.
  initFullscreenButton({
    btn: document.getElementById("btn-fullscreen"),
    toggle: toggleFullscreen,
    doc: document,
  });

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
    gestureHint,
    rotateHint,
    getStickOrigin: () => ({ x: stickOriginX, y: stickOriginY }),
    getStickTravel: () => stickMax,
    isFloatingStick: () => floatingStick,
    setFloatingStick,
    getMoveX: () => moveX,
    getMoveZ: () => moveZ,
    getLookYaw: () => lookYaw,
    getLookPitch: () => lookPitch,
    getPadMoveX: () => padMoveX,
    getPadMoveZ: () => padMoveZ,
  };
}
