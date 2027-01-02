import test from "node:test";
import assert from "node:assert/strict";

// ---------------------------------------------------------------------------
// The accessibility settings panel plus the screenshot and reset buttons.
// Everything here is DOM: the elements, localStorage and location are stubbed
// before the module is imported, and the module only touches them when its
// factory runs.
// ---------------------------------------------------------------------------

function stubEl(id, extra = {}) {
  const handlers = new Map();
  const classes = new Set();
  return {
    id,
    textContent: "",
    value: "",
    checked: false,
    style: {},
    classes,
    addEventListener(type, fn) {
      if (!handlers.has(type)) handlers.set(type, []);
      handlers.get(type).push(fn);
    },
    dispatch(type) {
      for (const fn of handlers.get(type) || []) fn({ type });
    },
    ...extra,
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

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
};

const body = stubEl("body");
const sensEl = stubEl("set-sens");
const motionEl = stubEl("set-motion");
const bigEl = stubEl("set-big");
const floatingEl = stubEl("set-floating");
const shotBtn = stubEl("share-shot");
const resetBtn = stubEl("reset-progress");

const elements = new Map([
  ["set-sens", sensEl],
  ["set-motion", motionEl],
  ["set-big", bigEl],
  ["set-floating", floatingEl],
  ["share-shot", shotBtn],
  ["reset-progress", resetBtn],
]);

const created = [];
globalThis.document = {
  body,
  getElementById: (id) => elements.get(id) ?? null,
  createElement: (tag) => {
    const el = stubEl(tag);
    el.tag = tag;
    el.click = () => {
      el.clicked = true;
      created.push(el);
    };
    return el;
  },
};

const calls = { reload: 0 };
globalThis.location = { reload: () => void calls.reload++ };

const { createSettings } = await import("../src/ui/settings.js");

function build(over = {}) {
  const controls = { pointerSpeed: 1 };
  const shots = { rendered: 0, toDataURL: 0, cleared: 0 };
  const mod = createSettings({
    getControls: () => controls,
    composer: { render: () => void shots.rendered++ },
    canvas: { toDataURL: () => (shots.toDataURL++, "data:image/png;base64,AAAA") },
    clearSave: () => void shots.cleared++,
    ...over,
  });
  return { mod, controls, shots };
}

function clearStore() {
  store.clear();
  sensEl.value = "";
  motionEl.checked = false;
  bigEl.checked = false;
  floatingEl.checked = false;
}

test("the defaults are sens 1, motion on, big text off, floating stick on — and they reach the controls", () => {
  clearStore();
  const { mod, controls } = build();
  assert.deepEqual(mod.settings, {
    sens: 1,
    reduceMotion: false,
    bigText: false,
    floatingStick: true,
  });
  assert.equal(controls.pointerSpeed, 1);
  assert.equal(body.classList.contains("big-text"), false);
  assert.equal(sensEl.value, "1");
  assert.equal(motionEl.checked, false);
  assert.equal(bigEl.checked, false);
});

test("stored settings are read back on load", () => {
  clearStore();
  store.set("p3d-settings", JSON.stringify({ sens: 1.6, reduceMotion: true, bigText: true }));
  const { mod, controls } = build();
  assert.equal(mod.settings.sens, 1.6);
  assert.equal(mod.settings.reduceMotion, true);
  assert.equal(mod.settings.bigText, true);
  assert.equal(controls.pointerSpeed, 1.6);
  assert.equal(body.classList.contains("big-text"), true);
  assert.equal(sensEl.value, "1.6");
  assert.equal(motionEl.checked, true);
  assert.equal(bigEl.checked, true);
});

test("broken JSON in localStorage falls back to the defaults", () => {
  clearStore();
  store.set("p3d-settings", "{not json");
  const { mod } = build();
  assert.deepEqual(mod.settings, {
    sens: 1,
    reduceMotion: false,
    bigText: false,
    floatingStick: true,
  });
});

test("applySettings writes the settings back under p3d-settings", () => {
  clearStore();
  const { mod } = build();
  mod.settings.sens = 0.7;
  mod.applySettings();
  // reduceMotion is still the OS default (nobody touched the checkbox), so it
  // is not written to storage — flipping the OS switch later still applies
  assert.equal(
    store.get("p3d-settings"),
    JSON.stringify({ sens: 0.7, bigText: false, floatingStick: true })
  );
});

test("moving the sensitivity slider updates the pointer speed", () => {
  clearStore();
  const { mod, controls } = build();
  sensEl.value = "1.4";
  sensEl.dispatch("input");
  assert.equal(mod.settings.sens, 1.4);
  assert.equal(controls.pointerSpeed, 1.4);
  assert.equal(JSON.parse(store.get("p3d-settings")).sens, 1.4);
});

test("the two checkboxes toggle their setting and the big-text body class", () => {
  clearStore();
  const { mod } = build();
  bigEl.checked = true;
  bigEl.dispatch("change");
  assert.equal(mod.settings.bigText, true);
  assert.equal(body.classList.contains("big-text"), true);

  motionEl.checked = true;
  motionEl.dispatch("change");
  assert.equal(mod.settings.reduceMotion, true);

  bigEl.checked = false;
  bigEl.dispatch("change");
  assert.equal(body.classList.contains("big-text"), false);
});

test("the screenshot button renders a frame and clicks a download link", () => {
  clearStore();
  const { shots } = build();
  shotBtn.dispatch("click");
  assert.equal(shots.rendered, 1);
  assert.equal(shots.toDataURL, 1);
  const a = created[created.length - 1];
  assert.equal(a.tag, "a");
  assert.equal(a.download, "portfolio-3d.png");
  assert.equal(a.href, "data:image/png;base64,AAAA");
  assert.equal(a.clicked, true);
});

test("the reset button clears the save and reloads the page", () => {
  clearStore();
  const { shots } = build();
  const before = calls.reload;
  resetBtn.dispatch("click");
  assert.ok(shots.cleared > 0, "the save store was asked to clear");
  assert.ok(calls.reload > before, "the page was asked to reload");
});

test("missing elements do not throw — the panel just does less", () => {
  clearStore();
  const saved = new Map(elements);
  elements.clear();
  try {
    const { mod } = build();
    assert.equal(mod.sensEl, null);
    assert.equal(mod.motionEl, null);
    assert.equal(mod.bigEl, null);
    mod.applySettings();
    assert.equal(mod.settings.sens, 1);
  } finally {
    for (const [k, v] of saved) elements.set(k, v);
  }
});
