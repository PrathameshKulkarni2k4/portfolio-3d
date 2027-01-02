// ---------------------------------------------------------------------------
// The accessibility settings panel (sensitivity, reduced motion, big text, the
// floating stick, the quality tier),
// the "save a screenshot" button and the "reset progress" button. The settings
// are kept in localStorage under one key; the reset button calls the save
// store handed in as `clearSave`.
//
// DOM-only: the elements are looked up when the factory runs, and the hooks
// it needs from the game — the controls, the composer/canvas pair and the
// save store — come in as deps.
// ---------------------------------------------------------------------------

import { prefersReducedMotion, resolveReduceMotion } from "./a11y.js";
import { QUALITY_TIERS, defaultTier, resolveTier } from "../core/quality.js";

export const SETTINGS_KEY = "p3d-settings";

export function createSettings(deps = {}) {
  const { getControls, composer, canvas, clearSave, setFloatingStick, setQualityTier } =
    deps;

  // the pointer this panel was opened on decides the default quality tier:
  // the mobile tier on a phone, the full tier on a desktop (M4)
  const isCoarse =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    !!window.matchMedia("(pointer: coarse)").matches;

  // floatingStick: the phone stick appears under the thumb (M2). It is the
  // default; the fixed corner stick is the opt-out.
  // quality: low / medium / high, the mobile tier by default on a coarse
  // pointer and the full desktop behaviour otherwise (M4).
  const settings = {
    sens: 1,
    reduceMotion: false,
    bigText: false,
    floatingStick: true,
    quality: defaultTier(isCoarse),
  };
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
    prefersReducedMotion()
  );
  // a stored tier wins; a missing or unknown one falls back to the default for
  // this pointer
  settings.quality = resolveTier(storedSettings.quality, isCoarse);

  const sensEl = document.getElementById("set-sens");
  const motionEl = document.getElementById("set-motion");
  const bigEl = document.getElementById("set-big");
  const floatingEl = document.getElementById("set-floating");
  const qualityEl = document.getElementById("set-quality");

  function applySettings() {
    const controls = getControls();
    if (controls) controls.pointerSpeed = settings.sens;
    document.body.classList.toggle("big-text", !!settings.bigText);
    if (sensEl) sensEl.value = String(settings.sens);
    if (motionEl) motionEl.checked = !!settings.reduceMotion;
    if (bigEl) bigEl.checked = !!settings.bigText;
    if (floatingEl) floatingEl.checked = !!settings.floatingStick;
    if (setFloatingStick) setFloatingStick(!!settings.floatingStick);
    if (qualityEl) qualityEl.value = settings.quality;
    if (setQualityTier) setQualityTier(settings.quality);
    try {
      const toSave = { ...settings };
      if (motionFromSystem) delete toSave.reduceMotion;
      if (!QUALITY_TIERS.includes(toSave.quality)) toSave.quality = defaultTier(isCoarse);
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
  if (floatingEl) {
    floatingEl.addEventListener("change", () => {
      settings.floatingStick = floatingEl.checked;
      applySettings();
    });
  }
  if (qualityEl) {
    qualityEl.addEventListener("change", () => {
      settings.quality = resolveTier(qualityEl.value, isCoarse);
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
      if (clearSave) clearSave();
      location.reload();
    });
  }

  return {
    settings,
    applySettings,
    SETTINGS_KEY,
    sensEl,
    motionEl,
    bigEl,
    floatingEl,
    qualityEl,
    QUALITY_TIERS,
  };
}
