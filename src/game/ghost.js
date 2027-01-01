// ---------------------------------------------------------------------------
// Time-trial ghost: the run is recorded at 10 Hz and the best one is replayed
// as a translucent figure next time.
// ---------------------------------------------------------------------------

import * as THREE from "three";

export function createGhost(scene, deps) {
  const { getGame, getPlayer } = deps;

const GHOST_KEY = "p3d-ghost";
const GHOST_VERSION = 1;

// a corrupt blob, or one written by another version, is simply no ghost
function readGhost() {
  let data = null;
  try {
    data = JSON.parse(localStorage.getItem(GHOST_KEY) || "null");
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  if (data.version !== GHOST_VERSION) return null;
  if (!Array.isArray(data.frames) || data.frames.length < 2) return null;
  return data;
}

let ghostData = readGhost();

let ghostFrames = [];
let ghostClock = 0;
let ghostNext = 0;

const ghostGroup = new THREE.Group();
{
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.34, 1.05, 6, 12),
    new THREE.MeshBasicMaterial({
      color: 0x9fe8ff,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  body.position.y = 0.9;
  ghostGroup.add(body);
  ghostGroup.visible = false;
  scene.add(ghostGroup);
}

function recordGhost(dt) {
  const game = getGame();
  if (!game.started || game.finished) return;
  ghostClock = (performance.now() - game.startAt) / 1000;
  if (ghostClock >= ghostNext) {
    ghostNext = ghostClock + 0.1;
    const pt = getPlayer().translation();
    ghostFrames.push({
      t: +ghostClock.toFixed(2),
      x: +pt.x.toFixed(2),
      y: +pt.y.toFixed(2),
      z: +pt.z.toFixed(2),
    });
  }
}

function replayGhost() {
  if (!ghostData || !ghostData.frames || ghostData.frames.length < 2) return;
  const game = getGame();
  if (!game.started || game.finished) {
    ghostGroup.visible = false;
    return;
  }
  const frames = ghostData.frames;
  const now = (performance.now() - game.startAt) / 1000;
  if (now > frames[frames.length - 1].t) {
    ghostGroup.visible = false;
    return;
  }
  let i = 0;
  while (i < frames.length - 2 && frames[i + 1].t <= now) i += 1;
  const a = frames[i];
  const b = frames[i + 1];
  const k = Math.max(0, Math.min(1, (now - a.t) / Math.max(0.001, b.t - a.t)));
  ghostGroup.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
  ghostGroup.visible = true;
}

  function reset() {
    ghostFrames = [];
    ghostNext = 0;
  }

  function saveBest(ms) {
    try {
      const blob = { version: GHOST_VERSION, time: ms, frames: ghostFrames };
      localStorage.setItem(GHOST_KEY, JSON.stringify(blob));
      ghostData = blob;
    } catch {
      /* storage full or blocked */
    }
    reset();
  }

  return { record: recordGhost, replay: replayGhost, reset, saveBest };
}
