import test from "node:test";
import assert from "node:assert/strict";
import {
  REPLAY_VERSION,
  MAX_FRAMES,
  MAX_URL_CHARS,
  KEY_CODES,
  maskOf,
  keysOf,
  encodeRun,
  decodeRun,
  createReplay,
  seededRandom,
} from "../src/game/replay.js";

// ---------------------------------------------------------------------------
// The replay core, in plain Node: a run is a seed plus a change-only input
// log, and the log is the only thing that has to survive the round trip.
// ---------------------------------------------------------------------------

// a small run, valid by construction
function sampleRun(log) {
  return {
    v: REPLAY_VERSION,
    seed: 12345,
    log: log || [
      [0, 0, 0, 0],
      [10, 1, 90, -2.5],
      [25, 3, 90, -2.5],
    ],
  };
}

test("a run survives the encode/decode round trip", () => {
  const run = sampleRun();
  const str = encodeRun(run);
  assert.deepEqual(decodeRun(str), run);
});

test("the run string is base64url: no +, / or = in it", () => {
  const str = encodeRun(sampleRun());
  assert.equal(/[+/=]/.test(str), false, `found padding or a non-url character in ${str}`);
  assert.match(str, /^[A-Za-z0-9_-]+$/);
});

test("decodeRun rejects garbage with null, and never throws", () => {
  const bad = [
    "",
    "not-json",
    "!!!not base64!!!",
    null,
    undefined,
    42,
    [],
    { v: 2, seed: 1, log: [] },
    { seed: 1, log: [] },
    { v: 1, seed: -1, log: [] },
    { v: 1, seed: 1.5, log: [] },
    { v: 1, seed: 1, log: "nope" },
    { v: 1, seed: 1, log: [[0, 1, 2]] },
    { v: 1, seed: 1, log: [[0, 1, 2, 3, 4]] },
    { v: 1, seed: 1, log: [[5, 1, 0, 0], [5, 1, 0, 0]] },
    { v: 1, seed: 1, log: [[10, 1, 0, 0], [5, 1, 0, 0]] },
    { v: 1, seed: 1, log: [[0, 1, NaN, 0]] },
    { v: 1, seed: 1, log: [[0, 1, Infinity, 0]] },
    { v: 1, seed: 1, log: [["0", 1, 0, 0]] },
  ];
  for (const input of bad) {
    let out;
    assert.doesNotThrow(() => {
      out = decodeRun(input);
    }, `decodeRun threw on ${JSON.stringify(input)}`);
    assert.equal(out, null, `decodeRun accepted ${JSON.stringify(input)}`);
  }
});

test("decodeRun takes a full URL with #run=... and a bare run string", () => {
  const run = sampleRun();
  const str = encodeRun(run);
  const url = `https://prathameshkulkarni2k4.github.io/portfolio-3d/#run=${str}`;
  assert.deepEqual(decodeRun(url), run);
  assert.deepEqual(decodeRun(`#run=${str}`), run);
  assert.deepEqual(decodeRun(str), run);
});

test("decodeRun rejects an over-long string and a log past the frame cap", () => {
  assert.equal(decodeRun("A".repeat(MAX_URL_CHARS + 1)), null);
  const log = [];
  for (let i = 0; i <= MAX_FRAMES; i++) log.push([i, 0, 0, 0]);
  assert.equal(decodeRun({ v: 1, seed: 0, log }), null);
});

test("recording the same input for 10 frames stores one keyframe", () => {
  const replay = createReplay({}, {});
  replay.start(7);
  for (let i = 0; i < 10; i++) replay.recordFrame(i, { keys: 0, yaw: 0, pitch: 0 });
  assert.equal(replay.toRun().log.length, 1);
  assert.equal(replay.frames, 10);
  assert.equal(replay.mode, "record");
  assert.equal(replay.seed, 7);
});

test("a change stores a second keyframe, and frames keeps counting", () => {
  const replay = createReplay({}, {});
  replay.start(1);
  for (let i = 0; i < 5; i++) replay.recordFrame(i, { keys: 0, yaw: 0, pitch: 0 });
  for (let i = 5; i < 8; i++) replay.recordFrame(i, { keys: maskOf(["KeyW"]), yaw: 0.5, pitch: 0 });
  const log = replay.toRun().log;
  assert.equal(log.length, 2);
  assert.equal(log[1][0], 5);
  assert.equal(log[1][1], maskOf(["KeyW"]));
  assert.equal(replay.frames, 8);
});

test("a look change alone is a change, a hair below the rounding is not", () => {
  const replay = createReplay({}, {});
  replay.start(1);
  replay.recordFrame(0, { keys: 0, yaw: 0.001, pitch: 0 });
  replay.recordFrame(1, { keys: 0, yaw: 0.002, pitch: 0 }); // same to 0.01 rad
  assert.equal(replay.toRun().log.length, 1);
  replay.recordFrame(2, { keys: 0, yaw: 0.05, pitch: 0 });
  assert.equal(replay.toRun().log.length, 2);
});

