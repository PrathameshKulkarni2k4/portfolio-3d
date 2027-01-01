// ---------------------------------------------------------------------------
// Read mode: the text-first recruiter view. It must show the same content the
// ruins show — the name, the email and the project lines come from the shared
// data, never from copy retyped in the overlay.
//
// The DOM is stubbed the same way test/notes.test.js does it.
// ---------------------------------------------------------------------------

import test from "node:test";
import assert from "node:assert/strict";

const elements = new Map();
function element(id) {
  if (!elements.has(id)) {
    elements.set(id, {
      id,
      textContent: "",
      innerHTML: "",
      scrollTop: 0,
      classes: new Set(),
      classList: {
        add(c) {
          elements.get(id).classes.add(c);
        },
        remove(c) {
          elements.get(id).classes.delete(c);
        },
        contains(c) {
          return elements.get(id).classes.has(c);
        },
        toggle(c, force) {
          const on = force === undefined ? !elements.get(id).classes.has(c) : !!force;
          if (on) elements.get(id).classes.add(c);
          else elements.get(id).classes.delete(c);
          return on;
        },
      },
      listeners: {},
      addEventListener(type, fn) {
        (this.listeners[type] ||= []).push(fn);
      },
    });
  }
  return elements.get(id);
}

const bodyClasses = new Set();
globalThis.document = {
  getElementById: (id) => element(id),
  body: {
    classList: {
      add: (c) => bodyClasses.add(c),
      remove: (c) => bodyClasses.delete(c),
      contains: (c) => bodyClasses.has(c),
    },
  },
};
globalThis.window = {
  location: { search: "" },
  print: () => {},
  addEventListener: () => {},
};

const { EMAIL, STATIONS } = await import("../src/config.js");
const { NOTES } = await import("../src/content.js");
const { NOTES: NOTES_VIA_NOTES_JS } = await import("../src/world/notes.js");
const {
  PROFILE,
  buildReadModel,
  readModeHtml,
  initReadMode,
  setReadMode,
  isReadModeOpen,
} = await import("../src/ui/readMode.js");

test("the notes are one shared array, exported from content.js and notes.js", () => {
  assert.equal(NOTES.length, 8);
  assert.equal(NOTES_VIA_NOTES_JS, NOTES, "notes.js must re-export the same array");
});

test("the read model carries the name, role, employer, city, education and email", () => {
  const model = buildReadModel();
  assert.equal(model.name, "Prathamesh Kulkarni");
  assert.equal(model.role, PROFILE.role);
  assert.equal(model.employer, "Xperate, Pune");
  assert.match(model.employerNote, /Dec 2025/);
  assert.match(model.employerNote, /Apr 2026/);
  assert.equal(model.city, "PCMC, Pune");
  assert.match(model.education, /B\.Tech CSE/);
  assert.match(model.education, /DKTE/);
  assert.equal(model.email, EMAIL);
});

test("the About station panel and the Read mode profile give the same job title", () => {
  // one fact, two front doors: the panel the game renders and the profile the
  // Read mode prints must not drift apart ("Software Developer" vs "Engineer")
  const about = STATIONS.find((s) => s.id === "about");
  assert.ok(about, "no About station");
  const lead = /<p class="lead">([\s\S]*?)<\/p>/.exec(about.html)?.[1] ?? "";
  assert.ok(lead, "the About panel has no lead line");
  assert.ok(
    lead.startsWith(`${PROFILE.role} at ${PROFILE.employer}`),
    `About panel says "${lead.trim()}", the Read mode profile says "${PROFILE.role} at ${PROFILE.employer}"`
  );
});

test("three project lines come from the shared notes, verbatim", () => {
  const model = buildReadModel();
  assert.equal(model.projects.length, 3);
  for (const p of model.projects) {
    const note = NOTES.find((n) => n.title === p.title);
    assert.ok(note, `${p.title} is not one of the shared notes`);
    assert.equal(p.line, note.text, `${p.title} line was retyped instead of read`);
  }
  assert.deepEqual(
    model.projects.map((p) => p.title),
    ["TiffinSplit", "RoomBuddy", "DigiPanchayat"]
  );
});

test("the remaining notes and the station links are carried over too", () => {
  const model = buildReadModel();
  assert.equal(model.projects.length + model.more.length, NOTES.length);
  for (const m of model.more) {
    const note = NOTES.find((n) => n.title === m.title);
    assert.equal(m.line, note.text);
  }
  // the summary and the "open to" line are read out of the station panels
  assert.match(model.summary, /Xperate/);
  assert.match(model.openTo, /full-stack/i);
  // TiffinSplit and RoomBuddy link to the same URLs the Projects station uses
  const projectsStation = STATIONS.find((s) => s.id === "projects").html;
  for (const p of model.projects) {
    if (p.href) assert.ok(projectsStation.includes(p.href), `${p.href} is not in the station`);
  }
  assert.ok(model.projects.some((p) => p.href.includes("tiffinsplit")));
});

test("the rendered overlay HTML has the name, the email and every project line", () => {
  const model = buildReadModel();
  const html = readModeHtml(model);
  assert.ok(html.includes("Prathamesh Kulkarni"), "name missing from the overlay");
  assert.ok(html.includes(EMAIL), "email missing from the overlay");
  assert.ok(html.includes(`mailto:${EMAIL}`), "email is not a mailto link");
  for (const p of model.projects) {
    assert.ok(html.includes(p.title), `${p.title} missing from the overlay`);
    assert.ok(html.includes(p.line), `${p.title}'s line missing from the overlay`);
  }
  assert.ok(html.includes("Print") === false, "the print button belongs in index.html, not the body");
  assert.ok(html.includes("<h2>Contact</h2>"));
});

test("initReadMode fills the overlay, the Read button opens it and Play closes it", () => {
  initReadMode();

  const body = element("read-body");
  assert.ok(body.innerHTML.includes("Prathamesh Kulkarni"));
  assert.ok(body.innerHTML.includes(EMAIL));

  // the overlay starts hidden (index.html ships it with class="hidden")
  element("read-mode").classes.add("hidden");
  assert.equal(isReadModeOpen(), false);

  element("read-btn").listeners.click[0]();
  assert.equal(isReadModeOpen(), true, "the Read button did not open the overlay");
  assert.equal(bodyClasses.has("reading"), true);

  element("read-play").listeners.click[0]();
  assert.equal(isReadModeOpen(), false, "the Play button did not close the overlay");
  assert.equal(bodyClasses.has("reading"), false);

  // and it can be driven directly, which is what ?read does
  setReadMode(true);
  assert.equal(isReadModeOpen(), true);
  setReadMode(false);
  assert.equal(isReadModeOpen(), false);
});

test("the print button calls window.print()", () => {
  let printed = 0;
  globalThis.window.print = () => {
    printed += 1;
  };
  element("read-print").listeners.click[0]();
  assert.equal(printed, 1, "the print button did not call window.print()");
});
