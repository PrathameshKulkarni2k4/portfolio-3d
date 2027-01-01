// ---------------------------------------------------------------------------
// Read mode: the recruiter's door.
//
// "Read and Play are two front doors to the same house." This is a flat,
// text-first view of the same content the ruins show — the eight lore notes in
// content.js and the station panels in config.js — rendered as plain HTML in a
// full-screen overlay. No three.js, no physics, no render loop: this module is
// its own tiny entry so the overlay fills in before the 3D bundle is ready.
//
// ?read opens it on load; the "Read the CV" button on the start screen opens
// it too, and "Play" closes it.
// ---------------------------------------------------------------------------

import { EMAIL, STATIONS } from "../config.js";
import { NOTES } from "../content.js";

/* ------------------------------------------------------------------ */
/* Who this is — the only facts that are not already in the game data  */
/* ------------------------------------------------------------------ */

export const PROFILE = {
  name: "Prathamesh Kulkarni",
  role: "Software Engineer",
  employer: "Xperate, Pune",
  employerNote: "Intern from Dec 2025 · full-time from Apr 2026",
  city: "PCMC, Pune",
  education: "B.Tech CSE, DKTE Ichalkaranji",
};

// the three projects a recruiter should read first — by note title, so the
// lines themselves still come from the notes
export const FEATURED = ["TiffinSplit", "RoomBuddy", "DigiPanchayat"];

