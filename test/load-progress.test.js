// ---------------------------------------------------------------------------
// M8 — loading on phone networks: the loader text counts bytes, and the car
// and the guardians wait for the first frame.
//
// No browser, no three.js: the two helpers in src/core/loadProgress.js are
// pure, so the tests drive them with a fake GLTFLoader (the pattern
// test/hero.test.js uses) and a DOM stub for the loader text. The last two
// cases read src/main.js as text to check the wiring has not drifted.
// ---------------------------------------------------------------------------

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  createLoadProgress,
  createDeferredLoader,
  formatLoaderText,
} from "../src/core/loadProgress.js";

const ROOT = join(import.meta.dirname, "..");
const mainSrc = readFileSync(join(ROOT, "src", "main.js"), "utf8");

/* ------------------------------------------------------------------ */
/* Fakes                                                               */
/* ------------------------------------------------------------------ */

// the two elements main.js writes to: #loader-text and #loader-bar
function loaderDom() {
  return {
    text: { textContent: "Waking the ruins…" },
    bar: { style: {} },
  };
}

// a stand-in for GLTFLoader: records every load(), and lets a test fire the
// progress and load callbacks the real one would
function fakeLoader() {
  const calls = [];
  return {
    calls,
    load(url, onLoad, onProgress, onError) {
      calls.push({ url, onLoad, onProgress, onError });
    },
    // a progress event, as the browser reports one
    progress(i, loaded, total) {
      calls[i].onProgress({ loaded, total, lengthComputable: total > 0 });
    },
    finish(i, result = { scene: null }) {
      calls[i].onLoad(result);
    },
    fail(i, err = new Error("404")) {
      calls[i].onError(err);
    },
  };
}

// the same two functions main.js wires the meter to, against the DOM stub
function loaderUi(dom) {
  let beat = "Waking the ruins…";
  return {
    setLoading(pct, text) {
      dom.bar.style.width = pct + "%";
      if (text) {
        beat = text;
        dom.text.textContent = text;
      }
    },
    setModelPercent(pct) {
      dom.text.textContent = formatLoaderText(beat, pct);
    },
  };
}

/* ------------------------------------------------------------------ */
/* formatLoaderText — the string on the end of the beat                */
/* ------------------------------------------------------------------ */

test("formatLoaderText puts the percentage after the beat", () => {
  assert.equal(formatLoaderText("Waking the ruins…", 42), "Waking the ruins… 42%");
  assert.equal(formatLoaderText("Lighting the fog…", 0), "Lighting the fog… 0%");
  assert.equal(formatLoaderText("Enter the ruins", 100), "Enter the ruins 100%");
});

test("formatLoaderText rounds, clamps and copes with no beat", () => {
  assert.equal(formatLoaderText("Loading", 41.6), "Loading 42%");
  assert.equal(formatLoaderText("Loading", -5), "Loading 0%");
  assert.equal(formatLoaderText("Loading", 250), "Loading 100%");
  assert.equal(formatLoaderText("", 42), "42%");
  assert.equal(formatLoaderText(null, 7), "7%");
});

/* ------------------------------------------------------------------ */
/* The meter — bytes in, one percentage out                            */
/* ------------------------------------------------------------------ */

test("the loader text shows a percentage from a fake progress event", () => {
  const dom = loaderDom();
  const ui = loaderUi(dom);
  const inner = fakeLoader();
  const meter = createLoadProgress({
    names: ["hero.glb", "car.glb", "guardian.glb"],
    onUpdate: ui.setModelPercent,
  });
  const loader = meter.wrapLoader(inner);

  loader.load("./models/hero.glb", () => {}, undefined, undefined);
  assert.equal(dom.text.textContent, "Waking the ruins…", "no percentage before bytes arrive");

  // the server sent a Content-Length of 10 000 and 4 200 bytes have arrived
  inner.progress(0, 4200, 10000);
  assert.equal(dom.text.textContent, "Waking the ruins… 42%");
  assert.equal(meter.percent(), 42);

  // and the beat that is showing keeps its own words
  ui.setLoading(25, "Lighting the fog…");
  inner.progress(0, 7000, 10000);
  assert.equal(dom.text.textContent, "Lighting the fog… 70%");
});

