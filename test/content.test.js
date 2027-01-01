import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";

// ---------------------------------------------------------------------------
// Content at volume (milestone M5): the words the player reads, and the paper
// trail for the files that ship with them. No browser, no three.js — this
// reads `public/`, `ATTRIBUTION.md` and the content modules off disk.
// ---------------------------------------------------------------------------

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const attribution = readFileSync(join(root, "ATTRIBUTION.md"), "utf8");

const { NOTES } = await import("../src/content.js");
const { STATIONS } = await import("../src/config.js");

/* ------------------------------------------------------------------ */
/* every shipped file has a row in ATTRIBUTION.md                      */
/* ------------------------------------------------------------------ */

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (statSync(full).isFile()) out.push(full);
  }
  return out;
}

const publicFiles = walk(join(root, "public"))
  .map((f) => relative(join(root, "public"), f))
  .sort();

// the section of ATTRIBUTION.md a filename is mentioned in — the doc is split
// on its "## " headings, so a row's licence is looked for in its own section
function sectionFor(name) {
  const base = name.split("/").pop();
  const sections = attribution.split(/^## /m);
  return sections.find((s) => s.includes(base)) || "";
}

test("public/ is not empty — the walk found the shipped files", () => {
  assert.ok(publicFiles.length >= 15, `only ${publicFiles.length} files under public/`);
  assert.ok(publicFiles.includes("models/hero.glb"));
});

test("every file under public/ has a row in ATTRIBUTION.md", () => {
  const missing = publicFiles.filter((f) => sectionFor(f) === "");
  assert.deepEqual(missing, [], `no attribution row for: ${missing.join(", ")}`);
});

test("every attributed file states a licence in its own section", () => {
  const LICENCE = /CC0|MIT|Apache|©|same terms as the project|all rights reserved/i;
  const unlicensed = publicFiles.filter((f) => !LICENCE.test(sectionFor(f)));
  assert.deepEqual(unlicensed, [], `no licence stated for: ${unlicensed.join(", ")}`);
});

/* ------------------------------------------------------------------ */
/* the eight notes and the four stations are written, not stubbed      */
/* ------------------------------------------------------------------ */

const PLACEHOLDER = /TODO|FIXME|lorem|placeholder|TBD|xxx/i;

function assertWritten(what, title, text) {
  assert.equal(typeof title, "string", `${what} has no title`);
  assert.equal(typeof text, "string", `${what} has no text`);
  assert.ok(title.trim().length >= 2, `${what} title is empty: ${JSON.stringify(title)}`);
  assert.ok(text.trim().length >= 20, `${what} text is too short: ${JSON.stringify(text)}`);
  assert.equal(PLACEHOLDER.test(title), false, `${what} title is a placeholder: ${title}`);
  assert.equal(PLACEHOLDER.test(text), false, `${what} text is a placeholder`);
}

test("there are eight notes, each with a real title and text", () => {
  assert.equal(NOTES.length, 8);
  const titles = NOTES.map((n) => n.title);
  assert.equal(new Set(titles).size, 8, "two notes share a title");
  NOTES.forEach((n, i) => assertWritten(`note ${i} (${n.title})`, n.title, n.text));
});

test("there are four stations, each with a label, a guide and a body of copy", () => {
  assert.equal(STATIONS.length, 4);
  assert.deepEqual(
    STATIONS.map((s) => s.id),
    ["about", "projects", "skills", "contact"]
  );
  for (const s of STATIONS) {
    assertWritten(`station ${s.id}`, s.label, s.html);
    assert.ok(s.guide && s.guide.trim().length > 0, `station ${s.id} has no guide`);
  }
});

test("the station copy carries real content, not an empty shell", () => {
  // the visible text of each panel, with the markup stripped
  const textOf = (html) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  // Contact is deliberately short — a lead line, two buttons and three links
  // (96 characters of text); the other three run to 240–290.
  const MIN = { about: 200, projects: 200, skills: 200, contact: 80 };
  for (const s of STATIONS) {
    const text = textOf(s.html);
    assert.ok(
      text.length >= MIN[s.id],
      `station ${s.id} has only ${text.length} characters of copy`
    );
    assert.equal(PLACEHOLDER.test(text), false, `station ${s.id} copy is a placeholder`);
  }
  // the panels the player is promised: four project cards on Projects, the
  // resume link on Contact, a chip list on Skills
  const byId = Object.fromEntries(STATIONS.map((s) => [s.id, s.html]));
  assert.ok((byId.projects.match(/class="project-card"/g) || []).length >= 4);
  assert.match(byId.contact, /Prathamesh_Kulkarni_Resume\.pdf/);
  assert.ok((byId.skills.match(/class="pill"/g) || []).length >= 10);
});

test("no note or station text is a placeholder anywhere", () => {
  const all = [
    ...NOTES.map((n) => [n.title, n.text]),
    ...STATIONS.map((s) => [s.label, s.html]),
  ];
  for (const [title, text] of all) {
    assert.equal(PLACEHOLDER.test(title), false, `placeholder in: ${title}`);
    assert.equal(PLACEHOLDER.test(text), false, `placeholder in the body of: ${title}`);
  }
});