export const LINKS = [
  { label: "GitHub", href: "https://github.com/PrathameshKulkarni2k4" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/prathameshkulkarni2k4/" },
  { label: "LeetCode", href: "https://leetcode.com/u/PrathameshKulkarni2k4/" },
  { label: "Classic portfolio", href: "https://prathamesh-kulkarni-portfolio.vercel.app" },
];

/* ------------------------------------------------------------------ */
/* Reading the station panels                                          */
/* ------------------------------------------------------------------ */

function station(id) {
  return STATIONS.find((s) => s.id === id);
}

function textOf(html) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// the opening line of a station panel ("Software Developer at Xperate, Pune…")
function lead(id) {
  const st = station(id);
  if (!st) return "";
  const m = /<p class="lead">([\s\S]*?)<\/p>/.exec(st.html);
  return m ? textOf(m[1]) : "";
}

// the project cards from the Projects station, so the Read mode rows link to
// the same live URLs the game links to
export function stationProjects() {
  const st = station("projects");
  if (!st) return [];
  const out = [];
  const re =
    /<a class="project-card" href="([^"]+)"[\s\S]*?<span class="project-name">([\s\S]*?)<\/span>[\s\S]*?<span class="project-desc">([\s\S]*?)<\/span>/g;
  let m;
  while ((m = re.exec(st.html)) !== null) {
    out.push({
      href: m[1],
      name: textOf(m[2]).replace(/↗/g, "").trim(),
      desc: textOf(m[3]),
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* The read model                                                      */
/* ------------------------------------------------------------------ */

// One object, built from the shared data, that the renderer and the tests
// both read. Nothing here is retyped project copy.
export function buildReadModel() {
  const cards = stationProjects();
  const hrefFor = (title) => {
    const hit = cards.find((c) => c.name.toLowerCase() === title.toLowerCase());
    return hit ? hit.href : "";
  };

  const projects = FEATURED.map((title) => {
    const note = NOTES.find((n) => n.title === title);
    return {
      title: note ? note.title : title,
      line: note ? note.text : "",
      href: hrefFor(title),
    };
  }).filter((p) => p.line);

  const more = NOTES.filter((n) => !FEATURED.includes(n.title)).map((n) => ({
    title: n.title,
    line: n.text,
  }));

  return {
    ...PROFILE,
    email: EMAIL,
    summary: lead("about"),
    openTo: lead("contact"),
    projects,
    more,
    links: LINKS,
  };
}

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// the whole body of the overlay as one plain HTML string
export function readModeHtml(model = buildReadModel()) {
  const projects = model.projects
    .map(
      (p) => `
        <li class="read-project">
          <h3>${p.href ? `<a href="${esc(p.href)}" target="_blank" rel="noreferrer">${esc(p.title)} ↗</a>` : esc(p.title)}</h3>
          <p>${esc(p.line)}</p>
        </li>`
    )
    .join("");

  const more = model.more
    .map(
      (n) => `
        <li class="read-more-row">
          <b>${esc(n.title)}</b>
          <span>${esc(n.line)}</span>
        </li>`
    )
    .join("");

  const links = model.links
    .map(
      (l) =>
        `<a href="${esc(l.href)}" target="_blank" rel="noreferrer">${esc(l.label)} ↗</a>`
    )
    .join("");

  return `
    <header class="read-head">
      <h1>${esc(model.name)}</h1>
      <p class="read-role">${esc(model.role)} · ${esc(model.employer)}</p>
      <p class="read-sub">${esc(model.city)}</p>
    </header>

    <dl class="read-facts">
      <div><dt>Role</dt><dd>${esc(model.role)}</dd></div>
      <div><dt>Employer</dt><dd>${esc(model.employer)}<br /><span class="read-dim">${esc(model.employerNote)}</span></dd></div>
      <div><dt>City</dt><dd>${esc(model.city)}</dd></div>
      <div><dt>Education</dt><dd>${esc(model.education)}</dd></div>
    </dl>

    ${model.summary ? `<p class="read-lead">${esc(model.summary)}</p>` : ""}

    <section class="read-section">
      <h2>Three projects</h2>
      <ul class="read-projects">${projects}
      </ul>
    </section>

    <section class="read-section">
      <h2>Also in the ruins</h2>
      <ul class="read-more">${more}
      </ul>
    </section>

    <section class="read-section">
      <h2>Contact</h2>
      ${model.openTo ? `<p class="read-lead">${esc(model.openTo)}</p>` : ""}
      <p class="read-contact"><a href="mailto:${esc(model.email)}">${esc(model.email)}</a></p>
      <p class="read-links">${links}</p>
    </section>
  `;
}

/* ------------------------------------------------------------------ */
/* Wiring                                                              */
/* ------------------------------------------------------------------ */

let wired = false;

// fills the overlay and wires the two buttons. Safe to call twice.
export function initReadMode(doc = document) {
  const el = doc.getElementById("read-mode");
  if (!el || wired) return el;
  wired = true;

  const body = doc.getElementById("read-body");
  if (body) body.innerHTML = readModeHtml();

  const readBtn = doc.getElementById("read-btn");
  const playBtn = doc.getElementById("read-play");
  const printBtn = doc.getElementById("read-print");

  if (readBtn) readBtn.addEventListener("click", () => setReadMode(true, doc));
  if (playBtn) playBtn.addEventListener("click", () => setReadMode(false, doc));
  if (printBtn) printBtn.addEventListener("click", () => window.print());

  window.addEventListener("keydown", (e) => {
    if (e.code === "Escape") setReadMode(false, doc);
  });

  // a link can go straight to the readable view
  if (new URLSearchParams(window.location.search).has("read")) {
    setReadMode(true, doc);
  }

  return el;
}

export function setReadMode(on, doc = document) {
  const el = doc.getElementById("read-mode");
  if (!el) return;
  el.classList.toggle("hidden", !on);
  if (on) {
    doc.body.classList.add("reading");
    // the overlay is plain HTML, so give it the top of the stack
    el.scrollTop = 0;
  } else {
    doc.body.classList.remove("reading");
  }
}

export function isReadModeOpen(doc = document) {
  const el = doc.getElementById("read-mode");
  return !!el && !el.classList.contains("hidden");
}

// the entry script runs this; the node tests import the functions above and
// have no window, so this stays quiet there
if (typeof window !== "undefined" && document.getElementById("read-mode")) {
  initReadMode();
}
