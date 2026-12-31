// ---------------------------------------------------------------------------
// Lore notes: eight pages hidden round the ruins — each one a project.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import { mulberry32 } from "../config.js";

export function createNotes(scene, deps) {
  const { worldSeed, getPlayer, burstAt, sfx, saveProgress } = deps;

const NOTES = [
  {
    title: "TiffinSplit",
    text: "A calculator-only tiffin splitter. Supabase and Vercel, no payments, built because splitting a mess bill should not need an app store.",
  },
  {
    title: "RoomBuddy",
    text: "Student room booking around PCMC and Pune — listings, map, booking flow, modelled on Stanza Living and Zolo.",
  },
  {
    title: "DigiPanchayat",
    text: "A panchayat portal: grievances with NLP, scheme eligibility, OCR form filling, a voice assistant and tax payments.",
  },
  {
    title: "This ruin",
    text: "three.js, Rapier physics in WASM, a day-night cycle, weather, a boss fight — built free and deployed on GitHub Pages.",
  },
  {
    title: "Lamplighter",
    text: "A Rust and Bevy roguelike. You carry a lamp and plant it to hold back shadows; oil is the only currency.",
  },
  {
    title: "Wanderer",
    text: "A GTA-like Lohagad fort game in Rust and Bevy, compiled to WASM and played in the browser.",
  },
  {
    title: "Freefall",
    text: "An open-source Windows automation agent. I work on the Rust port and the Windows verification path.",
  },
  {
    title: "The plain portfolio",
    text: "The fast, recruiter-first site — the escape hatch from this ruin. Add ?classic to the URL to jump to it.",
  },
];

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
