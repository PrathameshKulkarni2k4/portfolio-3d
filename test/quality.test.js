import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// ---------------------------------------------------------------------------
// The mobile quality tier (M4). src/core/quality.js is a pure table plus a few
// functions, so everything here is plain objects — no three.js, no browser.
//
// The scene is faked with the same list of point lights the game builds at
// boot: 4 station lights, 6 stone lights, 2 lamp-post lights, the castle glow,
// the Doom monument, the camp fire, the sentinel, the plaza fill and the
// lightning strike light. 18 of them, plus up to 3 planted lamps later.
// ---------------------------------------------------------------------------

import {
  MOBILE_POINT_LIGHTS,
  MOBILE_LIGHT_COUNT,
  MOBILE_DROPPED_COUNT,
  POINT_LIGHT_ROLES,
  TIERS,
  applyBloomTier,
  applyPointLightTier,
  applyShadowTier,
  bloomSizeFor,
  defaultTier,
  getActiveTier,
  isQualityTier,
  pointLightAllowed,
  readStoredQuality,
  resolveTier,
  setActiveTier,
  tierSpec,
} from "../src/core/quality.js";

/* ---- the fake scene ---------------------------------------------------- */

function fakeLight(role) {
  return { isPointLight: true, visible: true, userData: { pointLightRole: role } };
}

function bootLights() {
  return [
    ...Array.from({ length: 4 }, () => fakeLight("station")),
    ...Array.from({ length: 6 }, () => fakeLight("stone")),
    ...Array.from({ length: 2 }, () => fakeLight("lamp-post")),
    fakeLight("castle-glow"),
    fakeLight("monument"),
    fakeLight("camp-fire"),
    fakeLight("sentinel"),
    fakeLight("plaza-fill"),
    fakeLight("lightning"),
  ];
}

function fakeScene(lights) {
  return {
    traverse(fn) {
      for (const l of lights) fn(l);
    },
  };
}

function fakeMoon() {
  return {
    shadow: {
      mapSize: {
        x: 1024,
        y: 1024,
        set(x, y) {
          this.x = x;
          this.y = y;
        },
      },
      map: { disposed: 0, dispose() { this.disposed += 1; } },
    },
  };
}

function fakeBloom() {
  return {
    size: null,
    setSize(w, h) {
      this.size = { width: w, height: h };
    },
  };
}

/* ---- the table --------------------------------------------------------- */

test("the three tiers are low, medium and high", () => {
  assert.deepEqual(Object.keys(TIERS), ["low", "medium", "high"]);
  assert.equal(isQualityTier("low"), true);
  assert.equal(isQualityTier("ultra"), false);
  assert.equal(isQualityTier(undefined), false);
});

test("the mobile tier is 8 point lights, a 512 shadow map, half-resolution bloom and no bokeh", () => {
  const low = tierSpec("low");
  assert.equal(low.pointLights, "mobile");
  assert.equal(low.shadowMapSize, 512);
  assert.equal(low.bloomScale, 0.5);
  assert.equal(low.bokeh, false);

  assert.equal(MOBILE_LIGHT_COUNT, 8);
  assert.equal(MOBILE_DROPPED_COUNT, 10);
  assert.equal(MOBILE_POINT_LIGHTS.length, 5, "five roles, eight lights");
});

test("the desktop tier is what the game did before M4: every light, 1024, full bloom, bokeh on", () => {
  const high = tierSpec("high");
  assert.equal(high.pointLights, "all");
  assert.equal(high.shadowMapSize, 1024);
  assert.equal(high.bloomScale, 1);
  assert.equal(high.bokeh, true);
});

test("a coarse pointer defaults to the mobile tier and a desktop pointer to the full one", () => {
  assert.equal(defaultTier(true), "low");
  assert.equal(defaultTier(false), "high");
  assert.equal(resolveTier(undefined, true), "low");
  assert.equal(resolveTier(undefined, false), "high");
});

test("a stored choice wins over the pointer default, a junk value falls back to it", () => {
  assert.equal(resolveTier("medium", true), "medium");
  assert.equal(resolveTier("high", true), "high");
  assert.equal(resolveTier("potato", true), "low");
  assert.equal(resolveTier("potato", false), "high");
  assert.equal(resolveTier(null, false), "high");
});

test("every point light role in the game is named in the table", () => {
  // the roles the lights actually carry in src/ — a typo here would mean a
  // light that silently never gets hidden on the mobile tier
  const roles = bootLights().map((l) => l.userData.pointLightRole);
  for (const role of new Set(roles)) {
    assert.ok(POINT_LIGHT_ROLES.includes(role), `${role} is not in POINT_LIGHT_ROLES`);
  }
  for (const role of POINT_LIGHT_ROLES) {
    const kept = MOBILE_POINT_LIGHTS.includes(role);
    assert.equal(pointLightAllowed(role, "low"), kept, `${role} on low`);
    assert.equal(pointLightAllowed(role, "high"), true, `${role} on high`);
  }
});

/* ---- applying a tier to the scene ------------------------------------- */

