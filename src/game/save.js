// ---------------------------------------------------------------------------
// The save file: one versioned JSON blob in localStorage, parsed defensively.
//
// Everything that has to survive a reload — the stones taken, the notes read,
// the lamps planted and the best time-trial — lives behind one key and one
// version number. A corrupt blob, a blob from another version, or a blocked
// localStorage all fall back to a fresh profile instead of throwing: a save
// must never be the reason the game does not boot.
//
// createSave(deps) reads storage once and keeps the parsed save in memory, so
// every module that is handed the same store writes the whole blob back
// through one path. Nothing here imports a sibling or touches three.js.
// ---------------------------------------------------------------------------

export const SAVE_KEY = "p3d-save";
export const SAVE_VERSION = 2;

// keys older builds wrote. A reset clears them too, so "reset progress" really
// is a wipe — the old v1 blob, the standalone best time and the ghost run.
const LEGACY_KEYS = ["p3d-save-v1", "p3d-best", "p3d-ghost"];

// caps: a hand-edited save cannot make us build a thousand lamps
const MAX_FLAGS = 64;
const MAX_LAMPS = 16;

// a fresh profile: nothing taken, nothing read, nothing planted, no best time
export function freshSave() {
  return { version: SAVE_VERSION, stones: [], notes: [], lamps: [], best: 0 };
}

// an array of strict booleans, or an empty array if it is anything else
function flags(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_FLAGS).map((v) => v === true);
}

// [{ x, z }] with finite numbers only
function lampList(value) {
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const lamp of value.slice(0, MAX_LAMPS)) {
    if (!lamp || typeof lamp !== "object") continue;
    const x = Number(lamp.x);
    const z = Number(lamp.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    out.push({ x, z });
  }
  return out;
}

// parseSave(raw) never throws and always returns a complete save object
export function parseSave(raw) {
  const base = freshSave();
  if (typeof raw !== "string" || raw === "") return base;

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return base; // corrupt JSON: the player starts clean, not crashed
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return base;

  // a save from another version is not migrated — it is ignored
  if (data.version !== SAVE_VERSION) return base;

  base.stones = flags(data.stones);
  base.notes = flags(data.notes);
  base.lamps = lampList(data.lamps);
  const best = Number(data.best);
  base.best = Number.isFinite(best) && best > 0 ? best : 0;
  return base;
}

export function createSave(deps = {}) {
  // resolved lazily: a test can swap globalThis.localStorage under us, and a
  // browser that throws on the localStorage getter itself must not crash us
  function storage() {
    try {
      return deps.storage || globalThis.localStorage || null;
    } catch {
      return null;
    }
  }

  const key = deps.key || SAVE_KEY;

  function read() {
    let raw = null;
    try {
      const s = storage();
      raw = s ? s.getItem(key) : null;
    } catch {
      raw = null; // storage blocked or full of other people's problems
    }
    return parseSave(raw);
  }

  let data = read();

  function persist() {
    try {
      const s = storage();
      if (!s) return false;
      s.setItem(key, JSON.stringify(data));
      return true;
    } catch {
      return false; // private mode, quota, blocked — the run goes on unsaved
    }
  }

  return {
    key,
    version: SAVE_VERSION,

    get data() {
      return data;
    },

    // re-read the blob (a reset, or another tab, may have changed it)
    reload() {
      data = read();
      return data;
    },

    // merge a few fields into the save and write the whole blob back
    patch(fields) {
      Object.assign(data, fields, { version: SAVE_VERSION });
      persist();
      return data;
    },

    // back to a fresh profile, and clear what older builds left behind
    clear() {
      data = freshSave();
      try {
        const s = storage();
        if (s) {
          s.removeItem(key);
          for (const k of LEGACY_KEYS) s.removeItem(k);
        }
      } catch {
        /* storage blocked */
      }
      return data;
    },
  };
}
