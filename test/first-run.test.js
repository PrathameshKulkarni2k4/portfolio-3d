// ---------------------------------------------------------------------------
// M5 — the first run on a phone.
//
// Three things are pinned here, none of which can be seen without a real
// phone:
//
//   1. the start card in the words a phone uses — "Tap to enter", and one line
//      naming the three gestures;
//   2. the one-time gesture hint: it shows on the first visit, writes its
//      "seen" flag, and never shows again; it also goes away on its own after
//      about three seconds, or on the first touch;
//   3. the Read the CV button cannot end up under the stick or the touch
//      layer — it is in the start card, not in #touch, and the start card
//      paints above the touch layer.
//
// All DOM: the elements, window, localStorage and the timer are stubbed the
// same way test/floating-stick.test.js does it. Nothing here starts a browser.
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
/* The DOM stubs                                                       */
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
  innerWidth: 1280,
  innerHeight: 720,
  addEventListener(type, fn) {
    if (!winHandlers.has(type)) winHandlers.set(type, []);
    winHandlers.get(type).push(fn);
  },
  removeEventListener() {},
  // a phone: coarse pointer, so controls.js takes the touch path
  matchMedia: () => ({ matches: true }),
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
const { HINT_KEY, HINT_TEXT, HINT_MS } = await import("../src/ui/firstRunHint.js");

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

/** The gesture-hint element as index.html ships it: hidden, with the text. */
function hintElement() {
  const el = stubElement("gesture-hint");
  el.classList.add("hidden");
  return el;
}

/* a clock the hint's three seconds can be wound by hand */
function fakeClock() {
  let now = 0;
  let nextId = 1;
  const timers = new Map();
  const realSet = globalThis.setTimeout;
  const realClear = globalThis.clearTimeout;
  return {
    install() {
      globalThis.setTimeout = (fn, ms) => {
        const id = nextId++;
        timers.set(id, { fn, at: now + (ms || 0) });
        return id;
      };
      globalThis.clearTimeout = (id) => void timers.delete(id);
      return () => {
        globalThis.setTimeout = realSet;
        globalThis.clearTimeout = realClear;
      };
    },
    advance(ms) {
      now += ms;
      for (const [id, t] of [...timers]) {
        if (t.at <= now) {
          timers.delete(id);
          t.fn();
        }
      }
    },
    pending: () => timers.size,
  };
}

/**
 * A fresh page: every element stub is thrown away, so a listener registered by
 * one case's controls cannot fire in the next case's click — the start button
 * is one stub shared through getElementById, and two controls instances on it
 * would both run on the same click.
 */
function resetDom(hintEl) {
  elements.clear();
  selectors.clear();
  elements.set("gesture-hint", hintEl);
}

/* ------------------------------------------------------------------ */
/* 1. The hint text, once, in one place                                */
/* ------------------------------------------------------------------ */

test("the gesture hint names the three gestures", () => {
  assert.equal(HINT_TEXT, "left thumb moves · drag to look · E acts");
  assert.equal(HINT_TEXT.split("·").length, 3, "three gestures, one line");
  // the markup carries the same words, so the string inventory has them and a
  // change in one place cannot silently leave the other behind
  const inHtml = /id="gesture-hint"[^>]*>([^<]*)</.exec(html)?.[1]?.trim();
  assert.equal(inHtml, HINT_TEXT, "index.html and HINT_TEXT have drifted apart");
});

/* ------------------------------------------------------------------ */
/* 2. The start card on a phone                                        */
/* ------------------------------------------------------------------ */

