import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

// ---------------------------------------------------------------------------
// The weather module paints a cloud sheet onto a 2D canvas and reads the
// #stat-weather label. Both are stubbed: nothing here touches WebGL, so the
// whole module runs headless.
// ---------------------------------------------------------------------------

const ctx = {
  fillStyle: null,
  createRadialGradient: () => ({ addColorStop: () => {} }),
  fillRect: () => {},
  beginPath: () => {},
  arc: () => {},
  fill: () => {},
};

const elements = new Map();
function element(id) {
  if (!elements.has(id)) {
    const classes = new Set();
    elements.set(id, {
      id,
      textContent: "",
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
    });
  }
  return elements.get(id);
}

const idsAsked = [];
globalThis.document = {
  getElementById: (id) => {
    idsAsked.push(id);
    return element(id);
  },
  createElement: (tag) => ({
    tag,
    width: 0,
    height: 0,
    getContext: () => ctx,
  }),
};

const { createWeather } = await import("../src/world/weather.js");
const { createState } = await import("../src/game/state.js");
const { WEATHERS } = await import("../src/config.js");

function makeWeather() {
  const scene = new THREE.Scene();
  const state = createState();
  const calls = { thunder: 0 };
  const player = { x: 4, y: 1.6, z: -3 };

  const fx = createWeather(scene, {
    getPlayer: () => ({ translation: () => player }),
    sfx: { thunder: () => void calls.thunder++ },
    state,
    skyState: { nightFactor: 0 },
  });

  // the module only hands back the rain and the snow, so find the rest by
  // their shape: the cloud sheet is the 700 × 700 plane, the bolt the line
  const clouds = scene.children.find(
    (o) => o.isMesh && o.geometry?.parameters?.width === 700
  );
  const bolt = scene.children.find((o) => o.isLine);
  const strikeLight = scene.children.find((o) => o.isPointLight);

  return { scene, state, calls, player, fx, clouds, bolt, strikeLight };
}

/* ------------------------------------------------------------------ */
/* the weather cycle                                                   */
/* ------------------------------------------------------------------ */

test("the weather starts clear", () => {
  const { fx } = makeWeather();
  assert.equal(fx.getWeather(), 0);
  assert.equal(WEATHERS[0], "Clear");
  assert.equal(fx.snow.visible, false);
  // the rain mesh is built visible; what keeps it empty before the first
  // setWeather() is the draw range the game sets from getWeather()
  fx.setWeather(0);
  assert.equal(fx.rain.visible, false);
});

test("setWeather cycles Clear → Rain → Storm → Fog → Snow → Clear", () => {
  const { fx } = makeWeather();
  assert.deepEqual(WEATHERS, ["Clear", "Rain", "Storm", "Fog", "Snow"]);

  const seen = [];
  for (let i = 0; i < WEATHERS.length; i++) {
    fx.setWeather(i);
    seen.push([fx.getWeather(), element("stat-weather").textContent]);
  }
  assert.deepEqual(seen, [
    [0, "Clear"],
    [1, "Rain"],
    [2, "Storm"],
    [3, "Fog"],
    [4, "Snow"],
  ]);

  // and one more step wraps back round to clear
  fx.setWeather(5);
  assert.equal(fx.getWeather(), 0);
  assert.equal(element("stat-weather").textContent, "Clear");
});

test("setWeather wraps past both ends instead of falling off", () => {
  const { fx } = makeWeather();

  fx.setWeather(-1);
  assert.equal(fx.getWeather(), 4, "-1 should wrap to Snow");
  assert.equal(element("stat-weather").textContent, "Snow");

  fx.setWeather(9);
  assert.equal(fx.getWeather(), 4, "9 should wrap to Snow");

  fx.setWeather(11);
  assert.equal(fx.getWeather(), 1, "11 should wrap to Rain");
  assert.equal(element("stat-weather").textContent, "Rain");
});

