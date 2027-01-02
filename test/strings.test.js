// ---------------------------------------------------------------------------
// The string inventory (Volume 3, item V3.1).
//
// Two things are guarded here: the script under scripts/ actually runs (no
// browser, no three.js — it reads the source as text), and the file it writes
// is in the repo and still describes this game. A note title or a station
// label that changes in src/ and is not regenerated into the doc fails here,
// which is the point: the inventory is generated, never hand-edited.
// ---------------------------------------------------------------------------

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

import { NOTES } from "../src/content.js";
import { STATIONS } from "../src/config.js";

const ROOT = join(import.meta.dirname, "..");
const SCRIPT = join(ROOT, "scripts", "strings.mjs");
const DOC = join(ROOT, "docs", "volumes", "v3-strings.md");

// the script, run the way a person runs it
function runScript() {
  return execFileSync(process.execPath, [SCRIPT], {
    cwd: ROOT,
    encoding: "utf8",
  });
}

let output = "";
test("scripts/strings.mjs runs without throwing", () => {
  output = runScript();
  assert.ok(output.length > 0, "the script printed nothing");
});

test("it prints a markdown table with the four columns", () => {
  const out = output || runScript();
  assert.match(out, /^\| file \| line \| the string \| where it appears \|$/m);
  const rows = out
    .split("\n")
    .filter((l) => /^\| `[^`]+` \| \d+ \| /.test(l));
  assert.ok(rows.length > 100, `expected a long table, got ${rows.length} rows`);
});

test("it counts the strings it printed", () => {
  const out = output || runScript();
  const stated = Number(/(\d+) strings\*\*/.exec(out)?.[1]);
  const rows = out.split("\n").filter((l) => /^\| `[^`]+` \| \d+ \| /.test(l));
  assert.ok(Number.isInteger(stated) && stated > 0, "no count in the output");
  assert.equal(stated, rows.length, "the count does not match the table");
});

test("the generated file exists", () => {
  assert.ok(existsSync(DOC), "docs/volumes/v3-strings.md is missing");
});

test("the generated file is the script's current output", () => {
  const out = output || runScript();
  const doc = readFileSync(DOC, "utf8");
  assert.equal(
    doc,
    out,
    "docs/volumes/v3-strings.md is stale — run: node scripts/strings.mjs > docs/volumes/v3-strings.md"
  );
});

test("the file mentions all eight note titles", () => {
  const doc = readFileSync(DOC, "utf8");
  assert.equal(NOTES.length, 8, "the game is supposed to have eight notes");
  for (const note of NOTES) {
    assert.ok(
      doc.includes(note.title),
      `the inventory does not mention the note "${note.title}"`
    );
  }
});

test("the file mentions all four station labels", () => {
  const doc = readFileSync(DOC, "utf8");
  assert.equal(STATIONS.length, 4, "the game is supposed to have four stations");
  for (const st of STATIONS) {
    assert.ok(
      doc.includes(st.label),
      `the inventory does not mention the station "${st.label}"`
    );
  }
});

test("the file says how to regenerate it", () => {
  const doc = readFileSync(DOC, "utf8");
  assert.ok(
    doc.includes("node scripts/strings.mjs > docs/volumes/v3-strings.md"),
    "the regenerate command is not in the file"
  );
});

test("the file is grouped the way the item asks for", () => {
  const doc = readFileSync(DOC, "utf8");
  for (const heading of [
    "Start screen",
    "HUD",
    "Panels",
    "Notes",
    "Prompts",
    "Errors",
    "Read mode",
    "The lane",
  ]) {
    assert.match(doc, new RegExp(`^### .*${heading}`, "m"), `no "${heading}" group`);
  }
});