test("the mobile tier keeps 8 point lights and hides the other 10", () => {
  const lights = bootLights();
  assert.equal(lights.length, 18);

  const report = applyPointLightTier(fakeScene(lights), "low");
  assert.equal(report.keptCount, 8);
  assert.equal(report.droppedCount, 10);
  assert.deepEqual([...new Set(report.kept)].sort(), [...MOBILE_POINT_LIGHTS].sort());

  const on = lights.filter((l) => l.visible);
  assert.equal(on.length, 8);
  assert.equal(on.filter((l) => l.userData.pointLightRole === "station").length, 4);
  assert.equal(lights.filter((l) => l.userData.pointLightRole === "stone" && l.visible).length, 0);
});

test("the desktop tier leaves every point light alone", () => {
  const lights = bootLights();
  const report = applyPointLightTier(fakeScene(lights), "high");
  assert.equal(report.keptCount, 18);
  assert.equal(report.droppedCount, 0);
  assert.equal(lights.every((l) => l.visible), true);
});

test("flipping the tier back turns the lights back on — nothing is thrown away", () => {
  const lights = bootLights();
  applyPointLightTier(fakeScene(lights), "low");
  assert.equal(lights.filter((l) => l.visible).length, 8);
  applyPointLightTier(fakeScene(lights), "high");
  assert.equal(lights.filter((l) => l.visible).length, 18);
  applyPointLightTier(fakeScene(lights), "medium");
  assert.equal(lights.filter((l) => l.visible).length, 18);
});

test("a planted lamp asks the tier it is born into", () => {
  // lamps.js calls pointLightAllowed() when it builds a lamp, so a lamp planted
  // on the mobile tier never adds a nineteenth point light
  setActiveTier("low");
  assert.equal(getActiveTier(), "low");
  assert.equal(pointLightAllowed("player-lamp"), false);
  setActiveTier("high");
  assert.equal(pointLightAllowed("player-lamp"), true);
});

test("a scene with no traverse does not throw", () => {
  const report = applyPointLightTier(null, "low");
  assert.equal(report.keptCount, 0);
  assert.equal(report.droppedCount, 0);
});

/* ---- the shadow map ---------------------------------------------------- */

test("the mobile tier sets the moon's shadow map to 512 and the desktop tier to 1024", () => {
  const moon = fakeMoon();
  const oldMap = moon.shadow.map;
  assert.equal(applyShadowTier(moon, "low"), 512);
  assert.equal(moon.shadow.mapSize.x, 512);
  assert.equal(moon.shadow.mapSize.y, 512);
  assert.equal(oldMap.disposed, 1, "the old 1024 render target is released");
  assert.equal(moon.shadow.map, null, "three.js allocates a new one at 512 on the next frame");

  assert.equal(applyShadowTier(moon, "high"), 1024);
  assert.equal(moon.shadow.mapSize.x, 1024);
});

test("applyShadowTier is a no-op when the map is already the right size", () => {
  const moon = fakeMoon();
  applyShadowTier(moon, "high"); // already 1024
  assert.equal(moon.shadow.map.disposed, 0);
});

/* ---- bloom ------------------------------------------------------------- */

test("the mobile tier builds the bloom buffer at half the desktop resolution", () => {
  assert.deepEqual(bloomSizeFor(1200, 800, "high"), { width: 600, height: 400 });
  assert.deepEqual(bloomSizeFor(1200, 800, "low"), { width: 300, height: 200 });
  assert.deepEqual(bloomSizeFor(1200, 800, "medium"), { width: 600, height: 400 });
});

test("applyBloomTier resizes the pass and reports the size", () => {
  const bloom = fakeBloom();
  const size = applyBloomTier(bloom, 800, 600, "low");
  assert.deepEqual(size, { width: 200, height: 150 });
  assert.deepEqual(bloom.size, { width: 200, height: 150 });
});

/* ---- the stored choice ------------------------------------------------- */

function fakeStorage(blob) {
  return {
    getItem: (k) => (k === "p3d-settings" && blob !== undefined ? JSON.stringify(blob) : null),
  };
}

test("readStoredQuality reads the tier out of the settings blob", () => {
  assert.equal(readStoredQuality(fakeStorage({ quality: "medium" })), "medium");
  assert.equal(readStoredQuality(fakeStorage({ quality: "low" })), "low");
  assert.equal(readStoredQuality(fakeStorage({ sens: 1.2 })), undefined);
  assert.equal(readStoredQuality(fakeStorage({ quality: "nope" })), undefined);
  assert.equal(readStoredQuality(fakeStorage(undefined)), undefined);
  assert.equal(
    readStoredQuality({ getItem: () => "{not json" }),
    undefined,
    "a broken blob is the same as no blob"
  );
});

/* ---- docs/perf.md states the same numbers ------------------------------ */

test("docs/perf.md states the mobile tier numbers the code uses", () => {
  const doc = readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "docs", "perf.md"),
    "utf8"
  );
  assert.match(doc, /512 × 512/, "the 512 shadow map");
  assert.match(doc, /\*\*8\*\* of 18/, "the 8 kept point lights");
  assert.match(doc, /Low \/ Medium \/ High/, "the setting");
  for (const role of MOBILE_POINT_LIGHTS) {
    assert.ok(doc.includes(`\`${role}\``), `docs/perf.md does not name the kept light ${role}`);
  }
});
