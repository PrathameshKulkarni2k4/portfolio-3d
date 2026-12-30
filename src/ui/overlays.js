// ---------------------------------------------------------------------------
// Overlay UI: help, fast travel, photo mode, fullscreen.
// Only the DOM — the game hands it hooks for locking the pointer and moving
// the player, so this file has no three.js or physics imports.
// ---------------------------------------------------------------------------

import { STATIONS } from "../config.js";

const helpEl = document.getElementById("help");
const helpBtn = document.getElementById("help-btn");
const helpClose = document.getElementById("help-close");
const photoHint = document.getElementById("photo-hint");
const travelEl = document.getElementById("travel");
const travelList = document.getElementById("travel-list");

let photoMode = false;

const hooks = {
  onTravel: () => {},
  lock: () => {},
  unlock: () => {},
  isMobile: () => false,
};

export function initOverlays(next) {
  Object.assign(hooks, next);
  buildTravel();
  if (helpBtn) helpBtn.addEventListener("click", () => toggleHelp());
  if (helpClose) helpClose.addEventListener("click", () => toggleHelp(false));
}

export function isPhotoMode() {
  return photoMode;
}

export function togglePhoto() {
  photoMode = !photoMode;
  document.body.classList.toggle("photo", photoMode);
  if (photoHint) photoHint.classList.toggle("hidden", !photoMode);
}

export function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.();
}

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

export function toggleTravel(force) {
  if (!travelEl) return;
  const show = force !== undefined ? force : travelEl.classList.contains("hidden");
  travelEl.classList.toggle("hidden", !show);
  if (show) {
    if (!hooks.isMobile()) hooks.unlock();
  } else if (!hooks.isMobile()) {
    hooks.lock();
  }
}

export function travelTo(st) {
  hooks.onTravel(st);
  toggleTravel(false);
}

export function toggleHelp(force) {
  if (!helpEl) return;
  const show = force !== undefined ? force : helpEl.classList.contains("hidden");
  helpEl.classList.toggle("hidden", !show);
}
