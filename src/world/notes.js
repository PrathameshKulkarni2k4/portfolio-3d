// ---------------------------------------------------------------------------
// Lore notes: eight pages hidden round the ruins — each one a project.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import { mulberry32 } from "../config.js";
import { NOTES } from "../content.js";

// the eight project lines live in content.js so the Read mode overlay can use
// them without pulling three.js in. Re-exported for anything that wants them.
export { NOTES };

export function createNotes(scene, deps) {
  const { worldSeed, getPlayer, burstAt, sfx, saveProgress, onFirstNote } = deps;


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
    const r = 15 + nr() * 9;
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
