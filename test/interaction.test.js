import test from "node:test";
import assert from "node:assert/strict";

// ---------------------------------------------------------------------------
// Interaction is pure DOM plus the hooks it is handed: the station panels, the
// prompt element and what the interact key does. A stub document is enough.
// ---------------------------------------------------------------------------

function stubElement(id) {
  const handlers = new Map();
  const classes = new Set();
  const props = {};
  return {
    id,
    textContent: "",
    innerHTML: "",
    classes,
    props,
    style: {
      setProperty: (k, v) => {
        props[k] = v;
      },
      getPropertyValue: (k) => props[k],
    },
    addEventListener(type, fn) {
      if (!handlers.has(type)) handlers.set(type, []);
      handlers.get(type).push(fn);
    },
    click() {
      for (const fn of handlers.get("click") || []) fn({ type: "click" });
    },
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
    },
  };
}

const elements = new Map();
globalThis.document = {
  getElementById: (id) => {
    if (!elements.has(id)) elements.set(id, stubElement(id));
    return elements.get(id);
  },
};

const { createInteraction } = await import("../src/ui/interaction.js");
const { createState } = await import("../src/game/state.js");
const { STATIONS } = await import("../src/config.js");

const about = STATIONS[0];
const projects = STATIONS[1];

function makeInteraction(overrides = {}) {
  const state = createState();
  const calls = {
    panel: 0,
    unlock: 0,
    lock: 0,
    clips: [],
    enterCar: 0,
    exitCar: 0,
  };
  const guide = { st: about, awake: false, name: about.guide };
  const car = {
    enterCar: () => void calls.enterCar++,
    exitCar: () => void calls.exitCar++,
  };
  const startEl = stubElement("start");

  const mod = createInteraction({
    state,
    sfx: { panel: () => void calls.panel++ },
    car,
    guides: [guide],
    setGuideClip: (g, clip) => void calls.clips.push([g.st, clip]),
    getControls: () => ({
      unlock: () => void calls.unlock++,
      lock: () => void calls.lock++,
    }),
    getStartEl: () => startEl,
    getMobileActive: () => false,
    ...overrides,
  });

  return { mod, state, calls, guide, startEl, car };
}

test.beforeEach(() => {
  elements.clear();
});

/* ------------------------------------------------------------------ */
/* the panel                                                           */
/* ------------------------------------------------------------------ */

test("openPanel fills the panel in from the station and hides the prompt", () => {
  const { mod, calls, guide } = makeInteraction();

  assert.equal(mod.isPanelOpen(), false);
  mod.openPanel(about);

  assert.equal(mod.isPanelOpen(), true);
  assert.equal(element("panel").classList.contains("hidden"), false);
  assert.equal(element("panel-title").textContent, "About");
  assert.equal(element("panel-guide").textContent, "The Chronicler");
  assert.equal(element("panel-emblem").textContent, "A", "the emblem is the first letter of the label");
  assert.equal(element("panel-body").innerHTML, about.html);
  assert.equal(
    element("panel").props["--accent"],
    "#38bdf8",
    "the panel accent should be the station colour as a hex string"
  );
  assert.equal(element("prompt").classList.contains("hidden"), true, "the prompt stayed up");
  assert.equal(calls.panel, 1);
  assert.equal(calls.unlock, 1, "opening a panel should release the pointer");

  // the guardian behind the station wakes up and waves
  assert.equal(guide.awake, true);
  assert.deepEqual(calls.clips, [[about, "Wave"]]);
  assert.equal(mod.getActiveGuide(), guide);
});

test("a station colour with leading zeroes still pads out to six digits", () => {
  const { mod } = makeInteraction();
  mod.openPanel({ id: "x", label: "X", color: 0x0a0b0c, html: "<p>x</p>" });
  assert.equal(element("panel").props["--accent"], "#0a0b0c");
});

test("a station with no guardian opens the panel without touching a guide", () => {
  const { mod, calls } = makeInteraction();
  const bare = { id: "bare", label: "Bare", color: 0x123456, html: "<p>bare</p>" };

  mod.openPanel(about); // wakes the guardian, so the next open has to clear it
  mod.closePanel();
  calls.clips.length = 0;

  mod.openPanel(bare);
  assert.equal(element("panel-guide").textContent, "", "the previous guardian's name stuck");
  assert.equal(element("panel-title").textContent, "Bare");
  assert.equal(element("panel-emblem").textContent, "B");
  assert.equal(mod.getActiveGuide(), null);
  assert.deepEqual(calls.clips, [], "a guide was animated for a station that has none");
});

