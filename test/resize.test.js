import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { installResize, resizeOnce } from "../src/core/resize.js";

// ---------------------------------------------------------------------------
// M7 — the resize path, with a stubbed window, renderer and composer. No
// browser, no three.js: the handler takes everything it touches as a dep.
// ---------------------------------------------------------------------------

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function makeTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    fire(type) {
      for (const fn of listeners.get(type) || []) fn({ type });
    },
    listenerCount(type) {
      return (listeners.get(type) || []).length;
    },
  };
}

function makeWindow(width, height) {
  const win = makeTarget();
  win.innerWidth = width;
  win.innerHeight = height;
  win.visualViewport = makeTarget();
  return win;
}

function makeResize({ width = 390, height = 844, quality = "high" } = {}) {
  const win = makeWindow(width, height);
  const calls = { renderer: [], composer: [], bloom: [], before: [], projection: 0 };
  const renderer = {
    // the ratio set once at startup; setSize must not touch it
    pixelRatio: 2,
    setSize(w, h) {
      calls.renderer.push([w, h, renderer.pixelRatio]);
    },
  };
  const composer = {
    setSize(w, h) {
      calls.composer.push([w, h]);
    },
  };
  const camera = {
    aspect: 1,
    updateProjectionMatrix() {
      calls.projection += 1;
    },
  };
  const bloom = { strength: 1, enabled: true };
  const deps = {
    win,
    renderer,
    composer,
    camera,
    bloom,
    quality: () => quality,
    applyBloomTier: (b, w, h, tier) => calls.bloom.push([b, w, h, tier]),
    before: (w, h) => calls.before.push([w, h]),
  };
  return { win, deps, calls, renderer, composer, camera, bloom };
}

test("M7: a resize resizes the renderer and the composer to the window", () => {
  const { win, deps, calls, camera } = makeResize({ width: 390, height: 844 });
  installResize(deps);
  win.fire("resize");
  assert.deepEqual(calls.renderer, [[390, 844, 2]], "the renderer was not resized");
  assert.deepEqual(calls.composer, [[390, 844]], "the composer was not resized");
  assert.equal(camera.aspect, 390 / 844);
  assert.equal(calls.projection, 1, "the projection matrix should be updated once");
  assert.deepEqual(calls.before, [[390, 844]], "the minimap hook should run first");
});

test("M7: the pixel ratio is left as it was", () => {
  const { win, deps, calls, renderer } = makeResize();
  installResize(deps);
  win.innerWidth = 844;
  win.innerHeight = 390;
  win.fire("resize");
  assert.equal(renderer.pixelRatio, 2, "the pixel ratio must not change on resize");
  assert.deepEqual(calls.renderer.at(-1), [844, 390, 2]);
});

test("M7: the bloom buffer goes back to the tier's resolution after the resize", () => {
  const { win, deps, calls, bloom } = makeResize({ quality: "medium" });
  installResize(deps);
  win.fire("resize");
  assert.equal(calls.bloom.length, 1, "the bloom tier should be reapplied");
  assert.equal(calls.bloom[0][0], bloom);
  assert.equal(calls.bloom[0][3], "medium", "the current tier should be read at resize time");
});

test("M7: orientationchange resizes too", () => {
  const { win, deps, calls } = makeResize({ width: 390, height: 844 });
  installResize(deps);
  win.innerWidth = 844;
  win.innerHeight = 390;
  win.fire("orientationchange");
  assert.deepEqual(calls.renderer, [[844, 390, 2]]);
  assert.deepEqual(calls.composer, [[844, 390]]);
});

test("M7: a visualViewport resize (the iOS URL bar) resizes too", () => {
  const { win, deps, calls } = makeResize({ width: 390, height: 844 });
  installResize(deps);
  // the bar collapses: innerHeight grows, and visualViewport fires resize
  win.innerHeight = 920;
  win.visualViewport.fire("resize");
  assert.deepEqual(calls.renderer, [[390, 920, 2]]);
  assert.deepEqual(calls.composer, [[390, 920]]);
  assert.equal(win.listenerCount("resize"), 1);
});

test("M7: a window without a visualViewport still installs (older browsers)", () => {
  const { deps, calls } = makeResize();
  delete deps.win.visualViewport;
  const handler = installResize(deps);
  assert.equal(typeof handler, "function");
  assert.deepEqual(calls.renderer, [], "installing must not resize anything");
});

test("M7: resizeOnce returns the size it applied", () => {
  const { deps } = makeResize({ width: 360, height: 640 });
  assert.deepEqual(resizeOnce(deps), { width: 360, height: 640 });
});

// the wiring, read off the source: main.js must go through the shared handler
// rather than keep a bare window resize listener of its own
test("M7: main.js installs the resize handler and does not add its own", () => {
  const main = readFileSync(join(root, "src", "main.js"), "utf8");
  assert.match(main, /import\s*\{[^}]*installResize[^}]*\}\s*from\s*"\.\/core\/resize\.js"/);
  assert.match(main, /installResize\(\{/);
  assert.doesNotMatch(main, /window\.addEventListener\("resize"/);
  // the loop is what pauses on hide, so main.js must not have grown a second
  // visibility listener of its own
  assert.doesNotMatch(main, /addEventListener\("visibilitychange"/);
});

test("M7: the resize module listens on all three events", () => {
  const text = readFileSync(join(root, "src", "core", "resize.js"), "utf8");
  assert.match(text, /on\(win, "resize"\)/);
  assert.match(text, /on\(win, "orientationchange"\)/);
  assert.match(text, /visualViewport, "resize"\)/);
  // both sizes are set, and the composer is not skipped
  assert.match(text, /renderer\.setSize\(width, height\)/);
  assert.match(text, /composer\.setSize\(width, height\)/);
});