test("on a phone the start card says Tap to enter and names the three gestures", () => {
  resetDom(hintElement());
  const c = makeControls();

  assert.equal(c.isTouch, true, "the stub is a phone");
  assert.equal(c.startBtn.textContent, "Tap to enter");

  const small = selectors.get(".start .small");
  assert.ok(small, "controls.js never looked up .start .small");
  assert.equal(small.textContent, HINT_TEXT);
  assert.match(small.textContent, /left thumb moves/i);
  assert.match(small.textContent, /drag to look/i);
  assert.match(small.textContent, /E acts/i);

  // "click in" is a mouse word: on a phone the line says tap
  const sub = selectors.get(".start .sub");
  assert.ok(sub, "controls.js never looked up .start .sub");
  assert.match(sub.textContent, /tap in/i);
  assert.ok(!/click/i.test(sub.textContent), `still a mouse word: ${sub.textContent}`);

  // the desktop key line is hidden, the touch layer is the one in use
  assert.equal(selectors.get(".hint").style.display, "none");
});

/* ------------------------------------------------------------------ */
/* 3. The hint shows once                                              */
/* ------------------------------------------------------------------ */

test("the first visit on a phone shows the hint and sets the seen flag", () => {
  store.clear();
  const hint = hintElement();
  resetDom(hint);

  const clock = fakeClock();
  const restore = clock.install();
  try {
    const c = makeControls();
    assert.equal(hint.classList.contains("hidden"), true, "the hint is hidden before the game starts");

    c.startBtn.click(); // Tap to enter

    assert.equal(hint.classList.contains("hidden"), false, "the first visit did not show the hint");
    assert.equal(c.gestureHint.isVisible(), true);
    assert.ok(store.has(HINT_KEY), `the seen flag was not written to ${HINT_KEY}`);
    assert.equal(store.get(HINT_KEY), "1");
    // its own key, not the settings blob: ui/settings.js rewrites that blob
    assert.ok(!store.has("p3d-settings"), "the hint flag leaked into the settings blob");
  } finally {
    restore();
  }
});

test("the second visit does not show the hint again", () => {
  // the flag the first visit left behind, and nothing else
  assert.equal(store.get(HINT_KEY), "1", "run after the first-visit case");
  const hint = hintElement();
  resetDom(hint);

  const clock = fakeClock();
  const restore = clock.install();
  try {
    const c = makeControls();
    c.startBtn.click();
    assert.equal(hint.classList.contains("hidden"), true, "the hint came back on a later visit");
    assert.equal(c.gestureHint.isVisible(), false);
    assert.equal(clock.pending(), 0, "a hidden hint should not arm a timer");
  } finally {
    restore();
  }
});

test("the hint goes away on its own after about three seconds", () => {
  store.clear();
  const hint = hintElement();
  resetDom(hint);
  assert.equal(HINT_MS, 3000);

  const clock = fakeClock();
  const restore = clock.install();
  try {
    const c = makeControls();
    c.startBtn.click();
    assert.equal(hint.classList.contains("hidden"), false);

    clock.advance(HINT_MS - 1);
    assert.equal(hint.classList.contains("hidden"), false, "the hint left before its three seconds");
    clock.advance(1);
    assert.equal(hint.classList.contains("hidden"), true, "the hint overstayed its three seconds");
    assert.equal(c.gestureHint.isVisible(), false);
  } finally {
    restore();
  }
});

test("the first touch puts the hint away early", () => {
  store.clear();
  const hint = hintElement();
  resetDom(hint);

  const clock = fakeClock();
  const restore = clock.install();
  try {
    const c = makeControls();
    c.startBtn.click();
    assert.equal(hint.classList.contains("hidden"), false);

    // a thumb lands on the scene
    canvas.dispatch("pointerdown", { pointerId: 7, clientX: 900, clientY: 400, target: canvas });

    assert.equal(hint.classList.contains("hidden"), true, "the first touch did not dismiss the hint");
    assert.equal(clock.pending(), 0, "the timer outlived the touch");
  } finally {
    restore();
  }
});

/* ------------------------------------------------------------------ */
/* 4. Read the CV is not under the stick or the touch layer            */
/* ------------------------------------------------------------------ */

