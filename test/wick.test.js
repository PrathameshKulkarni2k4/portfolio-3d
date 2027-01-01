import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

// ---------------------------------------------------------------------------
// The Wick Rule. Oil is the only currency: 10 to plant a lamp after a 0.35 s
// hold, 45 s of burn at a 7.0-unit radius, shadow fronts that advance at
// 1.2 u/s and recede at 2.0 u/s, a touch that costs 5 oil and pushes 3 units,
// and a snuff at 0 oil that respawns you at the Wicket Gate with 20.
//
// The DOM is stubbed before the import (rule 5): the module looks up the oil
// counter and the note panel, and both have to exist.
// ---------------------------------------------------------------------------

const elements = new Map();
function element(id) {
  if (!elements.has(id)) {
    const classes = new Set();
    elements.set(id, {
      id,
      textContent: "",
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        contains: (c) => classes.has(c),
      },
    });
  }
  return elements.get(id);
}

globalThis.document = { getElementById: (id) => element(id) };

const { createWick, volumeLit, stepFront } = await import("../src/game/wick.js");
const { WICK, LANE, FIRST_STEPS } = await import("../src/config.js");

const GATE = { x: 0, z: 10 };

function makeWick(over = {}) {
  const scene = new THREE.Scene();
  const player = {
    x: 0,
    y: 3.1,
    z: 20,
    setTranslation(t) {
      this.x = t.x;
      this.y = t.y;
      this.z = t.z;
    },
  };
  const calls = { built: [], extinguished: 0, ignite: 0 };

  const lane = {
    padY: 2,
    gate: GATE,
    landmark: { x: 50, z: 50 },
    posts: [
      { x: 0, z: 0, notch: 1 },
      { x: 0, z: 3, notch: 2 },
      { x: 0, z: 6, notch: 3 },
    ],
    // one volume at (0, 6) whose front advances toward +z
    volumes: [{ x: 0, z: 6, dx: 0, dz: 1 }],
    ...over.lane,
  };

  const wick = createWick(scene, {
    state: over.state ?? { driving: false },
    getPlayer: () => ({
      translation: () => ({ x: player.x, y: player.y, z: player.z }),
      setTranslation: (t) => player.setTranslation(t),
    }),
    lane,
    buildLamp: (x, z, opts) => {
      const rec = { x, z, lit: true, opts, light: { intensity: 6 } };
      calls.built.push(rec);
      return rec;
    },
    updateLamps: () => {},
    extinguishAll: () => void calls.extinguished++,
    sfx: { ignite: () => void calls.ignite++ },
  });

  return { wick, player, calls, lane, scene };
}

const tick = (wick, seconds, step = 0.05) => {
  for (let t = 0; t < seconds - 1e-9; t += step) wick.update(Math.min(step, seconds - t));
};

test.beforeEach(() => {
  elements.clear();
});

/* ------------------------------------------------------------------ */
/* oil                                                                 */
/* ------------------------------------------------------------------ */

test("oil starts at 60 and the HUD counter says so", () => {
  const { wick } = makeWick();
  assert.equal(WICK.startOil, 60);
  assert.equal(WICK.oilCap, 100);
  assert.equal(wick.getOil(), 60);
  assert.equal(element("stat-oil").textContent, "60");
});

test("oil never goes below 0 or above 100", () => {
  const { wick } = makeWick();
  assert.equal(wick.addOil(1000), 100, "oil went over the cap");
  assert.equal(element("stat-oil").textContent, "100");
  assert.equal(wick.addOil(-1000), 0, "oil went negative");
  assert.equal(element("stat-oil").textContent, "0");
  assert.equal(wick.addOil(7), 7);
  assert.equal(wick.addOil(500), 100);
  // and the counter is a whole number at every step
  for (const delta of [-3, -9, 11, -40, 200]) {
    const v = wick.addOil(delta);
    assert.ok(v >= 0 && v <= 100, `oil = ${v}`);
  }
});

/* ------------------------------------------------------------------ */
/* planting                                                            */
/* ------------------------------------------------------------------ */