test("the percentage is the sum of every file's bytes", () => {
  const dom = loaderDom();
  const ui = loaderUi(dom);
  const inner = fakeLoader();
  const meter = createLoadProgress({
    names: ["hero.glb", "guardian.glb"],
    onUpdate: ui.setModelPercent,
  });
  const loader = meter.wrapLoader(inner);

  loader.load("./models/hero.glb", () => {});
  loader.load("./models/guardian.glb", () => {});
  inner.progress(0, 3000, 6000);
  inner.progress(1, 1000, 4000);

  // 4 000 of 10 000 bytes
  assert.equal(meter.percent(), 40);
  assert.equal(dom.text.textContent, "Waking the ruins… 40%");
  assert.deepEqual(meter.bytes(), { loaded: 4000, total: 10000 });
});

test("a file with no Content-Length holds the percentage below 100", () => {
  const meter = createLoadProgress({ names: ["hero.glb", "car.glb"] });
  const inner = fakeLoader();
  const loader = meter.wrapLoader(inner);

  loader.load("./models/hero.glb", () => {});
  loader.load("./models/car.glb", () => {});
  inner.progress(0, 10000, 10000);
  // the hero is fully measured, but the car is still in flight
  assert.equal(meter.percent(), 99);

  inner.finish(0);
  inner.finish(1);
  assert.equal(meter.percent(), 100, "everything has arrived");
  assert.equal(meter.done, true);
});

test("a model that fails to load does not stall the percentage", () => {
  const meter = createLoadProgress({ names: ["hero.glb"] });
  const inner = fakeLoader();
  const loader = meter.wrapLoader(inner);
  const errors = [];

  loader.load("./models/hero.glb", () => {}, undefined, (e) => errors.push(e));
  inner.progress(0, 1000, 4000);
  assert.equal(meter.percent(), 25);

  inner.fail(0);
  assert.equal(errors.length, 1, "the caller's onError still runs");
  assert.equal(meter.percent(), 100);
});

test("onUpdate is called once per change and the caller's onProgress still runs", () => {
  const seen = [];
  const meter = createLoadProgress({ names: ["hero.glb"], onUpdate: (p) => seen.push(p) });
  const inner = fakeLoader();
  const loader = meter.wrapLoader(inner);
  const events = [];

  loader.load("./models/hero.glb", () => {}, (e) => events.push(e.loaded));
  inner.progress(0, 2000, 10000);
  inner.progress(0, 2000, 10000); // the same percentage again
  inner.progress(0, 5000, 10000);

  assert.deepEqual(seen, [20, 50]);
  assert.deepEqual(events, [2000, 2000, 5000]);
});

test("a finished load marks the file done", () => {
  const meter = createLoadProgress({ names: ["hero.glb"] });
  const inner = fakeLoader();
  const loader = meter.wrapLoader(inner);
  let loaded = 0;

  loader.load("./models/hero.glb", () => (loaded += 1));
  inner.progress(0, 8000, 10000);
  inner.finish(0);
  assert.equal(loaded, 1, "the caller's onLoad still runs");
  assert.equal(meter.percent(), 100);
});

/* ------------------------------------------------------------------ */
/* The deferred loader — nothing is fetched until start()              */
/* ------------------------------------------------------------------ */