test("inputAt: nothing before the first keyframe, and nothing with no log", () => {
  const replay = createReplay({}, {});
  assert.equal(replay.inputAt(0), null);
  replay.start(1);
  replay.recordFrame(10, { keys: 1, yaw: 0, pitch: 0 });
  assert.equal(replay.inputAt(0), null);
  assert.equal(replay.inputAt(9), null);
});

test("inputAt holds a keyframe exactly, between keyframes, and after the last", () => {
  const replay = createReplay({}, {});
  replay.start(1);
  replay.recordFrame(10, { keys: 1, yaw: 0.25, pitch: -0.5 });
  replay.recordFrame(20, { keys: 2, yaw: 1, pitch: 0 });

  const atKey = replay.inputAt(10);
  assert.equal(atKey.keys, 1);
  // a hundredth of a radian is the finest the log keeps
  assert.ok(Math.abs(atKey.yaw - 0.25) < 0.01);
  assert.ok(Math.abs(atKey.pitch + 0.5) < 0.01);

  assert.deepEqual(replay.inputAt(15), replay.inputAt(10));
  assert.deepEqual(replay.inputAt(19), replay.inputAt(10));
  assert.equal(replay.inputAt(20).keys, 2);
  assert.equal(replay.inputAt(5000).keys, 2);
});

test("inputAt binary-searches a long log and finds the last frame <= the step", () => {
  const replay = createReplay({}, {});
  replay.start(1);
  for (let i = 0; i < 2000; i++) replay.recordFrame(i * 3, { keys: i, yaw: 0, pitch: 0 });
  const log = replay.toRun().log;
  assert.equal(log.length, 2000);
  assert.equal(replay.inputAt(0).keys, 0);
  assert.equal(replay.inputAt(3 * 1234).keys, 1234);
  assert.equal(replay.inputAt(3 * 1234 + 2).keys, 1234);
  assert.equal(replay.inputAt(3 * 1999 + 50).keys, 1999);
});

test("maskOf and keysOf round-trip every key code, and ignore unknown ones", () => {
  for (const code of KEY_CODES) {
    const mask = maskOf([code]);
    assert.deepEqual(keysOf(mask), [code], `round trip failed for ${code}`);
  }
  assert.equal(maskOf(["NotAKey", "KeyW"]), maskOf(["KeyW"]));
  assert.equal(maskOf(["NotAKey"]), 0);
  assert.deepEqual(keysOf(0), []);
  // a Set works as well as an array
  assert.equal(maskOf(new Set(["KeyW", "Space"])), maskOf(["KeyW", "Space"]));
  // every code set at once
  assert.deepEqual(keysOf(maskOf(KEY_CODES)), [...KEY_CODES]);
});

test("start() clears a previous log and puts the frame count back to zero", () => {
  const replay = createReplay({}, {});
  replay.start(3);
  replay.recordFrame(0, { keys: 1, yaw: 0, pitch: 0 });
  replay.recordFrame(4, { keys: 2, yaw: 0, pitch: 0 });
  assert.ok(replay.frames > 0);

  replay.start(9);
  assert.equal(replay.frames, 0);
  assert.deepEqual(replay.toRun().log, []);
  assert.equal(replay.seed, 9);
  assert.equal(replay.mode, "record");
});

test("recordFrame past the MAX_FRAMES cap does not grow the log", () => {
  const replay = createReplay({}, {});
  replay.start(1);
  replay.recordFrame(MAX_FRAMES - 1, { keys: 1, yaw: 0, pitch: 0 });
  const before = replay.toRun().log.length;
  replay.recordFrame(MAX_FRAMES, { keys: 2, yaw: 0, pitch: 0 });
  replay.recordFrame(MAX_FRAMES + 5000, { keys: 3, yaw: 0, pitch: 0 });
  assert.equal(replay.toRun().log.length, before);
  assert.equal(replay.frames, MAX_FRAMES);
});

test("recordFrame does nothing unless the recorder is running", () => {
  const replay = createReplay({}, {});
  replay.recordFrame(0, { keys: 1, yaw: 0, pitch: 0 });
  assert.equal(replay.frames, 0);
  assert.deepEqual(replay.toRun().log, []);
  replay.start(1);
  replay.recordFrame(0, { keys: 1, yaw: 0, pitch: 0 });
  replay.stop();
  replay.recordFrame(1, { keys: 2, yaw: 0, pitch: 0 });
  assert.equal(replay.mode, "live");
  assert.equal(replay.toRun().log.length, 1);
});