test("planting a lamp takes a 0.35 s hold and costs 10 oil", () => {
  const { wick, player, calls } = makeWick();
  player.x = 0;
  player.z = 0; // standing at the first dead post
  wick.beginPlant();

  tick(wick, 0.3);
  assert.equal(calls.built.length, 0, "a lamp was planted before the hold finished");
  assert.equal(wick.getOil(), 60);

  tick(wick, 0.1);
  assert.equal(calls.built.length, 1, "the hold finished and no lamp was planted");
  assert.equal(wick.getOil(), 50, "the plant did not cost 10 oil");
  assert.equal(element("stat-oil").textContent, "50");
  assert.equal(calls.ignite, 1);
});

test("the planted lamp is asked for the Wick Rule's burn, radius and pad height", () => {
  const { wick, player, calls } = makeWick();
  player.x = 0;
  player.z = 0;
  wick.beginPlant();
  tick(wick, 0.4);

  const lamp = calls.built[0];
  assert.equal(lamp.opts.burn, 45, "the lamp is not given a 45 s burn");
  assert.equal(lamp.opts.y, 2, "the lamp was not stood on the pad");
  assert.equal(lamp.opts.track, false, "a lane lamp must not spend one of the three you carry");
  assert.equal(WICK.lampRadius, 7.0);
  assert.equal(lamp.x, 0);
  assert.equal(lamp.z, 0);
});

test("nothing is planted with under 10 oil", () => {
  const { wick, player, calls } = makeWick();
  player.x = 0;
  player.z = 0;
  wick.addOil(-55); // 5 oil left
  wick.beginPlant();
  tick(wick, 0.5);
  assert.equal(calls.built.length, 0, "a lamp was planted with 5 oil");
  assert.equal(wick.getOil(), 5);
});

test("the plant key does nothing away from a dead post", () => {
  const { wick, player, calls } = makeWick();
  player.x = 30;
  player.z = 30;
  wick.beginPlant();
  tick(wick, 0.5);
  assert.equal(calls.built.length, 0);
  assert.equal(wick.getOil(), 60);
});

test("a lit post is not planted twice", () => {
  const { wick, player, calls } = makeWick();
  player.x = 0;
  player.z = 0;
  wick.beginPlant();
  tick(wick, 0.4);
  assert.equal(calls.built.length, 1);

  wick.beginPlant();
  tick(wick, 0.4);
  assert.equal(calls.built.length, 1, "the same post took a second lamp");
  assert.equal(wick.getOil(), 50);
});

/* ------------------------------------------------------------------ */
/* the shadow volumes                                                  */
/* ------------------------------------------------------------------ */

test("a shadow front advances at 1.2 u/s when no lamp is in range", () => {
  const { wick } = makeWick();
  assert.equal(wick.volumes[0].front, 0);
  tick(wick, 1);
  assert.ok(Math.abs(wick.volumes[0].front - 1.2) < 1e-6, `front = ${wick.volumes[0].front}`);
  tick(wick, 1);
  assert.ok(Math.abs(wick.volumes[0].front - 2.4) < 1e-6, `front = ${wick.volumes[0].front}`);
});

test("a shadow front recedes at 2.0 u/s when a lit lamp is inside its radius", () => {
  const { wick, player } = makeWick();
  tick(wick, 1); // no lamp: the front is at 1.2
  assert.ok(Math.abs(wick.volumes[0].front - 1.2) < 1e-6);

  // plant a lamp at the post 6 units from the volume's origin — inside the 7.0 radius
  player.x = 0;
  player.z = 0;
  wick.beginPlant();
  tick(wick, 0.4);
  assert.equal(wick.planted.length, 1);

  player.x = 0;
  player.z = 20; // out of the way of the front
  const before = wick.volumes[0].front;
  tick(wick, 0.5);
  const after = wick.volumes[0].front;
  assert.ok(Math.abs(before - after - 1.0) < 1e-6, `the front moved ${before - after} in 0.5 s`);
  // and it stops at the volume's origin rather than going negative
  tick(wick, 2);
  assert.equal(wick.volumes[0].front, 0);
});

