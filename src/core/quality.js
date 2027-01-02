// ---------------------------------------------------------------------------
// Quality tiers: what the Low / Medium / High setting in the settings panel
// actually changes, and the mobile tier a coarse pointer starts on.
//
// This module is deliberately free of three.js and of the DOM — it is a table
// of numbers and a few pure functions, so the tests can drive it with plain
// objects. The engine, the settings panel and main.js read the table from here
// so the numbers live in one place.
//
// The tier is the *base* configuration. The runtime ladder in game/loop.js
// still steps down on top of it (it only ever turns things off), so a device
// that lags in the Low tier ends up with even less, never more.
// ---------------------------------------------------------------------------

export const QUALITY_TIERS = ["low", "medium", "high"];

// The point lights a phone keeps. There are 18 point lights in the scene at
// boot and up to 3 more planted by the player; the mobile tier keeps these
// eight and drops the rest.
//
// The role names are set on each light's userData.pointLightRole where the
// light is created (see POINT_LIGHT_ROLES below for the full list).
export const MOBILE_POINT_LIGHTS = [
  "plaza-fill", //  1 — the wide fill over the plaza, the one that lights the ground
  "station", //     4 — one per station pad; the stations are the content
  "camp-fire", //   1 — the fire at the camp on the hill
  "castle-glow", // 1 — the amber eye on the castle keep, the skyline landmark
  "sentinel", //    1 — the sentinel's light, the only light the boss casts
];

// The decorative point lights the mobile tier drops, and the count of each in
// the scene (the numbers the doc and the tests both quote).
export const MOBILE_DROPPED_LIGHTS = [
  { role: "stone", count: 6, what: "the six stone lights" },
  { role: "lamp-post", count: 2, what: "the two lamp-post lights" },
  { role: "monument", count: 1, what: "the Doom monument light" },
  { role: "lightning", count: 1, what: "the lightning strike light" },
  { role: "player-lamp", count: 3, what: "up to three planted lamps" },
];

// Every role a point light in this game can carry.
export const POINT_LIGHT_ROLES = [
  "plaza-fill",
  "station",
  "camp-fire",
  "castle-glow",
  "sentinel",
  "stone",
  "lamp-post",
  "monument",
  "lightning",
  "player-lamp",
];

// How many point lights the mobile tier keeps and how many it drops at boot.
export const MOBILE_LIGHT_COUNT = 8;
export const MOBILE_DROPPED_COUNT = 10;

// The three tiers. `pointLights: "mobile"` means "only MOBILE_POINT_LIGHTS".
//
//   shadowMapSize — the moon's shadow map, square. Desktop is 1024.
//   bloomScale    — applied to the bloom buffer, which is already half the
//                   window on desktop (window/2). 0.5 means the mobile tier
//                   builds the bloom pyramid at window/4 — half the desktop
//                   resolution in each axis, a quarter of the pixels.
//   bokeh         — whether the depth-of-field pass may run at all.
export const TIERS = {
  low: { pointLights: "mobile", shadowMapSize: 512, bloomScale: 0.5, bokeh: false },
  medium: { pointLights: "all", shadowMapSize: 1024, bloomScale: 1, bokeh: false },
  high: { pointLights: "all", shadowMapSize: 1024, bloomScale: 1, bokeh: true },
};

export function isQualityTier(value) {
  return QUALITY_TIERS.includes(value);
}

export function normalizeTier(value) {
  return isQualityTier(value) ? value : "high";
}

// The tier a device starts on: the mobile tier on a coarse pointer, the full
// desktop tier everywhere else.
export function defaultTier(isCoarse) {
  return isCoarse ? "low" : "high";
}

// A stored choice wins; anything else (missing, an old save, a typo) falls back
// to the default for this pointer.
export function resolveTier(value, isCoarse) {
  return isQualityTier(value) ? value : defaultTier(isCoarse);
}

export function tierSpec(tier) {
  return TIERS[normalizeTier(tier)];
}

// The quality choice out of the settings blob, or undefined if there is none.
// Never throws: a broken blob is the same as no blob.
export function readStoredQuality(storage, key = "p3d-settings") {
  try {
    const raw = JSON.parse(storage.getItem(key) || "{}");
    return raw && isQualityTier(raw.quality) ? raw.quality : undefined;
  } catch {
    return undefined;
  }
}

/* -------------------------------------------------------------------------- */
/* The active tier                                                            */
/* -------------------------------------------------------------------------- */

// The tier the game is running at. main.js sets it at boot and whenever the
// setting changes; anything that creates a light after boot (a planted lamp)
// asks pointLightAllowed() so it obeys the tier it was born into.
let activeTier = "high";

export function setActiveTier(tier) {
  activeTier = normalizeTier(tier);
  return activeTier;
}

export function getActiveTier() {
  return activeTier;
}

// May a point light with this role exist on this tier?
export function pointLightAllowed(role, tier = activeTier) {
  const spec = TIERS[normalizeTier(tier)];
  if (spec.pointLights === "all") return true;
  return MOBILE_POINT_LIGHTS.includes(role);
}

// Walk a scene and switch the point lights on or off for a tier. Returns what
// it did, so the caller (and the tests) can read the count back.
//
// Lights are hidden with visible = false rather than removed: three.js skips
// an invisible light when it builds the shader, so the cost really does go
// away, and the toggle can be flipped back without rebuilding the world.
export function applyPointLightTier(root, tier) {
  const t = setActiveTier(tier);
  const kept = [];
  const dropped = [];
  if (root && typeof root.traverse === "function") {
    root.traverse((o) => {
      if (!o || !o.isPointLight) return;
      const role = (o.userData && o.userData.pointLightRole) || "unknown";
      const on = pointLightAllowed(role, t);
      o.visible = on;
      (on ? kept : dropped).push(role);
    });
  }
  return {
    tier: t,
    kept,
    dropped,
    keptCount: kept.length,
    droppedCount: dropped.length,
  };
}

/* -------------------------------------------------------------------------- */
/* Applying a tier to the engine pieces                                       */
/* -------------------------------------------------------------------------- */

// The moon's shadow map. Resizing it at runtime means throwing the old render
// target away — three.js allocates a new one at the new size on the next frame.
export function applyShadowTier(moon, tier) {
  const size = tierSpec(tier).shadowMapSize;
  const shadow = moon && moon.shadow;
  if (!shadow || !shadow.mapSize) return size;
  if (shadow.mapSize.x === size && shadow.mapSize.y === size) return size;
  shadow.mapSize.set(size, size);
  if (shadow.map && typeof shadow.map.dispose === "function") {
    shadow.map.dispose();
    shadow.map = null;
  }
  return size;
}

// The bloom buffer: half the window on desktop, half of that on the low tier.
export function bloomSizeFor(width, height, tier) {
  const scale = tierSpec(tier).bloomScale;
  const w = Math.max(1, Math.round((width / 2) * scale));
  const h = Math.max(1, Math.round((height / 2) * scale));
  return { width: w, height: h };
}

export function applyBloomTier(bloom, width, height, tier) {
  const { width: w, height: h } = bloomSizeFor(width, height, tier);
  if (bloom && typeof bloom.setSize === "function") bloom.setSize(w, h);
  return { width: w, height: h };
}
