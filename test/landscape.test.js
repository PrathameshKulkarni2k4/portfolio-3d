// ---------------------------------------------------------------------------
// M10 — landscape support.
//
// Portrait is the default one-handed layout; landscape is a phone on its side.
// Three things are pinned here, none of which can be seen without a real
// phone:
//
//   1. the landscape media rule exists and keeps the stick, the E button and
//      the button row inside env(safe-area-inset-*) — the notch is on the left
//      and the home bar along the bottom when the phone is on its side;
//   2. the rotate hint shows once, on the first landscape moment, is written
//      to its own localStorage key, can be dismissed, and never comes back;
//   3. in portrait it shows nothing at all.
//
// The CSS is parsed, not grepped (the same small reader test/safe-areas.test.js
// uses), so reformatting src/style.css does not break these cases. The DOM is
// stubbed the way test/first-run.test.js does it. Nothing here starts a browser.
// ---------------------------------------------------------------------------

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";

const ROOT = join(import.meta.dirname, "..");
const html = readFileSync(join(ROOT, "index.html"), "utf8");
const css = readFileSync(join(ROOT, "src/style.css"), "utf8");

/* ------------------------------------------------------------------ */
/* A small CSS reader (the one from test/safe-areas.test.js)            */
/* ------------------------------------------------------------------ */

/** Every rule in the stylesheet as { selector, media, decls }, nested at-rules included. */
function parseRules(src, media = "") {
  const rules = [];
  const text = src.replace(/\/\*[\s\S]*?\*\//g, "");
  let buf = "";
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "{") {
      const prelude = buf.trim();
      buf = "";
      let depth = 1;
      let j = i + 1;
      while (j < text.length && depth > 0) {
        if (text[j] === "{") depth++;
        else if (text[j] === "}") depth--;
        j++;
      }
      const inner = text.slice(i + 1, j - 1);
      if (prelude.startsWith("@")) {
        if (/^@(media|supports|layer)\b/i.test(prelude)) {
          rules.push(...parseRules(inner, media ? `${media} ${prelude}` : prelude));
        }
      } else if (prelude) {
        rules.push({
          selector: prelude.replace(/\s+/g, " "),
          media,
          decls: decls(inner),
        });
      }
      i = j;
    } else {
      if (ch !== "}") buf += ch;
      i++;
    }
  }
  return rules;
}

/** A rule body as a { property: value } map. */
function decls(body) {
  const out = {};
  for (const part of body.split(";")) {
    const at = part.indexOf(":");
    if (at === -1) continue;
    const prop = part.slice(0, at).trim().toLowerCase();
    const value = part.slice(at + 1).trim();
    if (prop) out[prop] = value;
  }
  return out;
}

const rules = parseRules(css);

const LANDSCAPE = /orientation\s*:\s*landscape/i;
const COARSE = /pointer\s*:\s*coarse/i;

/** Every rule inside the landscape-on-a-phone media block. */
const landscapeRules = rules.filter((r) => LANDSCAPE.test(r.media) && COARSE.test(r.media));

/** The landscape rule for one selector — fails loudly if the block has none. */
function landscapeRuleFor(selector) {
  const found = landscapeRules.filter((r) =>
    r.selector
      .split(",")
      .map((s) => s.trim())
      .includes(selector)
  );
  assert.ok(
    found.length > 0,
    `src/style.css has no ${selector} rule inside the landscape + coarse-pointer media block`
  );
  return found[found.length - 1];
}

/** The first px number in a value, e.g. "calc(22px + env(...))" -> 22. */
function px(value) {
  const m = String(value).match(/(\d+(?:\.\d+)?)px/);
  assert.ok(m, `no px length in "${value}"`);
  return Number(m[1]);
}

const SAFE_AREA = /env\(\s*safe-area-inset-(left|right|bottom|top)\s*(,[^)]*)?\)/;

/* ------------------------------------------------------------------ */
/* 1. The landscape layout                                             */
/* ------------------------------------------------------------------ */

test("there is a landscape media rule for a phone on its side", () => {
  assert.ok(
    landscapeRules.length > 0,
    "no @media (orientation: landscape) and (pointer: coarse) block in src/style.css"
  );
  const media = landscapeRules[0].media;
  assert.match(media, LANDSCAPE, `the block is not orientation: landscape: ${media}`);
  assert.match(media, COARSE, `the block is not pointer: coarse: ${media}`);
  // a tablet on its side has the height for the desktop layout; the block is
  // for a short screen only
  assert.match(media, /max-height\s*:\s*\d+px/i, `the block should be capped by height: ${media}`);
});