test("a station with its own guardian wakes that one", () => {
  const { mod } = makeInteraction();
  const architect = { st: projects, awake: false };
  const { mod: m2 } = makeInteraction({ guides: [architect] });
  m2.openPanel(projects);
  assert.equal(architect.awake, true);
  assert.equal(element("panel-guide").textContent, "The Architect");
  assert.equal(mod.isPanelOpen(), false, "each module keeps its own panel state");
});

test("closePanel puts the panel away, puts the guardian back to sleep and re-locks", () => {
  const { mod, calls, guide, startEl } = makeInteraction();
  mod.openPanel(about);
  mod.closePanel();

  assert.equal(mod.isPanelOpen(), false);
  assert.equal(element("panel").classList.contains("hidden"), true);
  assert.equal(calls.panel, 2, "opening and closing should both click");
  assert.equal(guide.awake, false);
  assert.deepEqual(calls.clips, [
    [about, "Wave"],
    [about, "Idle"],
  ]);
  assert.equal(mod.getActiveGuide(), null);
  assert.equal(startEl.classList.contains("hidden"), true);
  assert.equal(calls.lock, 1, "closing a panel should take the pointer back");
  assert.equal(calls.unlock, 1);
});

test("closing a panel that is not open does nothing", () => {
  const { mod, calls } = makeInteraction();
  mod.closePanel();
  mod.closePanel();
  assert.equal(calls.panel, 0);
  assert.equal(calls.lock, 0);
  assert.equal(element("panel").classList.contains("hidden"), false, "the panel was touched");
});

test("closing a panel on a phone does not ask for the pointer", () => {
  const { mod, calls } = makeInteraction({ getMobileActive: () => true });
  mod.openPanel(about);
  mod.closePanel();
  assert.equal(mod.isPanelOpen(), false);
  assert.equal(calls.lock, 0, "a touch device should not be locked to the pointer");
});

test("the panel's close button closes the panel", () => {
  const { mod, calls } = makeInteraction();
  mod.openPanel(about);
  element("panel-close").click();
  assert.equal(mod.isPanelOpen(), false);
  assert.equal(element("panel").classList.contains("hidden"), true);
  assert.equal(calls.lock, 1);
});

/* ------------------------------------------------------------------ */
/* the interact key                                                    */
/* ------------------------------------------------------------------ */

test("tryInteract opens the station you are standing at", () => {
  const { mod, state } = makeInteraction();
  state.nearStation = about;

  mod.tryInteract();
  assert.equal(mod.isPanelOpen(), true);
  assert.equal(element("panel-title").textContent, "About");
});

test("tryInteract closes an open panel instead of opening another", () => {
  const { mod, state, calls } = makeInteraction();
  state.nearStation = about;
  mod.tryInteract();
  assert.equal(mod.isPanelOpen(), true);

  mod.tryInteract();
  assert.equal(mod.isPanelOpen(), false);
  assert.equal(calls.panel, 2);
  assert.equal(calls.enterCar, 0, "the car was driven while a panel was open");
  assert.equal(calls.exitCar, 0);
});

test("tryInteract leaves the car when you are driving", () => {
  const { mod, state, calls } = makeInteraction();
  state.driving = true;
  state.nearStation = about; // a station you are driving past must not open

  mod.tryInteract();
  assert.equal(calls.exitCar, 1);
  assert.equal(mod.isPanelOpen(), false);
  assert.equal(calls.panel, 0);
});

test("tryInteract gets into the car when you are standing next to it", () => {
  const { mod, state, calls } = makeInteraction();
  state.nearCar = true;
  state.nearStation = about;

  mod.tryInteract();
  assert.equal(calls.enterCar, 1);
  assert.equal(mod.isPanelOpen(), false, "the station panel should lose to the car");
});

test("tryInteract does nothing out in the plaza", () => {
  const { mod, calls } = makeInteraction();
  mod.tryInteract();
  assert.equal(mod.isPanelOpen(), false);
  assert.equal(calls.panel, 0);
  assert.equal(calls.enterCar, 0);
  assert.equal(calls.exitCar, 0);
  assert.equal(element("panel").classList.contains("hidden"), false);
});

test("the module exposes the prompt element the loop writes to", () => {
  const { mod } = makeInteraction();
  assert.equal(mod.promptEl, element("prompt"));
  assert.equal(typeof mod.openPanel, "function");
  assert.equal(typeof mod.closePanel, "function");
  assert.equal(typeof mod.tryInteract, "function");
});

function element(id) {
  return document.getElementById(id);
}