test("a lamp that goes dark lets the front advance again", () => {
  const { wick, player, calls } = makeWick();
  player.x = 0;
  player.z = 0;
  wick.beginPlant();
  tick(wick, 0.4);
  const lamp = calls.built[0];

  player.z = 20;
  tick(wick, 0.5);
  assert.equal(wick.volumes[0].front, 0, "the front advanced under a lit lamp");

  lamp.lit = false; // the 45 s burn ran out
  tick(wick, 1);
  assert.ok(Math.abs(wick.volumes[0].front - 1.2) < 1e-6, `front = ${wick.volumes[0].front}`);
});

/* ------------------------------------------------------------------ */
/* being hit, being snuffed                                            */
/* ------------------------------------------------------------------ */

test("a shadow front that touches the player costs 5 oil and pushes them 3 units", () => {
  const { wick, player } = makeWick();
  player.x = 0;
  player.z = 6.5; // 0.5 from the front's origin, inside the 1.2 hit radius
  const startOil = wick.getOil();

  wick.update(0.05);
  assert.equal(wick.getOil(), startOil - 5, "the hit did not cost 5 oil");
  assert.equal(element("stat-oil").textContent, "55");

  // the push is 3 units away from the front over 0.25 s
  const startZ = player.z;
  tick(wick, 0.25, 0.05);
  assert.ok(Math.abs(player.z - startZ - 3) < 0.1, `pushed ${player.z - startZ} units, not 3`);
});

test("a hit never takes oil below 0", () => {
  const { wick, player } = makeWick();
  wick.addOil(-58); // 2 oil
  player.x = 0;
  player.z = 6.5;
  wick.update(0.05);
  assert.equal(wick.getOil(), 0);
});

test("at 0 oil the player is snuffed and respawns at the Wicket Gate with 20 oil", () => {
  const { wick, player, calls } = makeWick();
  player.x = 0;
  player.z = 0;
  wick.beginPlant();
  tick(wick, 0.4); // one lamp burning
  assert.equal(wick.planted.length, 1);

  player.x = 40;
  player.z = 40;
  wick.addOil(-50); // 50 → 0
  assert.equal(wick.getOil(), 0);

  wick.update(0.1);
  assert.equal(wick.snuffed, true, "the snuff fade did not start");

  tick(wick, 0.5, 0.1);
  assert.equal(wick.snuffed, true, "the fade ended early");

  tick(wick, 0.6, 0.1);
  assert.equal(wick.snuffed, false, "still snuffed after 1.2 s");
  assert.equal(wick.getOil(), 20, "the respawn oil is not 20");
  assert.equal(player.x, GATE.x, "the hero did not respawn at the gate");
  assert.equal(player.z, GATE.z);
  assert.equal(calls.extinguished, 1, "the planted lamps were not put out");
  assert.equal(wick.planted.length, 0);
  assert.equal(wick.posts.every((p) => !p.lit), true, "a post is still lit after the snuff");
  // the volumes are reset by the respawn; the one tick after it is the front
  // starting to advance again, so it is a fraction of a unit at most
  assert.ok(wick.volumes[0].front < 0.3, `the shadow did not recede on the snuff: ${wick.volumes[0].front}`);
});

/* ------------------------------------------------------------------ */
/* the lore card at the landmark                                       */
/* ------------------------------------------------------------------ */

test("the lore card appears at the landmark and names the project", () => {
  const { wick, player } = makeWick();
  player.x = 50;
  player.z = 50;
  wick.update(0.05);
  assert.equal(element("note-title").textContent, "LAMPLIGHTER");
  const text = element("note-text").textContent;
  assert.match(text, /the only money is oil/);
  assert.match(text, /Ten oil plants a lamp/);
  assert.equal(element("note-panel").classList.contains("hidden"), false);
});

/* ------------------------------------------------------------------ */
/* the tuning table                                                    */
/* ------------------------------------------------------------------ */