test("toUrl puts the run in the hash, on a given base or the page's own", () => {
  const replay = createReplay({}, {});
  replay.start(5);
  replay.recordFrame(0, { keys: maskOf(["KeyW"]), yaw: 0, pitch: 0 });
  const url = replay.toUrl("https://example.test/");
  assert.ok(url.startsWith("https://example.test/#run="));
  assert.deepEqual(decodeRun(url), replay.toRun());
  // no location in Node, so the default base is empty
  assert.equal(replay.toUrl(), `#run=${encodeRun(replay.toRun())}`);
});

test("load() takes a run, a string or a URL and replays it identically", () => {
  const source = createReplay({}, {});
  source.start(42);
  source.recordFrame(0, { keys: 0, yaw: 0, pitch: 0 });
  source.recordFrame(7, { keys: maskOf(["KeyW", "Space"]), yaw: 0.5, pitch: -0.25 });
  source.recordFrame(30, { keys: 0, yaw: 1, pitch: 0 });

  for (const input of [source.toRun(), encodeRun(source.toRun()), source.toUrl("https://x.test/")]) {
    const target = createReplay({}, {});
    assert.equal(target.load(input), true);
    assert.equal(target.mode, "replay");
    assert.equal(target.isReplaying(), true);
    assert.equal(target.seed, 42);
    for (const step of [0, 6, 7, 29, 30, 900]) {
      assert.deepEqual(target.inputAt(step), source.inputAt(step), `step ${step} differs`);
    }
    assert.deepEqual(target.toRun(), source.toRun());
  }
});

test("load() rejects garbage and leaves mode, seed and log untouched", () => {
  const replay = createReplay({}, {});
  replay.start(11);
  replay.recordFrame(0, { keys: 1, yaw: 0, pitch: 0 });
  const before = replay.toRun();

  for (const junk of ["", "nonsense", "#run=%%%%", "A".repeat(MAX_URL_CHARS + 5), { v: 9 }]) {
    assert.equal(replay.load(junk), false, `load accepted ${JSON.stringify(junk)}`);
  }
  assert.equal(replay.mode, "record");
  assert.equal(replay.seed, 11);
  assert.deepEqual(replay.toRun(), before);
});

test("stop() ends a recording but a replay stays a replay", () => {
  const replay = createReplay({}, {});
  replay.start(1);
  replay.stop();
  assert.equal(replay.mode, "live");
  assert.equal(replay.isReplaying(), false);

  replay.load(sampleRun());
  assert.equal(replay.isReplaying(), true);
  replay.stop();
  assert.equal(replay.mode, "replay");
  assert.equal(replay.isReplaying(), true);
});

test("the run object is a copy, so editing it cannot reach into the recorder", () => {
  const replay = createReplay({}, {});
  replay.start(1);
  replay.recordFrame(0, { keys: 1, yaw: 0, pitch: 0 });
  const run = replay.toRun();
  run.log.push([99, 0, 0, 0]);
  run.log[0][1] = 99;
  assert.equal(replay.toRun().log.length, 1);
  assert.equal(replay.toRun().log[0][1], 1);
  assert.equal(replay.inputAt(0).keys, 1);
});

test("yaw and pitch travel as degrees, two decimals, and come back as radians", () => {
  const replay = createReplay({}, {});
  replay.start(1);
  replay.recordFrame(0, { keys: 0, yaw: Math.PI / 2, pitch: -Math.PI / 4 });
  const entry = replay.toRun().log[0];
  // the yaw is rounded to 0.01 rad first (1.57), then written in degrees
  assert.equal(entry[2], 89.95);
  assert.equal(entry[3], -45.26);
  const input = replay.inputAt(0);
  assert.ok(Math.abs(input.yaw - Math.PI / 2) < 0.01);
  assert.ok(Math.abs(input.pitch + Math.PI / 4) < 0.01);
});

test("seededRandom is the seeded PRNG: same seed same numbers, other seed other", () => {
  const a = seededRandom(123);
  const b = seededRandom(123);
  const c = seededRandom(124);
  const first = [a(), a(), a()];
  const second = [b(), b(), b()];
  const third = [c(), c(), c()];
  assert.deepEqual(first, second);
  assert.notDeepEqual(first, third);
  for (const n of first) {
    assert.ok(n >= 0 && n < 1, `${n} is not a unit float`);
  }
});

test("a replayed run reproduces the same seeded draws at the same step", () => {
  // the point of the seed: the same run, replayed, draws the same numbers
  const draw = (replay, step) => {
    const input = replay.inputAt(step);
    const rng = seededRandom(replay.seed + step + input.keys);
    return [rng(), rng()];
  };
  const source = createReplay({}, {});
  source.start(777);
  source.recordFrame(0, { keys: 0, yaw: 0, pitch: 0 });
  source.recordFrame(12, { keys: maskOf(["KeyD"]), yaw: 0.3, pitch: 0 });

  const target = createReplay({}, {});
  target.load(source.toUrl("https://example.test/"));

  for (const step of [0, 5, 12, 40]) {
    assert.deepEqual(draw(target, step), draw(source, step), `step ${step} drew differently`);
  }
});