/** The markup of the element with this id, opening tag to its closing tag. */
function blockOf(id) {
  const at = html.indexOf(`id="${id}"`);
  assert.ok(at > -1, `index.html has no id="${id}"`);
  const open = html.lastIndexOf("<", at);
  const name = /^<([a-zA-Z][\w:-]*)/.exec(html.slice(open))?.[1];
  assert.ok(name, `cannot read the tag for #${id}`);
  const re = new RegExp(`<(/?)${name}\\b(?:[^>]*)>`, "gi");
  re.lastIndex = open;
  let depth = 0;
  let m;
  while ((m = re.exec(html))) {
    if (m[1] === "/") {
      depth -= 1;
      if (depth === 0) return html.slice(open, re.lastIndex);
    } else if (!/\/\s*>$/.test(m[0])) {
      depth += 1;
    }
  }
  return html.slice(open);
}

/** Every rule in the stylesheet as { selector, media, decls }, at-rules included. */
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
        const decls = {};
        for (const part of inner.split(";")) {
          const at = part.indexOf(":");
          if (at === -1) continue;
          const prop = part.slice(0, at).trim().toLowerCase();
          const value = part.slice(at + 1).trim();
          if (prop) decls[prop] = value;
        }
        rules.push({ selector: prelude.replace(/\s+/g, " "), media, decls });
      }
      i = j;
    } else {
      if (ch !== "}") buf += ch;
      i++;
    }
  }
  return rules;
}

const rules = parseRules(css);
const ruleFor = (selector) => {
  const found = rules.filter((r) =>
    r.selector
      .split(",")
      .map((s) => s.trim())
      .includes(selector)
  );
  assert.ok(found.length > 0, `src/style.css has no rule for ${selector}`);
  return found[0];
};

test("the Read the CV button is not inside the touch layer's pointer area", () => {
  const start = blockOf("start");
  const touch = blockOf("touch");

  // the button is in the start card, and the start card is not in the touch
  // layer, so no stick, knob or action button can ever sit on top of it
  assert.match(start, /id="read-btn"/, "Read the CV is not in the start card");
  assert.ok(!touch.includes('id="read-btn"'), "Read the CV is inside the touch layer");
  assert.ok(!touch.includes('id="start"'), "the start card is inside the touch layer");

  // the touch layer takes no pointer input at all except on its own controls,
  // and it starts out display:none — it is only shown by startMobile()
  const layer = ruleFor(".touch").decls;
  assert.equal(layer["pointer-events"], "none", ".touch must not catch pointers itself");
  assert.match(
    /<div id="touch"[^>]*>/.exec(html)?.[0] ?? "",
    /class="[^"]*\bhidden\b/,
    "#touch must ship hidden, so it is not live under the start card"
  );
  const stick = ruleFor(".stick").decls;
  assert.equal(stick["pointer-events"], "auto", "the stick is the one thing that takes pointers");

  // and the card paints above the layer: 30 against 15
  const startZ = Number(ruleFor(".start").decls["z-index"]);
  const touchZ = Number(ruleFor(".touch").decls["z-index"]);
  assert.ok(Number.isFinite(startZ) && Number.isFinite(touchZ), "no z-index on .start / .touch");
  assert.ok(
    startZ > touchZ,
    `.start (z-index ${startZ}) must paint above .touch (z-index ${touchZ})`
  );

  // the card is full screen, so a tap on it never reaches the layer below
  assert.equal(ruleFor(".start").decls.inset, "0");
});

test("the gesture hint cannot cover a button either", () => {
  const touch = blockOf("touch");
  const hud = blockOf("hud");
  assert.ok(hud.includes('id="gesture-hint"'), "the hint is not in the HUD");
  assert.ok(!touch.includes('id="gesture-hint"'), "the hint is inside the touch layer");
  // it is painted, not pressed: no pointer input
  assert.equal(ruleFor(".gesture-hint").decls["pointer-events"], "none");
  // and it lives inside #hud, which takes no pointers either
  assert.equal(ruleFor("#hud").decls["pointer-events"], "none");
  // it ships hidden
  assert.match(
    /<div id="gesture-hint"[^>]*>/.exec(html)?.[0] ?? "",
    /class="[^"]*\bhidden\b/,
    "the hint must start hidden"
  );
});