test("the Wick Rule's constants are the chapter's numbers", () => {
  assert.deepEqual(
    {
      oilCap: WICK.oilCap,
      startOil: WICK.startOil,
      plantCost: WICK.plantCost,
      holdTime: WICK.holdTime,
      burnTime: WICK.burnTime,
      lampRadius: WICK.lampRadius,
      shadowAdvance: WICK.shadowAdvance,
      shadowRecede: WICK.shadowRecede,
      hitCost: WICK.hitCost,
      hitPush: WICK.hitPush,
      pushTime: WICK.pushTime,
      respawnOil: WICK.respawnOil,
      snuffTime: WICK.snuffTime,
    },
    {
      oilCap: 100,
      startOil: 60,
      plantCost: 10,
      holdTime: 0.35,
      burnTime: 45,
      lampRadius: 7.0,
      shadowAdvance: 1.2,
      shadowRecede: 2.0,
      hitCost: 5,
      hitPush: 3.0,
      pushTime: 0.25,
      respawnOil: 20,
      snuffTime: 1.0,
    }
  );
  assert.equal(LANE.plantRange, 2.2, "the plant reach is 2.2 units");
  assert.ok(LANE.volumeStations.length >= 3 && LANE.volumeStations.length <= 5);
});

/* ------------------------------------------------------------------ */
/* the wick fonts: the only place oil comes from                       */
/* ------------------------------------------------------------------ */

function withFonts() {
  return makeWick({ lane: { fonts: [{ x: 4, z: 4, notch: 1 }] } });
}

test("oil is drawn at a wick font: 20 a press, then a 3 s lockout", () => {
  const { wick, player } = withFonts();
  wick.addOil(-50); // 10 oil left
  player.x = 4;
  player.z = 4; // standing at the font

  assert.equal(wick.drawOil(), true, "the draw did nothing at the font");
  assert.equal(wick.getOil(), 30);
  assert.equal(element("stat-oil").textContent, "30");

  // a second press inside the lockout gives nothing
  assert.equal(wick.drawOil(), false);
  assert.equal(wick.getOil(), 30);

  // step off the font so the drip does not muddy the count, then wait out the 3 s
  player.x = 40;
  player.z = 40;
  tick(wick, 3.1, 0.1);
  player.x = 4;
  player.z = 4;
  assert.equal(wick.drawOil(), true, "the draw is still locked out after 3 s");
  assert.equal(wick.getOil(), 50);
});

test("drawing oil away from a font, or with the reserve full, does nothing", () => {
  const { wick, player } = withFonts();
  player.x = 40;
  player.z = 40;
  assert.equal(wick.drawOil(), false, "oil was drawn from nowhere");
  assert.equal(wick.getOil(), 60);

  wick.addOil(100); // at the 100 cap
  assert.equal(wick.getOil(), WICK.oilCap);
  player.x = 4;
  player.z = 4;
  assert.equal(wick.drawOil(), false, "a full reserve took more oil");
  assert.equal(wick.getOil(), WICK.oilCap);
});

test("standing at a wick font drips 0.5 oil a second, up to the cap", () => {
  const { wick, player } = withFonts();
  player.x = 4;
  player.z = 4;
  tick(wick, 4, 0.1);
  assert.ok(Math.abs(wick.getOil() - 62) < 0.05, `oil = ${wick.getOil()}`);

  // and it stops at the cap rather than running over it
  wick.addOil(100);
  tick(wick, 2, 0.1);
  assert.equal(wick.getOil(), WICK.oilCap);
  // the HUD counter stays a whole number
  assert.equal(element("stat-oil").textContent, "100");
});

test("the drip only runs while you are at the font", () => {
  const { wick, player } = withFonts();
  player.x = 40;
  player.z = 40;
  tick(wick, 4, 0.1);
  assert.equal(wick.getOil(), 60, "oil dripped with nobody at the font");
});

/* ------------------------------------------------------------------ */
/* the two pure rules                                                  */
/* ------------------------------------------------------------------ */