test("the deferred loaders are not started until the first-frame hook fires", () => {
  const inner = fakeLoader();
  const deferred = createDeferredLoader(inner);

  // the car and the guardians call load() during the build, as they do now
  deferred.load("./models/car.glb", () => {});
  deferred.load("./models/guardian.glb", () => {});

  assert.equal(inner.calls.length, 0, "nothing was fetched before start()");
  assert.equal(deferred.pending, 2);
  assert.equal(deferred.started, false);

  // the first-frame hook fires
  const started = deferred.start();
  assert.equal(started, 2);
  assert.equal(deferred.started, true);
  assert.equal(deferred.pending, 0);
  assert.deepEqual(
    inner.calls.map((c) => c.url),
    ["./models/car.glb", "./models/guardian.glb"]
  );
});

test("start() only flushes the queue once, then loads pass straight through", () => {
  const inner = fakeLoader();
  const deferred = createDeferredLoader(inner);
  deferred.load("./models/car.glb", () => {});

  deferred.start();
  deferred.start();
  deferred.load("./models/hero.glb", () => {});

  assert.equal(inner.calls.length, 2, "the queue is flushed once, the later load goes through");
  assert.deepEqual(
    inner.calls.map((c) => c.url),
    ["./models/car.glb", "./models/hero.glb"]
  );
  assert.equal(deferred.started, true);
  assert.equal(deferred.pending, 0);
});

test("the deferred loader replays every callback it was given", () => {
  const inner = fakeLoader();
  const deferred = createDeferredLoader(inner);
  const flags = [];
  const err = new Error("nope");

  deferred.load(
    "./models/car.glb",
    () => flags.push("load"),
    (e) => flags.push(`progress ${e.loaded}`),
    (e) => flags.push(`error ${e.message}`)
  );
  deferred.start();

  inner.progress(0, 500, 1000);
  inner.finish(0);
  inner.fail(0, err);

  assert.deepEqual(flags, ["progress 500", "load", "error nope"]);
});

test("deferred loads still feed the byte meter once they start", () => {
  const meter = createLoadProgress({ names: ["hero.glb", "car.glb"] });
  const inner = fakeLoader();
  const deferred = createDeferredLoader(meter.wrapLoader(inner));

  deferred.load("./models/car.glb", () => {});
  assert.equal(meter.percent(), 0, "no bytes yet");

  deferred.start();
  inner.progress(0, 500, 1000);
  assert.equal(meter.percent(), 50);
});

/* ------------------------------------------------------------------ */
/* The wiring in main.js                                               */
/* ------------------------------------------------------------------ */

test("main.js gives the hero loader to the hero and the deferred one to the car and the guardians", () => {
  assert.match(mainSrc, /const heroLoader = modelBytes\.wrapLoader\(carLoader\)/);
  assert.match(mainSrc, /const lateLoader = createDeferredLoader\(heroLoader\)/);
  assert.match(mainSrc, /const guidesMod = createGuides\(scene, \{\s*createGuardians,\s*loader: lateLoader,/);
  assert.match(mainSrc, /const car = createCar\(state, \{\s*loader: lateLoader,/);
  assert.match(mainSrc, /const hero = createHero\(state, \{\s*loader: heroLoader,/);
  // the meter counts all three model files and writes the loader text
  assert.match(mainSrc, /names: \["hero\.glb", "car\.glb", "guardian\.glb"\]/);
  assert.match(mainSrc, /onUpdate: setModelPercent/);
});

test("main.js starts the deferred loads in the first-frame hook, after the loader is done", () => {
  const hook = /setLoading\(100, "Enter the ruins"\);[\s\S]*?requestAnimationFrame\(\(\) => \{[\s\S]*?requestAnimationFrame\(\(\) => \{([\s\S]*?)\}\);/.exec(
    mainSrc
  );
  assert.ok(hook, "the first-frame hook is gone from main.js");
  assert.match(hook[1], /lateLoader\.start\(\)/, "the deferred loads do not start on the first frame");
  assert.match(hook[1], /loaderDone = true/, "the loader text is written after it has faded");
  assert.match(hook[1], /loaderEl\.classList\.add\("done"\)/);
});