test("in landscape the stick stays inside the left and bottom safe areas", () => {
  const stick = landscapeRuleFor(".stick").decls;
  assert.match(stick.left ?? "", /calc\(/, ".stick left should be a calc() offset");
  assert.match(
    stick.left ?? "",
    /env\(\s*safe-area-inset-left\s*,\s*[\d.]+px\s*\)/,
    ".stick left must use env(safe-area-inset-left, ...) — the notch is on the left in landscape"
  );
  assert.match(
    stick["bottom"] ?? "",
    /env\(\s*safe-area-inset-bottom\s*,\s*[\d.]+px\s*\)/,
    ".stick bottom must use env(safe-area-inset-bottom, ...)"
  );
  // the landscape rule must not move it to the other side of the screen
  assert.equal(stick.right, undefined, ".stick should stay anchored to the left");
  assert.equal(stick.top, undefined, ".stick should stay anchored to the bottom");
  assert.ok(px(stick.width) >= 48, `.stick width is ${stick.width}`);
  assert.ok(px(stick.height) >= 48, `.stick height is ${stick.height}`);
});

test("in landscape the E button stays inside the right and bottom safe areas", () => {
  const act = landscapeRuleFor(".act").decls;
  assert.match(
    act.right ?? "",
    /env\(\s*safe-area-inset-right\s*,\s*[\d.]+px\s*\)/,
    ".act right must use env(safe-area-inset-right, ...) — the notch is on the right when the phone is flipped"
  );
  assert.match(
    act["bottom"] ?? "",
    /env\(\s*safe-area-inset-bottom\s*,\s*[\d.]+px\s*\)/,
    ".act bottom must use env(safe-area-inset-bottom, ...)"
  );
  assert.equal(act.left, undefined, ".act should stay anchored to the right");
  assert.equal(act.top, undefined, ".act should stay anchored to the bottom");
  // the size is inherited from the base rule, which the safe-areas case pins
  assert.ok(!act.width || px(act.width) >= 48, `.act width is ${act.width}`);
  assert.ok(!act.height || px(act.height) >= 48, `.act height is ${act.height}`);
});

test("in landscape the button row is a row, above the E button, inside the safe areas", () => {
  const column = landscapeRuleFor(".touch-actions").decls;
  assert.equal(
    column["flex-direction"],
    "row",
    "the four small buttons are a ~250px column as shipped — most of a landscape phone's height"
  );
  assert.match(column.right ?? "", /env\(\s*safe-area-inset-right/, ".touch-actions right");
  assert.match(column["bottom"] ?? "", /env\(\s*safe-area-inset-bottom/, ".touch-actions bottom");
  assert.equal(column.left, undefined, ".touch-actions should stay anchored to the right");

  // the row sits above the E button rather than on top of it
  const act = landscapeRuleFor(".act").decls;
  assert.ok(
    px(column["bottom"]) > px(act["bottom"]) + 48,
    `the row's bottom (${column["bottom"]}) must clear the E button's (${act["bottom"]}) by a full button`
  );

  // every button in the row is still a 48 px target
  const small = landscapeRuleFor(".act.small").decls;
  for (const prop of ["width", "height", "min-width", "min-height"]) {
    if (small[prop]) assert.ok(px(small[prop]) >= 48, `.act.small ${prop} is ${small[prop]}`);
  }
});

test("in landscape the HUD does not sit on top of the controls", () => {
  const stick = landscapeRuleFor(".stick").decls;
  const help = landscapeRuleFor(".help-btn").decls;
  const stats = landscapeRuleFor(".stats").decls;

  // '?' leaves the stick's corner: in landscape the bottom-left is the thumb's
  assert.match(help["bottom"] ?? "", /env\(\s*safe-area-inset-bottom/, ".help-btn bottom");
  assert.ok(
    px(help["bottom"]) >= px(stick["bottom"]) + px(stick.height),
    `'?' at ${help["bottom"]} would sit under the stick (bottom ${stick["bottom"]}, ${stick.height} tall)`
  );
  assert.match(help.left ?? "", /env\(\s*safe-area-inset-left/, ".help-btn left");

  // the nine stat rows become a short band at the top, clear of the stick
  assert.equal(stats["flex-direction"], "row", "the stats should wrap into a band, not run down the screen");
  assert.equal(stats["flex-wrap"], "wrap");
  assert.match(stats.top ?? "", /env\(\s*safe-area-inset-top/, ".stats top");
  assert.match(stats.left ?? "", /env\(\s*safe-area-inset-left/, ".stats left");
});

test("the rotate hint takes no touch except its close button", () => {
  const hint = rules.find((r) => r.selector === ".rotate-hint")?.decls;
  assert.ok(hint, "src/style.css has no .rotate-hint rule");
  assert.equal(hint["pointer-events"], "none", "the line itself must not swallow a touch");
  const close = rules.find((r) => r.selector === ".rotate-hint-close")?.decls;
  assert.ok(close, "src/style.css has no .rotate-hint-close rule");
  assert.equal(close["pointer-events"], "auto", "the close button has to be tappable");
  // the hint is in the HUD, so it can never sit between a thumb and the stick
  const hudStart = html.indexOf('<div id="hud">');
  const touchStart = html.indexOf('<div id="touch"');
  const hintAt = html.indexOf('id="rotate-hint"');
  assert.ok(hudStart !== -1 && touchStart !== -1 && hintAt !== -1);
  assert.ok(hintAt > hudStart && hintAt < touchStart, "#rotate-hint must live in #hud, not in #touch");
});

/* ------------------------------------------------------------------ */
/* The DOM stubs (the shape test/first-run.test.js uses)               */
/* ------------------------------------------------------------------ */

function stubElement(id, extra = {}) {
  const handlers = new Map();
  const classes = new Set();
  return {
    id,
    textContent: "",
    value: "",
    checked: false,
    style: {},
    classes,
    attributes: {},
    setAttribute(k, v) {
      this.attributes[k] = v;
    },
    addEventListener(type, fn) {
      if (!handlers.has(type)) handlers.set(type, []);
      handlers.get(type).push(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of handlers.get(type) || []) fn({ type, ...event });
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
    getBoundingClientRect: () => ({ left: 40, top: 500, width: 120, height: 120 }),
    setPointerCapture: () => {},
    ...extra,
  };
}

const elements = new Map();
const selectors = new Map();
const docHandlers = new Map();
const docListeners = {
  addEventListener(type, fn) {
    if (!docHandlers.has(type)) docHandlers.set(type, []);
    docHandlers.get(type).push(fn);
  },
  removeEventListener() {},
  exitPointerLock() {},
};

const body = stubElement("body");
body.ownerDocument = docListeners;
body.requestPointerLock = () => {};

globalThis.document = {
  body,
  getElementById: (id) => {
    if (!elements.has(id)) elements.set(id, stubElement(id));
    return elements.get(id);
  },
  querySelector: (sel) => {
    if (!selectors.has(sel)) selectors.set(sel, stubElement(sel));
    return selectors.get(sel);
  },
  createElement: (tag) => stubElement(tag),
  addEventListener: docListeners.addEventListener,
  removeEventListener: docListeners.removeEventListener,
};

const winHandlers = new Map();
globalThis.window = {
  // a phone on its side by default: the portrait case sets these itself
  innerWidth: 844,
  innerHeight: 390,
  addEventListener(type, fn) {
    if (!winHandlers.has(type)) winHandlers.set(type, []);
    winHandlers.get(type).push(fn);
  },
  removeEventListener() {},
  matchMedia: () => ({ matches: true }), // coarse pointer: controls.js takes the touch path
};

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
};
globalThis.location = { reload() {} };

const { createControls } = await import("../src/ui/controls.js");
const { createState } = await import("../src/game/state.js");
const { createRotateHint, isLandscapePhone, ROTATE_KEY, ROTATE_TEXT } = await import(
  "../src/ui/rotateHint.js"
);

/** Hold the phone one way or the other. */
function hold({ width, height }) {
  globalThis.window.innerWidth = width;
  globalThis.window.innerHeight = height;
}
const LANDSCAPE_PHONE = { width: 844, height: 390 };
const PORTRAIT_PHONE = { width: 390, height: 844 };

const canvas = stubElement("canvas");

function makeControls() {
  const state = createState();
  const camera = new THREE.PerspectiveCamera(90, 1280 / 720, 0.1, 1000);
  camera.position.set(0, 10, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  const bump = () => () => {};
  const deps = {
    camera,
    canvas,
    state,
    sfx: { torch: bump() },
    initAudio: bump(),
    INTRO_LEN: 3.6,
    ghost: { reset: bump() },
    game: { started: false, startAt: 0 },
    getWeather: () => 0,
    getPanelOpen: () => false,
    tryInteract: bump(),
    closePanel: bump(),
    setWeather: bump(),
    placeLamp: bump(),
    blast: bump(),
    portalHop: bump(),
    jump: bump(),
    dash: bump(),
    togglePhoto: bump(),
    toggleMute: bump(),
    toggleFullscreen: bump(),
    toggleHelp: bump(),
  };
  return createControls(deps);
}

/** The rotate-hint element as index.html ships it: hidden, with its close button. */
function hintElement() {
  const el = stubElement("rotate-hint");
  el.classList.add("hidden");
  const close = stubElement("rotate-hint-close");
  elements.set("rotate-hint-close", close);
  return { el, close };
}

/** A fresh page: every element stub is thrown away, so one case's listeners
 *  cannot fire in the next case. */
function resetDom(hint) {
  elements.clear();
  selectors.clear();
  elements.set("rotate-hint", hint.el);
  elements.set("rotate-hint-close", hint.close);
}

/* ------------------------------------------------------------------ */
/* 2. The hint text                                                    */
/* ------------------------------------------------------------------ */

test("the landscape line says portrait is the one-handed layout, in the markup too", () => {
  assert.equal(ROTATE_TEXT, "Landscape works — turn the phone upright for one-thumb play");
  const inHtml = /id="rotate-hint-text"[^>]*>([^<]*)</.exec(html)?.[1]?.trim();
  assert.equal(inHtml, ROTATE_TEXT, "index.html and ROTATE_TEXT have drifted apart");
  // one line: no newline in the middle of it
  assert.ok(!/\n/.test(ROTATE_TEXT), "the hint is one line");
});

test("isLandscapePhone is width > height on a coarse pointer", () => {
  hold(LANDSCAPE_PHONE);
  assert.equal(isLandscapePhone(globalThis.window), true);
  hold(PORTRAIT_PHONE);
  assert.equal(isLandscapePhone(globalThis.window), false);
  // a mouse, whatever the window's shape
  const desktop = { innerWidth: 1600, innerHeight: 900, matchMedia: () => ({ matches: false }) };
  assert.equal(isLandscapePhone(desktop), false);
  hold(LANDSCAPE_PHONE);
});

/* ------------------------------------------------------------------ */
/* 3. The hint shows once, and is remembered                           */
/* ------------------------------------------------------------------ */

test("a phone on its side gets the line, and the seen flag is written", () => {
  store.clear();
  hold(LANDSCAPE_PHONE);
  const hint = hintElement();

  const rh = createRotateHint({
    el: hint.el,
    isLandscape: () => isLandscapePhone(globalThis.window),
  });

  assert.equal(hint.el.classList.contains("hidden"), true, "hidden before the game starts");
  assert.equal(rh.refresh(), true, "the first landscape moment did not show the line");
  assert.equal(hint.el.classList.contains("hidden"), false);
  assert.equal(rh.isVisible(), true);
  assert.equal(store.get(ROTATE_KEY), "1", `the seen flag was not written to ${ROTATE_KEY}`);
  // its own key, not the settings blob: ui/settings.js rewrites that blob
  assert.ok(!store.has("p3d-settings"), "the rotate flag leaked into the settings blob");
});

test("the second landscape visit does not show it again", () => {
  assert.equal(store.get(ROTATE_KEY), "1", "run after the first-landscape case");
  hold(LANDSCAPE_PHONE);
  const hint = hintElement();
  const rh = createRotateHint({
    el: hint.el,
    isLandscape: () => isLandscapePhone(globalThis.window),
  });

  assert.equal(rh.refresh(), false, "the line came back on a later visit");
  assert.equal(hint.el.classList.contains("hidden"), true);
  assert.equal(rh.isVisible(), false);
});

test("the line is dismissible and stays dismissed", () => {
  store.clear();
  hold(LANDSCAPE_PHONE);
  const hint = hintElement();
  const rh = createRotateHint({
    el: hint.el,
    isLandscape: () => isLandscapePhone(globalThis.window),
  });

  assert.equal(rh.refresh(), true);
  assert.equal(rh.dismiss(), true, "dismiss did nothing while the line was up");
  assert.equal(hint.el.classList.contains("hidden"), true);
  assert.equal(rh.dismiss(), false, "dismissing twice is a no-op");
  // a turn back and forth does not bring it back
  assert.equal(rh.refresh(), false);
  assert.equal(hint.el.classList.contains("hidden"), true);
});

test("in portrait the line never appears and nothing is remembered", () => {
  store.clear();
  hold(PORTRAIT_PHONE);
  const hint = hintElement();
  const rh = createRotateHint({
    el: hint.el,
    isLandscape: () => isLandscapePhone(globalThis.window),
  });

  assert.equal(rh.refresh(), false, "portrait showed the landscape line");
  assert.equal(hint.el.classList.contains("hidden"), true);
  assert.equal(rh.isVisible(), false);
  assert.ok(!store.has(ROTATE_KEY), "portrait wrote the seen flag — it would burn the one showing");

  // and turning to landscape afterwards still gets its one showing
  hold(LANDSCAPE_PHONE);
  assert.equal(rh.refresh(), true, "the line was lost because of an earlier portrait visit");
});

/* ------------------------------------------------------------------ */
/* 4. Through controls.js: the real wiring                             */
/* ------------------------------------------------------------------ */

test("starting the game in landscape shows the line once, and play is not blocked", () => {
  store.clear();
  hold(LANDSCAPE_PHONE);
  const hint = hintElement();
  resetDom(hint);

  const c = makeControls();
  assert.equal(c.isTouch, true, "the stub is a phone");
  assert.equal(hint.el.classList.contains("hidden"), true);

  c.startBtn.click(); // Tap to enter

  assert.equal(hint.el.classList.contains("hidden"), false, "landscape did not show the line");
  assert.equal(c.rotateHint.isVisible(), true);
  assert.equal(store.get(ROTATE_KEY), "1");
  // the touch layer is up and the game is running behind the line
  assert.equal(c.getMobileActive(), true, "the line must not block play");

  // the close button puts it away
  hint.close.click();
  assert.equal(hint.el.classList.contains("hidden"), true, "the close button did not dismiss it");
  assert.equal(c.rotateHint.isVisible(), false);
});

test("a second landscape start does not show the line again", () => {
  assert.equal(store.get(ROTATE_KEY), "1", "run after the landscape-start case");
  hold(LANDSCAPE_PHONE);
  const hint = hintElement();
  resetDom(hint);

  const c = makeControls();
  c.startBtn.click();

  assert.equal(hint.el.classList.contains("hidden"), true, "the line came back on a later visit");
  assert.equal(c.rotateHint.isVisible(), false);
});

test("starting the game in portrait shows nothing", () => {
  store.clear();
  hold(PORTRAIT_PHONE);
  const hint = hintElement();
  resetDom(hint);

  const c = makeControls();
  c.startBtn.click();

  assert.equal(hint.el.classList.contains("hidden"), true, "portrait showed the landscape line");
  assert.equal(c.rotateHint.isVisible(), false);
  assert.ok(!store.has(ROTATE_KEY), "portrait wrote the seen flag");
});

test("turning the phone to landscape mid-game shows the line", () => {
  // the portrait start above left the flag unwritten
  hold(PORTRAIT_PHONE);
  const hint = hintElement();
  resetDom(hint);

  // every controls instance from the cases above is still listening on the
  // same window stub, so only the listeners this instance adds are fired
  const seenBefore = {
    orientationchange: (winHandlers.get("orientationchange") || []).length,
    resize: (winHandlers.get("resize") || []).length,
  };

  const c = makeControls();
  c.startBtn.click();
  assert.equal(c.rotateHint.isVisible(), false);

  // the phone turns: resize/orientationchange reach the listener controls.js
  // registered on window
  hold(LANDSCAPE_PHONE);
  for (const type of ["orientationchange", "resize"]) {
    for (const fn of (winHandlers.get(type) || []).slice(seenBefore[type])) fn({ type });
  }

  assert.equal(hint.el.classList.contains("hidden"), false, "a turn to landscape showed nothing");
  assert.equal(c.rotateHint.isVisible(), true);
  assert.equal(store.get(ROTATE_KEY), "1");

  // and turning back to portrait puts it away
  hold(PORTRAIT_PHONE);
  for (const fn of (winHandlers.get("orientationchange") || []).slice(
    seenBefore.orientationchange
  )) {
    fn({ type: "orientationchange" });
  }
  assert.equal(hint.el.classList.contains("hidden"), true, "the line stayed up in portrait");
  assert.equal(c.rotateHint.isVisible(), false);
  hold(LANDSCAPE_PHONE);
});