// regression (second refactor pass): the extracted module kept a stale copy of
// the weather and setWeather only wrote to the HUD, so getWeather() reported
// the old value back and the rain, the fog and the lightning never followed.
test("regression: setWeather changes what the module reports back", () => {
  const { fx } = makeWeather();

  for (const i of [1, 4, 0, 3, 2, 0]) {
    fx.setWeather(i);
    assert.equal(fx.getWeather(), i, `getWeather() did not report the weather set to ${i}`);
  }

  // the visibility that hangs off it follows the same value
  fx.setWeather(1);
  assert.equal(fx.rain.visible, true, "rain is invisible in rain");
  assert.equal(fx.snow.visible, false, "snow is visible in rain");
  fx.setWeather(4);
  assert.equal(fx.rain.visible, false, "rain is visible in snow");
  assert.equal(fx.snow.visible, true, "snow is invisible in snow");
  fx.setWeather(0);
  assert.equal(fx.rain.visible, false);
  assert.equal(fx.snow.visible, false);
});

test("only rain and storm show the rain, and only snow shows the snow", () => {
  const { fx } = makeWeather();
  const visible = [];
  for (let i = 0; i < WEATHERS.length; i++) {
    fx.setWeather(i);
    visible.push({ weather: WEATHERS[i], rain: fx.rain.visible, snow: fx.snow.visible });
  }
  assert.deepEqual(visible, [
    { weather: "Clear", rain: false, snow: false },
    { weather: "Rain", rain: true, snow: false },
    { weather: "Storm", rain: true, snow: false },
    { weather: "Fog", rain: false, snow: false },
    { weather: "Snow", rain: false, snow: true },
  ]);
});

/* ------------------------------------------------------------------ */
/* the per-weather settings                                            */
/* ------------------------------------------------------------------ */

test("the cloud sheet thickens with the weather and thins again in clear air", () => {
  const { fx, clouds } = makeWeather();
  assert.ok(clouds, "the cloud sheet was never added to the scene");

  // updateClouds eases the opacity towards a per-weather target; one big step
  // lands exactly on it
  const settle = (weather) => {
    fx.setWeather(weather);
    fx.updateClouds(10);
    return clouds.material.opacity;
  };

  const clear = settle(0);
  const rain = settle(1);
  const storm = settle(2);
  const fog = settle(3);
  const snow = settle(4);

  assert.ok(Math.abs(clear - 0.28) < 1e-9, `clear air opacity was ${clear}`);
  assert.ok(Math.abs(rain - 0.62) < 1e-9, `rain opacity was ${rain}`);
  assert.ok(Math.abs(storm - 0.9) < 1e-9, `storm opacity was ${storm}`);
  assert.ok(Math.abs(fog - 0.55) < 1e-9, `fog opacity was ${fog}`);
  assert.ok(Math.abs(snow - 0.6) < 1e-9, `snow opacity was ${snow}`);

  assert.ok(storm > rain && rain > clear, "the clouds should thicken from clear to storm");
  assert.ok(fog > clear && snow > clear, "fog and snow should be thicker than clear air");

  // and back down again
  assert.ok(Math.abs(settle(0) - 0.28) < 1e-9);
});

test("the cloud colour follows the night factor", () => {
  const scene = new THREE.Scene();
  const skyState = { nightFactor: 0 };
  const fx = createWeather(scene, {
    getPlayer: () => ({ translation: () => ({ x: 0, y: 0, z: 0 }) }),
    sfx: { thunder: () => {} },
    state: createState(),
    skyState,
  });
  const clouds = scene.children.find((o) => o.isMesh && o.geometry?.parameters?.width === 700);

  fx.updateClouds(0.016);
  const day = clouds.material.color.clone();
  assert.ok(day.r > 0.5 && day.b > 0.6, "the daytime clouds should be pale");

  skyState.nightFactor = 1;
  fx.updateClouds(0.016);
  const night = clouds.material.color.clone();
  assert.ok(night.r < day.r && night.g < day.g && night.b < day.b, "night clouds should be darker");
});

