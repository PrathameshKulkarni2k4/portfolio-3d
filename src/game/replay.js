// ---------------------------------------------------------------------------
// Deterministic run replay: a run is a seed plus a change-only log of the
// input that drove it, so the same seed and the same log reproduce the same
// run on any machine, and a run can be handed over as a URL.
//
// What is deterministic: the simulation. The loop steps physics at a fixed
// 1/60 s, and every fixed step's input — the key mask and the look yaw/pitch
// — is what this module records and hands back, step for step. Replay the
// same seed with the same inputs and the world ends up in the same place.
//
// What is not captured: anything cosmetic that runs off the wall clock or the
// seeded RNG in a way the log does not pin down — lightning timing, particle
// and dust drift, colour jitter, camera shake. A replay of a run looks a
// little different; it plays out the same.
//
// Plain Node only: no DOM, no three.js, no localStorage, so node:test can
// exercise it. The only import is the seeded PRNG from config.js.
// ---------------------------------------------------------------------------

import { mulberry32 } from "../config.js";

export const REPLAY_VERSION = 1;
// 20 minutes at the 60 Hz fixed step
export const MAX_FRAMES = 72000;
// the longest run string load() will accept, so a pasted URL cannot be a bomb
export const MAX_URL_CHARS = 100000;

// the only keys a run log records, in bit order
export const KEY_CODES = [
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ShiftLeft",
  "Space",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
];

// the seeded PRNG, in one place, so a replay can re-derive the same draws
export function seededRandom(seed) {
  return mulberry32(seed);
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

// the log stores two decimals of a degree; round the same way everywhere
function round2(x) {
  return Math.round(x * 100) / 100;
}

// ---------------------------------------------------------------------------
// The key bitmask
// ---------------------------------------------------------------------------

// a Set or an array of key codes -> the bitmask over KEY_CODES. Unknown codes
// are ignored, so a stray key can never change the log.
export function maskOf(keySet) {
  const has = (code) => {
    if (!keySet) return false;
    if (typeof keySet.has === "function") return keySet.has(code);
    return keySet.includes(code);
  };
  let mask = 0;
  for (let i = 0; i < KEY_CODES.length; i++) {
    if (has(KEY_CODES[i])) mask |= 1 << i;
  }
  return mask;
}

// the inverse: a bitmask -> the key codes it has set
export function keysOf(mask) {
  const keys = [];
  if (!Number.isInteger(mask)) return keys;
  for (let i = 0; i < KEY_CODES.length; i++) {
    if (mask & (1 << i)) keys.push(KEY_CODES[i]);
  }
  return keys;
}

// ---------------------------------------------------------------------------
// base64url, hand-rolled: Buffer is Node-only and btoa is browser-only, and
// this module has to run in both without a dependency
// ---------------------------------------------------------------------------

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    out += B64[(n >>> 18) & 63] + B64[(n >>> 12) & 63];
    if (i + 1 < bytes.length) out += B64[(n >>> 6) & 63];
    if (i + 2 < bytes.length) out += B64[n & 63];
  }
  return out;
}

// no padding, no other alphabet — anything else is not ours
function fromBase64Url(str) {
  if (!/^[A-Za-z0-9_-]*$/.test(str)) return null;
  if (str.length % 4 === 1) return null;
  const bytes = [];
  let acc = 0;
  let bits = 0;
  for (const ch of str) {
    acc = (acc << 6) | B64.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((acc >>> bits) & 0xff);
    }
  }
  return new TextDecoder().decode(Uint8Array.from(bytes));
}

// ---------------------------------------------------------------------------
// Run objects: { v, seed, log: [[frame, keysMask, yawDeg, pitchDeg], ...] }
// ---------------------------------------------------------------------------

// a run is valid or it is nothing. One bad entry and the whole thing is out,
// because a half-trusted log would replay a different run than the one sent.
function validateRun(run) {
  if (!run || typeof run !== "object" || Array.isArray(run)) return null;
  if (run.v !== REPLAY_VERSION) return null;
  if (!Number.isInteger(run.seed) || run.seed < 0) return null;
  if (!Array.isArray(run.log) || run.log.length > MAX_FRAMES) return null;

  const log = [];
  let prevFrame = -1;
  for (const entry of run.log) {
    if (!Array.isArray(entry) || entry.length !== 4) return null;
    for (const n of entry) {
      if (typeof n !== "number" || !Number.isFinite(n)) return null;
    }
    const [frame, keys, yawDeg, pitchDeg] = entry;
    if (!Number.isInteger(frame) || frame < 0 || frame >= MAX_FRAMES) return null;
    if (!Number.isInteger(keys) || keys < 0) return null;
    if (frame <= prevFrame) return null;
    prevFrame = frame;
    log.push([frame, keys, yawDeg, pitchDeg]);
  }
  return { v: REPLAY_VERSION, seed: run.seed, log };
}

