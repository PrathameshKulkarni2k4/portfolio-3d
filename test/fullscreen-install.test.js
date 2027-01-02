// ---------------------------------------------------------------------------
// M11 — mobile fullscreen and install.
//
// Three things that cannot be seen without a phone:
//
//   1. public/manifest.webmanifest exists, parses as JSON, asks for
//      display: standalone and portrait, and points at the 192, 512 and
//      maskable 512 icons — every one of which is a real file on disk whose
//      pixel size matches what the manifest claims;
//   2. index.html links the manifest and carries the tags iOS reads for Add to
//      Home Screen (apple-mobile-web-app-capable, the status-bar style, the
//      apple-touch-icon) and theme-color matching --bg in src/style.css;
//   3. the fullscreen button hides itself when the Fullscreen API is missing —
//      the iPhone Safari case — and shows and toggles it where the API exists.
//
// All DOM: document is stubbed the way test/first-run.test.js stubs it, and
// nothing here starts a browser. The icon sizes are read from the PNG header
// (bytes 16..24), so no image library is needed.
// ---------------------------------------------------------------------------

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const html = readFileSync(join(ROOT, "index.html"), "utf8");
const css = readFileSync(join(ROOT, "src/style.css"), "utf8");
const manifestPath = join(ROOT, "public", "manifest.webmanifest");

/* ------------------------------------------------------------------ */
/* 1. The manifest and its icons                                       */
/* ------------------------------------------------------------------ */

test("the web app manifest exists and parses as JSON", () => {
  assert.ok(existsSync(manifestPath), "public/manifest.webmanifest is missing");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.orientation, "portrait");
  assert.equal(manifest.start_url, "./");
  assert.ok(manifest.name && manifest.name.length > 2, "manifest has no name");
  assert.ok(
    manifest.short_name && manifest.short_name.length <= 12,
    "manifest has no short_name, or one too long for a launcher label"
  );
  assert.ok(Array.isArray(manifest.icons), "manifest has no icons array");
});

test("the manifest's theme and background colours are the game palette", () => {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  // --bg in src/style.css is the page's dark background; the icons are drawn
  // on the same colour, so the splash screen and the game meet without a seam.
  const bg = css.match(/--bg:\s*(#[0-9a-fA-F]{3,8})/)?.[1];
  assert.ok(bg, "src/style.css has no --bg colour");
  assert.equal(manifest.theme_color.toLowerCase(), bg.toLowerCase());
  assert.equal(manifest.background_color.toLowerCase(), bg.toLowerCase());
});

test("the manifest lists 192, 512 and a maskable icon, and each file is on disk at the claimed size", () => {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));

  // a PNG's width and height are the big-endian uint32s at bytes 16 and 20
  const pngSize = (buf) => ({
    w: buf.readUInt32BE(16),
    h: buf.readUInt32BE(20),
  });

  for (const icon of manifest.icons) {
    const file = join(ROOT, "public", icon.src);
    assert.ok(existsSync(file), `manifest icon is not on disk: public/${icon.src}`);
    const buf = readFileSync(file);
    assert.equal(buf.subarray(1, 4).toString("ascii"), "PNG", `${icon.src} is not a PNG`);
    const { w, h } = pngSize(buf);
    assert.equal(icon.sizes, `${w}x${h}`, `${icon.src} is ${w}x${h}, manifest says ${icon.sizes}`);
    assert.equal(w, h, `${icon.src} is not square`);
  }

  const sizes = manifest.icons.map((i) => i.sizes);
  assert.ok(sizes.includes("192x192"), "no 192x192 icon in the manifest");
  assert.ok(sizes.includes("512x512"), "no 512x512 icon in the manifest");
  assert.ok(
    manifest.icons.some((i) => String(i.purpose || "").includes("maskable")),
    "no maskable icon in the manifest"
  );
});

/* ------------------------------------------------------------------ */
/* 2. index.html links it, and carries the iOS tags                    */
/* ------------------------------------------------------------------ */

test("index.html links the manifest", () => {
  assert.match(html, /<link[^>]+rel="manifest"[^>]+href="\.\/manifest\.webmanifest"/);
  assert.ok(existsSync(manifestPath), "the linked manifest is missing");
});