test("the rain falls, wraps round and is only drawn when it rains", () => {
  const { fx } = makeWeather();

  // the geometry holds two vertices per drop and the drop is 1.1 tall
  const pos = fx.rainGeo.attributes.position.array;
  assert.equal(pos.length, 900 * 6);
  for (let i = 0; i < 5; i++) {
    assert.ok(Math.abs(pos[i * 6 + 1] - pos[i * 6 + 4] - 1.1) < 1e-5, "a drop is not 1.1 tall");
  }

  // put the first drop at a known height: a drop that happens to sit at the
  // bottom of the box wraps to the top instead of falling, so the raw random
  // start made this test flaky (it failed once on CI)
  pos[1] = 20;
  pos[4] = 18.9;
  fx.driftRain(0.1);
  assert.ok(Math.abs(pos[1] - 17) < 1e-5, "the rain did not fall");
  assert.ok(Math.abs(pos[1] - pos[4] - 1.1) < 1e-5, "the drop came apart");

  // a drop at the bottom of the box wraps back to the top
  pos[1] = 1.1;
  pos[4] = 0;
  fx.driftRain(0.1);
  assert.ok(pos[1] > 30, "the drop did not wrap to the top");

  // a long enough fall wraps the drops back to the top
  fx.driftRain(100);
  for (let i = 0; i < 10; i++) {
    assert.ok(pos[i * 6 + 4] >= 0 && pos[i * 6 + 4] <= 40, `drop ${i} fell out of the box`);
  }
  // the buffer was flagged for re-upload (three's needsUpdate setter bumps the
  // version and stores nothing, so check the version)
  const version = fx.rainGeo.attributes.position.version;
  fx.driftRain(0.016);
  assert.ok(fx.rainGeo.attributes.position.version > version, "the rain buffer was never flagged dirty");
});

test("the snow drifts only while it is snowing", () => {
  const { fx } = makeWeather();
  const pos = fx.snow.geometry.attributes.position.array;

  fx.setWeather(0);
  const still = Array.from(pos.slice(0, 9));
  fx.driftSnow(0.5, 1);
  assert.deepEqual(Array.from(pos.slice(0, 9)), still, "snow drifted in clear air");

  fx.setWeather(4);
  // same guard as the rain: start the first flake at a known height so it
  // cannot wrap to the top and look like it never fell
  pos[1] = 10;
  fx.driftSnow(0.5, 1);
  assert.ok(Math.abs(pos[1] - 9.2) < 1e-5, "the snow did not fall once it was snowing");

  // a long fall wraps the flakes back to the top
  fx.driftSnow(100, 1);
  for (let i = 0; i < 10; i++) {
    assert.ok(pos[i * 3 + 1] >= 0 && pos[i * 3 + 1] <= 30, `flake ${i} fell out of the box`);
  }
});

/* ------------------------------------------------------------------ */
/* lightning                                                           */
/* ------------------------------------------------------------------ */

test("lightning only strikes in a storm", () => {
  const { fx, bolt, strikeLight, calls, state } = makeWeather();

  for (const weather of [0, 1, 3, 4]) {
    fx.setWeather(weather);
    for (let i = 0; i < 50; i++) fx.updateLightning(0.5);
    assert.equal(bolt.visible, false, `it thundered in ${WEATHERS[weather]}`);
    assert.equal(strikeLight.intensity, 0);
    assert.equal(calls.thunder, 0);
    assert.equal(state.flashLevel, 0);
  }

  fx.setWeather(2);
  for (let i = 0; i < 50 && calls.thunder === 0; i++) fx.updateLightning(0.5);
  assert.ok(calls.thunder >= 1, "no lightning struck in a storm");
  assert.equal(bolt.visible, true, "the bolt never showed");
  assert.ok(strikeLight.intensity > 0, "the flash light never came on");
  assert.equal(state.flashLevel, 1, "the screen flash was never set");
});

test("a bolt fades out and the light goes back to nothing", () => {
  const { fx, bolt, strikeLight, calls } = makeWeather();
  fx.setWeather(2);
  for (let i = 0; i < 50 && calls.thunder === 0; i++) fx.updateLightning(0.5);
  assert.equal(bolt.visible, true);

  // the bolt lasts 0.3 s, then the storm timer is far enough away that no new
  // strike lands inside this step
  fx.updateLightning(0.31);
  assert.equal(bolt.visible, false, "the bolt stayed on screen");
  assert.equal(strikeLight.intensity, 0, "the flash light never went out");
});

test("the bolt lands near the player, not on the far side of the map", () => {
  const { fx, strikeLight, player, calls } = makeWeather();
  fx.setWeather(2);
  for (let i = 0; i < 50 && calls.thunder === 0; i++) fx.updateLightning(0.5);

  const d = Math.hypot(strikeLight.position.x - player.x, strikeLight.position.z - player.z);
  assert.ok(d >= 8 && d <= 26, `the strike landed ${d} m from the player`);
  assert.equal(strikeLight.position.y, 5);
});

test("the module asks for the weather label it writes to", () => {
  makeWeather();
  assert.ok(idsAsked.includes("stat-weather"));
});
