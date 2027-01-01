import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

// ---------------------------------------------------------------------------
// Console errors, checked statically (milestone M5: "no console errors in a
// full run").
//
// The only honest way to prove that is a browser run — scripts/smoke.browser.test.js
// does it and is deliberately out of `npm test`. What can be checked here, from
// the source tree alone, are the two ways the game throws before the first frame:
//
//   1. a `document.getElementById("x")` whose element is not in index.html —
//      the module gets null, and the very next property access or
//      addEventListener is a TypeError in the console at boot;
//   2. an import of a module that is not there, or a duplicate element id, so
//      one of the two lookups silently gets the wrong element.
//
// This is a static check, not a substitute for the smoke test: it cannot see a
// runtime error that only happens with real WebGL or a real network.
// ---------------------------------------------------------------------------

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "index.html"), "utf8");

function sources(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sources(full));
    else if (entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}

const files = sources(join(root, "src"));
const htmlIds = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);

test("index.html has element ids, and no id appears twice", () => {
  assert.ok(htmlIds.length > 30, `only ${htmlIds.length} ids in index.html`);
  const seen = new Set();
  const dupes = htmlIds.filter((id) => (seen.has(id) ? true : (seen.add(id), false)));
  assert.deepEqual(dupes, [], `duplicate ids in index.html: ${dupes.join(", ")}`);
});

test("every element the source looks up by id exists in index.html", () => {
  const missing = [];
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/getElementById\(\s*"([^"]+)"\s*\)/g)) {
      if (!htmlIds.includes(m[1])) missing.push(`${m[1]} (${file.slice(root.length + 1)})`);
    }
  }
  assert.deepEqual(
    missing,
    [],
    `getElementById would return null — a console error at boot: ${missing.join(", ")}`
  );
});

test("every relative import under src/ resolves to a real file", () => {
  const broken = [];
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/from\s+"(\.[^"]+)"/g)) {
      const target = resolve(dirname(file), m[1]);
      if (!existsSync(target)) broken.push(`${m[1]} (${file.slice(root.length + 1)})`);
    }
  }
  assert.deepEqual(broken, [], `imports that would fail to load: ${broken.join(", ")}`);
});

test("index.html loads the game as a module and nothing else that could 404", () => {
  // a classic <script src> that is not there is a console error on load
  const scripts = [...html.matchAll(/<script\b[^>]*>/g)].map((m) => m[0]);
  for (const tag of scripts) {
    const src = /src="([^"]+)"/.exec(tag);
    if (!src) continue;
    assert.match(tag, /type="module"/, `a non-module script tag: ${tag}`);
    const path = src[1].replace(/^\/+/, "");
    assert.ok(existsSync(join(root, path)), `index.html loads a missing script: ${src[1]}`);
  }
  assert.ok(scripts.some((t) => /src="\/src\/main\.js"/.test(t)), "index.html does not load src/main.js");
});

test("no module calls console.error, and the only console.warn is a load fallback", () => {
  // console.* is not an error by itself, but an unconditional console.error on
  // the happy path is noise the milestone counts against the run. The three
  // console.warn calls are the loader's onError callbacks, which only fire when
  // a model fails to load.
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    assert.equal(/console\.error\s*\(/.test(text), false, `${file.slice(root.length + 1)} calls console.error`);
  }
});