test("a shadow volume is lit by a lamp inside 7.0 units and dark outside it", () => {
  const lamp = { x: 0, z: 0, lit: true };
  assert.equal(volumeLit([lamp], 6.9, 0), true, "a volume 6.9 units away is in the light");
  assert.equal(volumeLit([lamp], 7.1, 0), false, "a volume 7.1 units away is in the dark");
  assert.equal(volumeLit([], 0, 0), false, "no lamps, no light");
  assert.equal(volumeLit([{ x: 0, z: 0, lit: false }], 1, 0), false, "a dead lamp still lights the lane");
  // one lamp is enough: the list is a set of lights, not a sum
  assert.equal(
    volumeLit([{ x: 100, z: 100, lit: true }, { x: 3, z: 0, lit: true }], 0, 0),
    true
  );
});

test("a shadow front advances at 1.2 u/s in the dark and recedes at 2.0 u/s lit", () => {
  assert.ok(Math.abs(stepFront(0, 1, false) - 1.2) < 1e-9);
  assert.ok(Math.abs(stepFront(10, 0.5, false) - 10.6) < 1e-9);
  assert.ok(Math.abs(stepFront(10, 1, true) - 8) < 1e-9);
  // it never goes below the volume's own origin, and never past the cap
  assert.equal(stepFront(0.5, 1, true), 0);
  assert.equal(stepFront(0, 1, true), 0);
  assert.equal(stepFront(WICK.volumeMaxFront, 10, false), WICK.volumeMaxFront);
  // a planted lamp's radius is the 7.0 the lit rule uses
  assert.equal(WICK.lampRadius, 7.0);
});

/* ------------------------------------------------------------------ */
/* the prompt                                                          */
/* ------------------------------------------------------------------ */

test("the prompt says what E does at a font and at a dead post", () => {
  const { wick, player } = withFonts();
  player.x = 4;
  player.z = 4;
  wick.update(0.05);
  assert.match(element("prompt").textContent, /draw oil at the wick font/);
  assert.equal(element("prompt").classList.contains("hidden"), false);

  player.x = 0;
  player.z = 0; // at the first dead post
  wick.update(0.05);
  assert.match(element("prompt").textContent, /light this post \(10 oil\)/);

  // with too little oil the prompt says so instead of offering a plant
  wick.addOil(-55);
  wick.update(0.05);
  assert.match(element("prompt").textContent, /No oil/);
});

test("walking into wedge 4 shows the lane's first-step hint until a lamp is lit", () => {
  const { wick, player } = makeWick();
  player.x = -50; // r 55.9, θ 206.6° — inside ring 3, wedge 4
  player.z = -25;
  wick.update(0.05);
  assert.equal(element("prompt").textContent, FIRST_STEPS.lane);

  // plant one lamp at the post at the origin, then the hint is done
  player.x = 0;
  player.z = 0;
  wick.beginPlant();
  tick(wick, 0.4);
  assert.equal(wick.planted.length, 1);

  element("prompt").textContent = "";
  player.x = -50;
  player.z = -25;
  wick.update(0.05);
  assert.equal(element("prompt").textContent, "", "the first-step hint came back after a lamp was lit");
});

test("the prompt is left alone while a station or the car has it", () => {
  // loop.js writes the prompt for a station or the car before the lane runs;
  // when the player is at one of those the lane does not overwrite the text
  const { wick, player } = makeWick({ state: { driving: false, nearStation: { label: "About" } } });
  element("prompt").textContent = "Press E — About";
  player.x = -50;
  player.z = -25;
  wick.update(0.05);
  assert.equal(element("prompt").textContent, "Press E — About");

  // and out of the lane, with nothing in reach, it writes nothing at all
  const quiet = makeWick();
  element("prompt").textContent = "";
  quiet.player.x = 0;
  quiet.player.z = 20;
  quiet.wick.update(0.05);
  assert.equal(element("prompt").textContent, "", "the lane wrote a prompt out in the plaza");
});

test("an empty reserve is snuffed even while standing at a wick font", () => {
  const { wick, player } = withFonts();
  player.x = 4;
  player.z = 4;
  wick.addOil(-60); // the reserve is empty
  assert.equal(wick.getOil(), 0);
  wick.update(0.05);
  assert.equal(wick.snuffed, true, "the drip rescued an empty reserve from the snuff");
});