test("index.html carries the apple and theme-color tags", () => {
  assert.match(
    html,
    /<meta[^>]+name="apple-mobile-web-app-capable"[^>]+content="yes"/
  );
  assert.match(
    html,
    /<meta[^>]+name="apple-mobile-web-app-status-bar-style"[^>]+content="black-translucent"/
  );
  const touchIcon = html.match(/<link[^>]+rel="apple-touch-icon"[^>]+href="([^"]+)"/)?.[1];
  assert.ok(touchIcon, "no apple-touch-icon link");
  assert.ok(
    existsSync(join(ROOT, "public", touchIcon.replace(/^\.\//, ""))),
    `apple-touch-icon points at a missing file: ${touchIcon}`
  );

  const themeColor = html.match(/<meta[^>]+name="theme-color"[^>]+content="([^"]+)"/)?.[1];
  const bg = css.match(/--bg:\s*(#[0-9a-fA-F]{3,8})/)?.[1];
  assert.ok(themeColor, "no theme-color meta tag");
  assert.equal(themeColor.toLowerCase(), bg.toLowerCase(), "theme-color is not --bg");
});

test("index.html ships the fullscreen button hidden, inside the touch layer", () => {
  const touchLayer = html.slice(html.indexOf('id="touch"'));
  assert.match(touchLayer, /<button[^>]+id="btn-fullscreen"[^>]*\bhidden\b/);
  assert.match(touchLayer, /id="btn-fullscreen"[^>]+class="act small hidden"/);
  assert.match(touchLayer, /id="btn-fullscreen"[^>]+aria-label="Fullscreen"/);
  // the toggle is not duplicated: the button module calls the one in overlays.js
  const overlays = readFileSync(join(ROOT, "src", "ui", "overlays.js"), "utf8");
  assert.match(overlays, /export function toggleFullscreen\(\)/);
  const controls = readFileSync(join(ROOT, "src", "ui", "controls.js"), "utf8");
  assert.match(controls, /initFullscreenButton\(\{[\s\S]*?toggle: toggleFullscreen/);
});

/* ------------------------------------------------------------------ */
/* 3. The button module, against a stubbed document                    */
/* ------------------------------------------------------------------ */

function stubButton(id) {
  const handlers = new Map();
  const classes = new Set();
  return {
    id,
    hidden: true,
    attributes: {},
    style: {},
    classes,
    setAttribute(k, v) {
      this.attributes[k] = v;
    },
    addEventListener(type, fn) {
      if (!handlers.has(type)) handlers.set(type, []);
      handlers.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      handlers.set(type, (handlers.get(type) || []).filter((f) => f !== fn));
    },
    dispatch(type) {
      for (const fn of [...(handlers.get(type) || [])]) fn({ type });
    },
    click() {
      this.dispatch("click");
    },
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
      toggle: (c, force) => {
        const on = force === undefined ? !classes.has(c) : !!force;
        if (on) classes.add(c);
        else classes.delete(c);
        return on;
      },
    },
  };
}

const { initFullscreenButton, fullscreenSupported } = await import(
  "../src/ui/fullscreenButton.js"
);

test("the button is hidden when requestFullscreen is undefined (iPhone Safari)", () => {
  // the iPhone case: document.documentElement has no requestFullscreen at all
  const doc = { documentElement: {}, fullscreenElement: null, addEventListener() {} };
  const btn = stubButton("btn-fullscreen");
  btn.classList.add("hidden");

  const res = initFullscreenButton({ btn, toggle: () => assert.fail("must not toggle"), doc });

  assert.equal(fullscreenSupported(doc), false);
  assert.equal(res.supported, false);
  assert.equal(res.visible, false);
  assert.equal(btn.hidden, true, "the button is not hidden");
  assert.ok(btn.classList.contains("hidden"), "the .hidden class was taken off");
  assert.equal(btn.attributes["aria-pressed"], undefined, "a hidden button was still labelled");
});

test("the button shows where the API exists, and clicking it calls the game's toggle", () => {
  let toggled = 0;
  const doc = {
    documentElement: { requestFullscreen() {} },
    fullscreenElement: null,
    addEventListener() {},
  };
  const btn = stubButton("btn-fullscreen");
  btn.classList.add("hidden");

  const res = initFullscreenButton({ btn, toggle: () => void toggled++, doc });

  assert.equal(fullscreenSupported(doc), true);
  assert.equal(res.supported, true);
  assert.equal(res.visible, true);
  assert.equal(btn.hidden, false, "the button is still hidden");
  assert.equal(btn.classList.contains("hidden"), false, "the .hidden class was left on");
  assert.equal(btn.attributes["aria-pressed"], "false");

  btn.click();
  btn.click();
  assert.equal(toggled, 2, "the click did not reach the game's toggleFullscreen");
});

test("no button element is fine — nothing throws", () => {
  const res = initFullscreenButton({ btn: null, toggle: () => {} });
  assert.equal(res.supported, false);
  assert.equal(res.visible, false);
});
