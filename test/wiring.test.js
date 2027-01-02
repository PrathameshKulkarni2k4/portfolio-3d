import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// ---------------------------------------------------------------------------
// The boundary rules, checked against the source tree. No browser, no three.js
// — this reads the files and asserts the shape ARCHITECTURE.md describes, so
// the wiring debt cannot creep back in unnoticed.
// ---------------------------------------------------------------------------

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "src");

function sources(dir) {
  return readdirSync(join(src, dir))
    .filter((f) => f.endsWith(".js"))
    .map((f) => ({ file: `${dir}/${f}`, text: readFileSync(join(src, dir, f), "utf8") }));
}

const game = sources("game");
const world = sources("world");
const ui = sources("ui");
const core = sources("core");
const main = readFileSync(join(src, "main.js"), "utf8");

// the leaf modules a sibling is allowed to import. replay.js is a leaf too:
// its only import is config.js, and the loop has to read the run log itself.
// quality.js is a leaf: it imports nothing at all, and the engine, the loop,
// the lamps and the settings panel all read the tier table from it (M4).
const LEAVES = new Set([
  "config.js",
  "audio.js",
  "content.js",
  "a11y.js",
  "replay.js",
  "quality.js",
  // M5: the one-time gesture hint — reads localStorage, imports nothing
  "firstRunHint.js",
  // M10: the landscape nudge — reads localStorage and window.innerWidth,
  // imports nothing, so ui/controls.js may import it directly
  "rotateHint.js",
  // M6: the haptics helper — calls navigator.vibrate behind a guard, imports
  // nothing, so game/ and world/ modules may buzz directly
  "haptics.js",
  // M11: the fullscreen button — hides itself where the Fullscreen API is
  // missing, imports nothing (controls.js hands in toggleFullscreen), so
  // ui/controls.js may import it directly
  "fullscreenButton.js",
]);

test("main.js stays a wiring file — 700 lines or fewer", () => {
  const lines = main.split("\n").length - (main.endsWith("\n") ? 1 : 0);
  assert.ok(lines <= 700, `src/main.js is ${lines} lines`);
});

test("every game and world module exports a createX factory", () => {
  for (const { file, text } of [...game, ...world]) {
    assert.match(text, /export function create[A-Z]\w*\s*\(/, `${file} has no createX factory`);
  }
});

test("the factories take the scene and their deps, not imported siblings", () => {
  for (const { file, text } of [...world]) {
    const m = text.match(/export function create[A-Z]\w*\s*\(([^)]*)\)/);
    assert.ok(m, `${file} has no createX factory`);
    // scene first, either positional or destructured (world/props.js)
    assert.match(m[1].trim(), /^(\{|scene\b)/, `${file} does not take scene first`);
  }
  for (const { file, text } of [...game]) {
    const m = text.match(/export function create[A-Z]\w*\s*\(([^)]*)\)/);
    assert.ok(m, `${file} has no createX factory`);
    const first = m[1].split(",")[0].split("=")[0].trim();
    // createState() takes nothing, createSave(deps) takes deps — neither is
    // wired to a scene
    assert.ok(
      first === "" || /^(state|scene|deps)$/.test(first),
      `${file} takes ${first || "nothing"} first`
    );
  }
});

test("no module under src/ imports a sibling, apart from the leaves", () => {
  const offenders = [];
  for (const { file, text } of [...game, ...world, ...ui, ...core]) {
    for (const m of text.matchAll(/from\s+"(\.\.?\/[^"]+)"/g)) {
      const base = m[1].split("/").pop();
      if (!LEAVES.has(base)) offenders.push(`${file} imports ${m[1]}`);
    }
  }
  assert.deepEqual(offenders, []);
});

test("config.js is a leaf — it imports nothing at all", () => {
  const config = readFileSync(join(src, "config.js"), "utf8");
  assert.equal(/^\s*import\s/m.test(config), false);
});

test("main.js is the only file that touches Rapier and the loaders", () => {
  for (const { file, text } of [...game, ...world, ...ui, ...core]) {
    assert.equal(/@dimforge\/rapier3d-compat/.test(text), false, `${file} imports Rapier`);
    assert.equal(/examples\/jsm\/loaders/.test(text), false, `${file} imports a loader`);
  }
  assert.match(main, /@dimforge\/rapier3d-compat/);
});

// the modules this refactor added; the older ones (game/car.js) still carry a
// little module-level state, which is out of scope here
const EXTRACTED = new Set([
  "world/plaza.js",
  "world/effects.js",
  "world/shafts.js",
  "world/secret.js",
  "world/guides.js",
  "world/dust.js",
  "core/stage.js",
  "core/physics.js",
  "ui/minimap.js",
  "ui/settings.js",
]);

test("the extracted modules hold no module-level mutable state", () => {
  for (const { file, text } of [...game, ...world, ...ui, ...core]) {
    if (!EXTRACTED.has(file)) continue;
    const topLevelLet = text.split("\n").filter((l) => /^let\s/.test(l));
    assert.deepEqual(topLevelLet, [], `${file} declares module-level mutable state`);
  }
});

test("every extracted module is wired into main.js", () => {
  for (const file of EXTRACTED) {
    const name = file.split("/").pop();
    assert.ok(
      new RegExp(`from "\\./${file}"`).test(main),
      `main.js does not import ./${file} (${name})`
    );
  }
});