// a run object -> the base64url string that carries it. An invalid run is a
// programming error, not user input, so it throws rather than encoding junk.
export function encodeRun(run) {
  const clean = validateRun(run);
  if (!clean) throw new TypeError("encodeRun: not a valid replay run");
  return toBase64Url(JSON.stringify(clean));
}

// a run object, a "#run=..." fragment, a bare base64url string or a whole URL
// -> the validated run, or null. Never throws.
export function decodeRun(input) {
  if (input && typeof input === "object") return validateRun(input);
  if (typeof input !== "string") return null;
  if (input.length === 0 || input.length > MAX_URL_CHARS) return null;

  let text = input;
  const marker = text.indexOf("#run=");
  if (marker >= 0) {
    text = text.slice(marker + "#run=".length);
    const amp = text.indexOf("&");
    if (amp >= 0) text = text.slice(0, amp);
  }
  if (text.length === 0 || text.length > MAX_URL_CHARS) return null;

  const json = fromBase64Url(text);
  if (json === null) return null;
  let parsed = null;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  return validateRun(parsed);
}

// ---------------------------------------------------------------------------
// The recorder / replayer
// ---------------------------------------------------------------------------

export function createReplay(state, deps) {
  // the log is the serialised shape, so toRun() is a copy and load() is a
  // straight assign — and a run that went out and came back reads the same
  let log = [];
  let mode = "live";
  let seed = 0;
  let lastFrame = -1;

  // the keyframe in effect at a fixed step: the greatest frame <= frameIndex,
  // held until the next change. Binary search, because a 20 minute log is
  // probed 60 times a second.
  function inputAt(frameIndex) {
    if (log.length === 0) return null;
    if (!Number.isFinite(frameIndex)) return null;
    if (frameIndex < log[0][0]) return null;
    let lo = 0;
    let hi = log.length - 1;
    let best = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (log[mid][0] <= frameIndex) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    if (best < 0) return null;
    const entry = log[best];
    return { keys: entry[1], yaw: entry[2] * DEG2RAD, pitch: entry[3] * DEG2RAD };
  }

  // one call per fixed physics step while recording. A keyframe is stored
  // only when the input changed, so a run with nothing happening is a handful
  // of entries, not 72,000.
  function recordFrame(frameIndex, input) {
    if (mode !== "record" || !input) return;
    if (!Number.isInteger(frameIndex) || frameIndex < 0 || frameIndex >= MAX_FRAMES) return;
    if (frameIndex < lastFrame) return; // an out-of-order call is not ours

    const keys = Number.isFinite(input.keys) ? input.keys | 0 : 0;
    // round to a hundredth of a radian before comparing, then store degrees
    // rounded to a hundredth — the form the run travels in
    const yawDeg = round2(round2(Number.isFinite(input.yaw) ? input.yaw : 0) * RAD2DEG);
    const pitchDeg = round2(round2(Number.isFinite(input.pitch) ? input.pitch : 0) * RAD2DEG);

    lastFrame = frameIndex;
    const entry = [frameIndex, keys, yawDeg, pitchDeg];
    const prev = log[log.length - 1];

    // the same step recorded twice: the newest value wins, and if it matches
    // the keyframe before it the tail is simply dropped
    if (prev && prev[0] === frameIndex) {
      const before = log[log.length - 2];
      if (before && before[1] === keys && before[2] === yawDeg && before[3] === pitchDeg) {
        log.pop();
      } else {
        log[log.length - 1] = entry;
      }
      return;
    }

    if (prev && prev[1] === keys && prev[2] === yawDeg && prev[3] === pitchDeg) return;
    log.push(entry);
  }

  function start(nextSeed = 0) {
    log = [];
    lastFrame = -1;
    seed = Number.isInteger(nextSeed) && nextSeed >= 0 ? nextSeed : 0;
    mode = "record";
  }

  function stop() {
    // a stop during a replay is not a stop of the replay
    if (mode === "record") mode = "live";
  }

  function toRun() {
    return {
      v: REPLAY_VERSION,
      seed,
      log: log.map((e) => [e[0], e[1], e[2], e[3]]),
    };
  }

  // the page's own address without its hash, when there is a page
  function currentBase() {
    if (typeof location === "undefined" || !location) return "";
    if (typeof location.href !== "string") return "";
    return location.href.split("#")[0];
  }

  function toUrl(base) {
    const head = typeof base === "string" ? base : currentBase();
    return head + "#run=" + encodeRun(toRun());
  }

  function load(strOrObj) {
    const run = decodeRun(strOrObj);
    if (!run) return false; // nothing touched, so a bad link changes nothing
    seed = run.seed;
    log = run.log;
    lastFrame = log.length ? log[log.length - 1][0] : -1;
    mode = "replay";
    return true;
  }

  return {
    get mode() {
      return mode;
    },
    get seed() {
      return seed;
    },
    // the fixed steps the recording spans: the last step recorded, plus one
    get frames() {
      return lastFrame + 1;
    },
    start,
    stop,
    recordFrame,
    inputAt,
    isReplaying() {
      return mode === "replay";
    },
    toRun,
    toUrl,
    load,
  };
}
