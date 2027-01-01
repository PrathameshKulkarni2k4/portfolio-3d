import test from "node:test";
import assert from "node:assert/strict";

// ---------------------------------------------------------------------------
// The save file: one versioned JSON blob in localStorage. Node has no
// localStorage, so the store is handed a plain map — the parse, the version
// check and the defaults all run for real.
// ---------------------------------------------------------------------------

const { createSave, parseSave, freshSave, SAVE_KEY, SAVE_VERSION } = await import(
  "../src/game/save.js"
);

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    clear: () => map.clear(),
  };
}

const blob = (fields = {}) =>
  JSON.stringify({
    version: SAVE_VERSION,
    stones: [],
    notes: [],
    lamps: [],
    best: 0,
    ...fields,
  });

test("a fresh profile starts clean", () => {
  const storage = fakeStorage();
  const save = createSave({ storage });

  assert.equal(save.key, SAVE_KEY);
  assert.equal(save.version, SAVE_VERSION);
  assert.deepEqual(save.data, freshSave());
  assert.deepEqual(save.data, { version: SAVE_VERSION, stones: [], notes: [], lamps: [], best: 0 });
  assert.equal(storage.map.size, 0, "a fresh profile wrote something to storage");
});

test("a save round trips: what is written is what is read back", () => {
  const storage = fakeStorage();
  const first = createSave({ storage });

  first.patch({
    stones: [true, true, false, false, false, false],
    notes: [true, false, true, false, false, false, false, false],
    lamps: [{ x: 6, z: 8 }],
    best: 3800,
  });

  // the blob that landed in storage carries the version
  const raw = JSON.parse(storage.getItem(SAVE_KEY));
  assert.equal(raw.version, SAVE_VERSION);
  assert.equal(raw.best, 3800);

  // a second boot reads the same storage back
  const second = createSave({ storage });
  assert.deepEqual(second.data.stones, [true, true, false, false, false, false]);
  assert.deepEqual(second.data.notes, [true, false, true, false, false, false, false, false]);
  assert.deepEqual(second.data.lamps, [{ x: 6, z: 8 }]);
  assert.equal(second.data.best, 3800);
  assert.equal(second.data.version, SAVE_VERSION);
});

test("patch keeps the version and merges rather than replacing", () => {
  const storage = fakeStorage();
  const save = createSave({ storage });
  save.patch({ notes: [true] });
  save.patch({ best: 1234 });

  assert.equal(save.data.version, SAVE_VERSION);
  assert.deepEqual(save.data.notes, [true], "the second write dropped the notes");
  assert.equal(save.data.best, 1234);
  assert.deepEqual(JSON.parse(storage.getItem(SAVE_KEY)).notes, [true]);
});

test("corrupt JSON falls back to defaults instead of throwing", () => {
  for (const bad of ["{not json", "", "null", "[]", '"a string"', "42", "{\"version\":2,"]) {
    const storage = fakeStorage({ [SAVE_KEY]: bad });
    let save;
    assert.doesNotThrow(() => {
      save = createSave({ storage });
    }, `a save of ${JSON.stringify(bad)} threw`);
    assert.deepEqual(save.data, freshSave(), `${JSON.stringify(bad)} did not fall back`);
  }
});

test("a save from another version is ignored, not migrated", () => {
  // the v1 shape this build used to write: taken/notes/best, no version
  const old = fakeStorage({
    [SAVE_KEY]: JSON.stringify({ taken: [true, true], notes: [true], best: 5000 }),
  });
  assert.deepEqual(createSave({ storage: old }).data, freshSave());

  // and a version we have never written
  const future = fakeStorage({ [SAVE_KEY]: blob({ version: 99, best: 999 }) });
  assert.deepEqual(createSave({ storage: future }).data, freshSave());
});

test("fields of the wrong type are dropped, not trusted", () => {
  const storage = fakeStorage({
    [SAVE_KEY]: JSON.stringify({
      version: SAVE_VERSION,
      stones: "nope",
      notes: [true, 1, "yes", null, false],
      lamps: [{ x: 1, z: 2 }, { x: "a", z: 2 }, null, { x: 3 }, "x"],
      best: "abc",
    }),
  });
  const save = createSave({ storage });

  assert.deepEqual(save.data.stones, [], "a non-array stone list was kept");
  assert.deepEqual(save.data.notes, [true, false, false, false, false], "only strict booleans count");
  assert.deepEqual(save.data.lamps, [{ x: 1, z: 2 }], "a lamp without finite coordinates was kept");
  assert.equal(save.data.best, 0, "a non-numeric best time was kept");

  // a negative or infinite best time is not a best time either
  assert.equal(parseSave(blob({ best: -5 })).best, 0);
  assert.equal(parseSave(blob({ best: Infinity })).best, 0);
});

test("a save with too many entries is capped, not built", () => {
  const lamps = Array.from({ length: 500 }, (_, i) => ({ x: i, z: i }));
  const save = parseSave(blob({ lamps, stones: new Array(500).fill(true) }));
  assert.ok(save.lamps.length <= 16, `kept ${save.lamps.length} lamps`);
  assert.ok(save.stones.length <= 64, `kept ${save.stones.length} stones`);
});

test("a blocked localStorage neither crashes the boot nor the save", () => {
  const blocked = {
    getItem: () => {
      throw new Error("storage is blocked");
    },
    setItem: () => {
      throw new Error("storage is blocked");
    },
    removeItem: () => {
      throw new Error("storage is blocked");
    },
  };

  let save;
  assert.doesNotThrow(() => {
    save = createSave({ storage: blocked });
  });
  assert.deepEqual(save.data, freshSave());
  assert.doesNotThrow(() => save.patch({ notes: [true] }));
  assert.deepEqual(save.data.notes, [true], "the run carries on unsaved");
  assert.doesNotThrow(() => save.clear());
});

test("clear wipes the save and the keys older builds left behind", () => {
  const storage = fakeStorage({
    [SAVE_KEY]: blob({ notes: [true], best: 2000 }),
    "p3d-save-v1": '{"taken":[true]}',
    "p3d-best": "2000",
    "p3d-ghost": '{"frames":[]}',
    "p3d-settings": '{"sens":1}',
  });
  const save = createSave({ storage });
  assert.deepEqual(save.data.notes, [true]);

  save.clear();

  assert.deepEqual(save.data, freshSave());
  assert.equal(storage.getItem(SAVE_KEY), null, "the save survived a clear");
  assert.equal(storage.getItem("p3d-save-v1"), null, "the old v1 save survived a clear");
  assert.equal(storage.getItem("p3d-best"), null, "the old best time survived a clear");
  assert.equal(storage.getItem("p3d-ghost"), null, "the ghost run survived a clear");
  assert.ok(storage.getItem("p3d-settings"), "clear wiped the accessibility settings");
});

test("reload picks up a save another tab wrote", () => {
  const storage = fakeStorage();
  const save = createSave({ storage });
  assert.deepEqual(save.data.notes, []);

  storage.setItem(SAVE_KEY, blob({ notes: [true, true] }));
  assert.deepEqual(save.data.notes, [], "the store re-read storage on its own");

  save.reload();
  assert.deepEqual(save.data.notes, [true, true]);
});
