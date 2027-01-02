// ---------------------------------------------------------------------------
// Lore notes: eight pages hidden round the ruins — each one a project.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import { mulberry32 } from "../config.js";
import { NOTES } from "../content.js";
import { hapticPickup } from "../ui/haptics.js";

// the eight project lines live in content.js so the Read mode overlay can use
// them without pulling three.js in. Re-exported for anything that wants them.
export { NOTES };

// ---------------------------------------------------------------------------
// Placement. A note sits on the seeded ring r 15–24, but the tower ring is
// r 22–44 and a tower is up to 6.8 m wide, so a tower footprint can cover part
// of that annulus. A note deep inside a footprint is unreachable: the pickup
// radius is 2.2 m and the player capsule is 0.35 m, so a note more than 1.85 m
// inside a wall can never be walked up to. A 200,000-seed sweep of the seeded
// ring found one such note in 4.5% of runs.
//
// The fix is to pull the note inward, in 1 m steps, until its pickup circle is
// clear of every footprint. It always terminates: the closest a tower can come
// to the origin is 22 − √(3.4² + 3.4²) − 1 ≈ 16.2 m, so RING_MIN is clear.
// ---------------------------------------------------------------------------

const RING_MIN = 15;
const RING_STEP = 1;
// keep 1 m of daylight between a note and a wall — more than the 1.85 m the
// pickup radius can afford
const BUILDING_CLEARANCE = 1;

function insideBuilding(x, z, buildings, pad) {
  for (const b of buildings) {
    if (
      Math.abs(x - b.x) < b.w / 2 + pad &&
      Math.abs(z - b.z) < b.d / 2 + pad
    ) {
      return true;
    }
  }
  return false;
}

// the seeded radius, pulled inward until the spot is clear of every tower
function clearOfTowers(angle, radius, buildings) {
  let r = radius;
  while (
    r > RING_MIN &&
    insideBuilding(
      Math.cos(angle) * r,
      Math.sin(angle) * r,
      buildings,
      BUILDING_CLEARANCE
    )
  ) {
    r = Math.max(RING_MIN, r - RING_STEP);
  }
  return r;
}

export function createNotes(scene, deps) {
  const { worldSeed, getPlayer, burstAt, sfx, saveProgress, buildings = [], onFirstNote } = deps;


const noteItems = [];
{
  const nr = mulberry32(worldSeed + 55);
  const pageGeo = new THREE.PlaneGeometry(0.5, 0.66);
  const pageMat = new THREE.MeshStandardMaterial({
    color: 0x0a1a22,
    emissive: new THREE.Color(0x7dd3fc),
    emissiveIntensity: 1.4,
    side: THREE.DoubleSide,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: new THREE.Color(0x7dd3fc),
    emissiveIntensity: 1.1,
  });

  for (let i = 0; i < NOTES.length; i++) {
    const a = (i / NOTES.length) * Math.PI * 2 + nr() * 0.6;
    const r = clearOfTowers(a, 15 + nr() * 9, buildings);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;

    const g = new THREE.Group();
    g.add(new THREE.Mesh(pageGeo, pageMat));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.02, 6, 24), ringMat);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    g.position.set(x, 1.5, z);
    scene.add(g);

    noteItems.push({
      group: g,
      taken: false,
      pos: new THREE.Vector3(x, 1.5, z),
      title: NOTES[i].title,
      text: NOTES[i].text,
    });
  }
}

const notePanel = document.getElementById("note-panel");
const noteTitleEl = document.getElementById("note-title");
const noteTextEl = document.getElementById("note-text");
const noteStatEl = document.getElementById("stat-notes");
let noteTimer = 0;
// the first page a player picks up is the moment the opening objective is done
let firstNoteTaken = false;

function showNote(note) {
  if (!notePanel) return;
  if (noteTitleEl) noteTitleEl.textContent = note.title;
  if (noteTextEl) noteTextEl.textContent = note.text;
  notePanel.classList.remove("hidden");
  noteTimer = 8;
}

function updateNotes(dt, t) {
  const pt = getPlayer().translation();
  let found = 0;

  for (const n of noteItems) {
    if (n.taken) {
      found += 1;
      continue;
    }
    n.group.rotation.y += dt * 0.8;
    n.group.position.y = n.pos.y + Math.sin(t * 1.5 + n.pos.x) * 0.15;

    if (Math.hypot(pt.x - n.pos.x, pt.z - n.pos.z) < 2.2) {
      n.taken = true;
      found += 1;
      n.group.visible = false;
      burstAt(n.pos.x, 0.4, n.pos.z, 0x7dd3fc);
      sfx.pickup();
      hapticPickup();
      showNote(n);
      saveProgress();
      if (!firstNoteTaken) {
        firstNoteTaken = true;
        if (onFirstNote) onFirstNote(n);
      }
    }
  }

  if (noteStatEl) noteStatEl.textContent = `${found} / ${noteItems.length}`;

  if (noteTimer > 0) {
    noteTimer -= dt;
    if (noteTimer <= 0 && notePanel) notePanel.classList.add("hidden");
  }
}

  return { noteItems, updateNotes };
}
