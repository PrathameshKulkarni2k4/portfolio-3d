#!/usr/bin/env node
// ---------------------------------------------------------------------------
// Volume 3, item V3.1 — the string inventory.
//
// Walks index.html and src/**/*.js and pulls out every string a player can
// see: the literal text and aria-labels in the markup, textContent and
// innerHTML assignments, the four station panels in config.js (label, guide
// and html), the eight notes and the lane lore in content.js, the loading
// beats, the prompt lines, the objective pill and the Read mode overlay.
//
// It prints the whole markdown document — header, count, one table of every
// string with its file and line, and the same list grouped by where the
// player meets it — so the file is regenerated in one command:
//
//   node scripts/strings.mjs > docs/volumes/v3-strings.md
//
// No dependencies, no browser, no three.js: the source is read as text and
// the game is never imported. Every rule is a regex over a pattern the repo
// actually uses, and anything it cannot parse is skipped rather than thrown,
// so a new file with an unusual shape cannot break the run.
// ---------------------------------------------------------------------------

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

/* ------------------------------------------------------------------ */
/* The groups — the order they are listed in, and the headings used    */
/* ------------------------------------------------------------------ */

export const GROUPS = [
  ["start", "Start screen (the loader and the card)"],
  ["hud", "HUD"],
  ["panels", "Panels and overlays"],
  ["notes", "Notes"],
  ["prompts", "Prompts and the objective pill"],
  ["errors", "Errors and setbacks"],
  ["readmode", "Read mode"],
  ["lane", "The lane (Lamplighter's Lane)"],
  ["world", "World text (carved into the monument)"],
];

const GROUP_ORDER = GROUPS.map((g) => g[0]);

/* ------------------------------------------------------------------ */
/* Small text helpers                                                  */
/* ------------------------------------------------------------------ */

// offsets of every line start, so an index in the source becomes a line number
function lineStarts(src) {
  const starts = [0];
  for (let i = 0; i < src.length; i++) if (src[i] === "\n") starts.push(i + 1);
  return starts;
}

function lineOf(starts, index) {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= index) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

// the literal starting at index i — "…", '…' or `…`. A backtick may span
// lines; a quote may not. Returns null when the literal is unterminated, so a
// stray quote in a comment can never eat the rest of the file.
function readLiteral(src, i) {
  const q = src[i];
  if (q !== '"' && q !== "'" && q !== "`") return null;
  let out = "";
  for (let j = i + 1; j < src.length; j++) {
    const c = src[j];
    if (c === "\\") {
      const n = src[j + 1];
      out += n === "n" ? "\n" : n === "t" ? "\t" : n ?? "";
      j += 1;
      continue;
    }
    if (c === q) return { value: out, end: j + 1 };
    if (q !== "`" && c === "\n") return null;
    out += c;
  }
  return null;
}

// replace a matched span with spaces, keeping the newlines so every index
// after it still points at the same line
function blankOut(src, re) {
  return src.replace(re, (m) => m.replace(/[^\n]/g, " "));
}

function collapse(s) {
  return s.replace(/\s+/g, " ").trim();
}

function decodeEntities(s) {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

/* ------------------------------------------------------------------ */
/* The HTML reader                                                     */
/* ------------------------------------------------------------------ */

const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link",
  "meta", "param", "source", "track", "wbr", "stop", "path", "circle",
  "rect", "ellipse", "line", "use",
]);

// the attributes that carry words a player (or a screen reader) hears
const TEXT_ATTRS = ["aria-label", "alt", "placeholder", "title"];

function describeTag(tag) {
  if (!tag) return "text";
  const id = /\bid\s*=\s*"([^"]*)"/.exec(tag.attrs)?.[1];
  const cls = /\bclass\s*=\s*"([^"]*)"/.exec(tag.attrs)?.[1];
  let d = tag.name;
  if (id) d += `#${id}`;
  else if (cls) d += "." + cls.trim().split(/\s+/)[0];
  return d;
}

// Every visible run of text in a piece of markup, plus the words in its
// aria-labels. `index` is the offset in `html` where the string starts, so
// the caller can turn it into a line number.
export function extractHtmlText(html) {
  const src = blankOut(
    html,
    /<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<![^>]*>/gi
  );
  const out = [];
  const stack = [];
  const tagRe = /<(\/?)([a-zA-Z][\w:-]*)((?:'[^']*'|"[^"]*"|[^>])*)>/g;

  const pushText = (text, index) => {
    const value = collapse(decodeEntities(text));
    if (!value || !/[A-Za-z0-9]/.test(value)) return;
    if (value.includes("${")) return; // built at runtime, not a literal
    if (/[`{}]|=>/.test(value)) return; // a slice of an expression, not copy
    const lead = text.length - text.trimStart().length;
    out.push({ value, index: index + lead, tag: stack[stack.length - 1] || null });
  };

  let last = 0;
  let m;
  while ((m = tagRe.exec(src))) {
    pushText(src.slice(last, m.index), last);
    last = tagRe.lastIndex;

    const closing = m[1] === "/";
    const name = m[2].toLowerCase();
    const attrs = m[3] || "";
    const tag = { name, attrs };

    if (!closing) {
      for (const attr of TEXT_ATTRS) {
        const re = new RegExp(`\\b${attr}\\s*=\\s*"([^"]*)"`, "i");
        const hit = re.exec(attrs);
        if (!hit) continue;
        const value = collapse(decodeEntities(hit[1]));
        if (value && /[A-Za-z0-9]/.test(value)) {
          out.push({ value, index: m.index, attr, tag });
        }
      }
    }

    if (closing) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].name === name) {
          stack.length = i;
          break;
        }
      }
    } else if (!VOID_TAGS.has(name) && !/\/\s*$/.test(attrs)) {
      stack.push(tag);
    }
  }
  pushText(src.slice(last), last);

  return out.map((o) => ({
    value: o.value,
    index: o.index,
    where: o.attr
      ? `${o.attr} on ${describeTag(o.tag)}`
      : describeTag(o.tag) === "title"
        ? "document title (browser tab)"
        : `text in ${describeTag(o.tag)}`,
  }));
}

/* ------------------------------------------------------------------ */
/* index.html — the markup, section by section                         */
/* ------------------------------------------------------------------ */

// the top-level blocks of the page and the group each one belongs to
const HTML_SECTIONS = [
  ["hud", "hud"],
  ["touch", "hud"],
  ["victory", "panels"],
  ["travel", "panels"],
  ["photo-hint", "hud"],
  ["note-panel", "notes"],
  ["help", "panels"],
  ["panel", "panels"],
  ["loader", "start"],
  ["start", "start"],
  ["read-mode", "readmode"],
];

// where each of those blocks starts and ends, as character offsets
function findHtmlSections(src) {
  const clean = blankOut(
    src,
    /<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<![^>]*>/gi
  );
  const out = [];
  for (const [id, group] of HTML_SECTIONS) {
    const at = clean.indexOf(`id="${id}"`);
    if (at < 0) continue;
    const open = clean.lastIndexOf("<", at);
    const name = /^<([a-zA-Z][\w:-]*)/.exec(clean.slice(open))?.[1]?.toLowerCase();
    if (!name) continue;
    const re = new RegExp(`<(/?)${name}\\b(?:[^>]*)>`, "gi");
    re.lastIndex = open;
    let depth = 0;
    let end = clean.length;
    let m;
    while ((m = re.exec(clean))) {
      if (m[1] === "/") {
        depth -= 1;
        if (depth === 0) {
          end = re.lastIndex;
          break;
        }
      } else if (!/\/\s*>$/.test(m[0])) {
        depth += 1;
      }
    }
    out.push({ id, group, start: open, end });
  }
  return out;
}

function collectFromHtml(src) {
  const found = [];
  const starts = lineStarts(src);
  const sections = findHtmlSections(src);

  for (const s of extractHtmlText(src)) {
    let group = "start";
    for (const sec of sections) {
      if (s.index >= sec.start && s.index <= sec.end) {
        if (!group || sec.start > (sections.find((x) => x.group === group)?.start ?? -1)) {
          group = sec.group;
        }
      }
    }
    // the section that actually contains the string — the innermost match wins
    const hit = sections
      .filter((sec) => s.index >= sec.start && s.index <= sec.end)
      .sort((a, b) => b.start - a.start)[0];
    if (hit) group = hit.group;
    else group = "start"; // the <title> in the head

    found.push({
      file: "index.html",
      line: lineOf(starts, s.index),
      value: s.value,
      where: s.where,
      group,
    });
  }
  return found;
}

/* ------------------------------------------------------------------ */
/* the rules for the src/ JavaScript files                            */
/* ------------------------------------------------------------------ */

// the group a file's strings fall into when nothing more specific applies
const FILE_GROUPS = {
  "src/main.js": "start",
  "src/config.js": "panels",
  "src/content.js": "notes",
  "src/ui/readMode.js": "readmode",
  "src/ui/minimap.js": "hud",
  "src/ui/controls.js": "start",
  "src/ui/interaction.js": "panels",
  "src/ui/overlays.js": "panels",
  "src/ui/settings.js": "panels",
  "src/ui/a11y.js": "panels",
  "src/game/game.js": "prompts",
  "src/game/loop.js": "prompts",
  "src/game/car.js": "prompts",
  "src/game/lamps.js": "hud",
  "src/game/wick.js": "lane",
  "src/world/notes.js": "notes",
  "src/world/weather.js": "hud",
  "src/world/secret.js": "prompts",
  "src/world/city.js": "start",
};

// the element a textContent assignment writes into, when the file alone is
// not enough to say where the player reads it
const TARGET_GROUPS = {
  "hud.stones": "hud",
  "hud.time": "hud",
  "hud.best": "hud",
  "hud.objective": "prompts",
  "hud.victoryStats": "panels",
  lampStatEl: "hud",
  oilStatEl: "hud",
  noteStatEl: "hud",
  weatherEl: "hud",
  clockEl: "hud",
  markerDist: "hud",
  promptEl: "prompts",
  panelTitle: "panels",
  panelGuideEl: "panels",
  panelEmblemEl: "panels",
  panelBody: "panels",
  startBtn: "start",
  small: "start",
  noteTitle: "notes",
  noteText: "notes",
  body: "readmode",
  b: "panels",
};

// per-file overrides of the table above
const FILE_TARGET_GROUPS = {
  "src/game/wick.js": { noteTitle: "lane", noteText: "lane", promptEl: "prompts" },
  "src/ui/readMode.js": { body: "readmode" },
};

// strings that report a setback rather than a step forward
const ERROR_WORDS = /overwhelmed|No oil|absorbed the hit|back at the plaza/i;

function groupFor(file, target, value) {
  if (value && ERROR_WORDS.test(value)) return "errors";
  const override = FILE_TARGET_GROUPS[file]?.[target];
  if (override) return override;
  if (target && TARGET_GROUPS[target]) return TARGET_GROUPS[target];
  return FILE_GROUPS[file] || "panels";
}

// a string that is really a colour, a URL or a CSS value is not player copy
function looksLikeCopy(value) {
  if (!value) return false;
  if (/^#[0-9a-f]{3,8}$/i.test(value)) return false;
  if (/^https?:\/\//i.test(value)) return false;
  if (/\d+px\b/.test(value)) return false;
  if (/^(sans-serif|serif|monospace)$/i.test(value)) return false;
  return /[A-Za-z]/.test(value);
}


// the index of the `;` that closes the statement starting at `from` — quoted
// literals are skipped, so a `;` inside a prompt does not end it early. If no
// semicolon turns up within a few hundred characters the statement is taken to
// end at its first newline, which keeps a semicolon-less style from swallowing
// the rest of the file.
function statementEnd(src, from) {
  let depth = 0;
  const limit = Math.min(src.length, from + 800);
  for (let i = from; i < limit; i++) {
    const c = src[i];
    if (c === '"' || c === "'" || c === "`") {
      const lit = readLiteral(src, i);
      if (!lit) return limit;
      i = lit.end - 1;
      continue;
    }
    if (c === "(" || c === "[" || c === "{") depth += 1;
    else if (c === ")" || c === "]" || c === "}") depth -= 1;
    else if (c === ";" && depth <= 0) return i;
  }
  const nl = src.indexOf("\n", from);
  return nl < 0 ? limit : nl;
}

/* ---- reading the data blocks ------------------------------------- */


// the index of the bracket that closes the one at `open`
function matchingBracket(src, open) {
  const pairs = { "{": "}", "[": "]" };
  const stack = [];
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'" || c === "`") {
      const lit = readLiteral(src, i);
      if (!lit) return -1;
      i = lit.end - 1;
      continue;
    }
    if (pairs[c]) stack.push(pairs[c]);
    else if (c === "}" || c === "]") {
      if (stack.pop() !== c) return -1;
      if (stack.length === 0) return i;
    }
  }
  return -1;
}

// the quoted strings inside an array literal at `open`
function readArrayStrings(src, open) {
  const close = matchingBracket(src, open);
  const end = close < 0 ? src.length : close;
  const out = [];
  for (let i = open + 1; i < end; i++) {
    const c = src[i];
    if (c !== '"' && c !== "'" && c !== "`") continue;
    const lit = readLiteral(src, i);
    if (!lit) break;
    out.push({ value: lit.value, index: i });
    i = lit.end - 1;
  }
  return out;
}

// `key: "value"` pairs inside an object literal at `open`
function readObjectStrings(src, open) {
  const close = matchingBracket(src, open);
  const end = close < 0 ? src.length : close;
  const out = [];
  const re = /([A-Za-z_$][\w$]*)\s*:\s*(?=["'`])/g;
  re.lastIndex = open;
  let m;
  while ((m = re.exec(src)) && m.index < end) {
    const lit = readLiteral(src, re.lastIndex);
    if (!lit || lit.end > end + 1) continue;
    out.push({ key: m[1], value: lit.value, index: m.index });
    re.lastIndex = lit.end;
  }
  return out;
}

function indexOfBlock(src, marker) {
  const at = src.indexOf(marker);
  if (at < 0) return -1;
  const brace = src.indexOf("{", at);
  const bracket = src.indexOf("[", at);
  const open = [brace, bracket].filter((i) => i >= 0).sort((a, b) => a - b)[0];
  return open ?? -1;
}

/* ---- the per-file collectors ------------------------------------- */

function collectFromConfig(src, add) {
  const starts = lineStarts(src);
  const at = (i) => lineOf(starts, i);

  // STATIONS: label, guide and the html of each of the four panels
  const stations = indexOfBlock(src, "export const STATIONS");
  if (stations >= 0) {
    const end = matchingBracket(src, stations);
    const stop = end < 0 ? src.length : end;
    for (const prop of ["label", "guide"]) {
      const re = new RegExp(`\\b${prop}\\s*:\\s*(?=["'\`])`, "g");
      re.lastIndex = stations;
      let m;
      while ((m = re.exec(src)) && m.index < stop) {
        const lit = readLiteral(src, re.lastIndex);
        if (!lit) break;
        add("src/config.js", at(m.index), lit.value, `station ${prop}`, "panels");
        re.lastIndex = lit.end;
      }
    }
    // the panel html — template literals only
    const htmlRe = /\bhtml\s*:\s*(?=`)/g;
    htmlRe.lastIndex = stations;
    let hm;
    while ((hm = htmlRe.exec(src)) && hm.index < stop) {
      const lit = readLiteral(src, htmlRe.lastIndex);
      if (!lit) break;
      for (const s of extractHtmlText(lit.value)) {
        add("src/config.js", at(htmlRe.lastIndex + 1 + s.index), s.value, `station panel html — ${s.where}`, "panels");
      }
      htmlRe.lastIndex = lit.end;
    }
  }

  // FIRST_STEPS: the objective pill's copy for the first minute
  const first = indexOfBlock(src, "export const FIRST_STEPS");
  if (first >= 0) {
    for (const p of readObjectStrings(src, first)) {
      add("src/config.js", at(p.index), p.value, `objective pill (first step: ${p.key})`, "prompts");
    }
  }

  // POWERS is read out in the objective pill, WEATHERS in the HUD
  for (const [name, group, where] of [
    ["POWERS", "prompts", "power name (read out in the objective pill)"],
    ["WEATHERS", "hud", "weather name (shown in the HUD)"],
  ]) {
    const at0 = src.search(new RegExp(`export const ${name}\\s*=\\s*\\[`));
    if (at0 < 0) continue;
    const open = src.indexOf("[", at0);
    for (const s of readArrayStrings(src, open)) {
      add("src/config.js", at(s.index), s.value, where, group);
    }
  }
}

function collectFromContent(src, add) {
  const starts = lineStarts(src);
  const at = (i) => lineOf(starts, i);

  // NOTES — the eight lore notes
  const notesAt = src.indexOf("export const NOTES");
  const loreAt = src.indexOf("export const LANE_LORE");
  if (notesAt >= 0) {
    const stop = loreAt > notesAt ? loreAt : src.length;
    const re = /\b(title|text)\s*:\s*(?=["'`])/g;
    re.lastIndex = notesAt;
    let m;
    while ((m = re.exec(src)) && m.index < stop) {
      const lit = readLiteral(src, re.lastIndex);
      if (!lit) break;
      add("src/content.js", at(m.index), lit.value, `note ${m[1]}`, "notes");
      re.lastIndex = lit.end;
    }
  }

  // LANE_LORE — the title, the note and the station panel, as arrays of lines
  if (loreAt >= 0) {
    const titleRe = /\btitle\s*:\s*(?=["'`])/g;
    titleRe.lastIndex = loreAt;
    const tm = titleRe.exec(src);
    if (tm) {
      const lit = readLiteral(src, titleRe.lastIndex);
      if (lit) add("src/content.js", at(tm.index), lit.value, "LANE_LORE title", "lane");
    }
    for (const prop of ["note", "station"]) {
      const re = new RegExp(`\\b${prop}\\s*:\\s*\\[`, "g");
      re.lastIndex = loreAt;
      const m = re.exec(src);
      if (!m) continue;
      const open = src.indexOf("[", m.index);
      for (const s of readArrayStrings(src, open)) {
        if (!s.value.trim()) continue; // a blank line is a paragraph break
        add("src/content.js", at(s.index), s.value, `LANE_LORE ${prop}`, "lane");
      }
    }
  }
}

function collectFromReadMode(src, add) {
  const starts = lineStarts(src);
  const at = (i) => lineOf(starts, i);

  // PROFILE — the facts Read mode states about the person
  const profile = indexOfBlock(src, "export const PROFILE");
  if (profile >= 0) {
    for (const p of readObjectStrings(src, profile)) {
      add("src/ui/readMode.js", at(p.index), p.value, `Read mode profile field (${p.key})`, "readmode");
    }
  }
  // LINKS — the labels of the four outbound links
  const linksAt = src.search(/export const LINKS\s*=\s*\[/);
  if (linksAt >= 0) {
    const open = src.indexOf("[", linksAt);
    for (const s of readObjectStrings(src, open)) {
      if (s.key !== "label") continue;
      add("src/ui/readMode.js", at(s.index), s.value, "Read mode link label", "readmode");
    }
  }
}

/* ---- the rules that apply to every src file ---------------------- */

// every backtick template literal in a source file, comments and quoted
// strings skipped so an apostrophe in a comment cannot open one
function findTemplateLiterals(src) {
  const out = [];
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "/") {
      const nl = src.indexOf("\n", i);
      i = nl < 0 ? src.length : nl;
      continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end < 0 ? src.length : end + 1;
      continue;
    }
    if (c === '"' || c === "'") {
      const lit = readLiteral(src, i);
      if (lit) i = lit.end - 1;
      continue;
    }
    if (c === "`") {
      const lit = readLiteral(src, i);
      if (!lit) break;
      out.push({ value: lit.value, start: i, contentStart: i + 1 });
      i = lit.end - 1;
    }
  }
  return out;
}

const HTMLISH =
  /<(?:div|span|p|h[1-6]|ul|ol|li|a|b|i|em|strong|kbd|button|label|section|header|footer|nav|dl|dt|dd|canvas|svg|br|hr|input|img|form|table|tr|td|th|small)\b/i;

function collectGeneric(file, src, add) {
  const starts = lineStarts(src);
  const at = (i) => lineOf(starts, i);
  const fallback = FILE_GROUPS[file] || "panels";

  // textContent / innerText — the element on the left decides the group
  const textRe = /([A-Za-z_$][\w$.]*)\s*\.\s*(?:textContent|innerText)\s*=\s*/g;
  let m;
  while ((m = textRe.exec(src))) {
    const lit = readLiteral(src, textRe.lastIndex);
    if (!lit) continue;
    const target = m[1].split(".").slice(-2).join(".") in TARGET_GROUPS
      ? m[1].split(".").slice(-2).join(".")
      : m[1].split(".").pop();
    add(file, at(m.index), lit.value, `textContent assignment (${m[1]}.textContent)`, groupFor(file, target, lit.value));
  }

  // innerHTML — markup, so read the text out of it
  const htmlRe = /([A-Za-z_$][\w$.]*)\s*\.\s*innerHTML\s*=\s*/g;
  while ((m = htmlRe.exec(src))) {
    const lit = readLiteral(src, htmlRe.lastIndex);
    if (!lit) continue;
    if (!HTMLISH.test(lit.value)) {
      add(file, at(m.index), lit.value, `innerHTML assignment (${m[1]}.innerHTML)`, groupFor(file, m[1].split(".").pop(), lit.value));
      continue;
    }
    for (const s of extractHtmlText(lit.value)) {
      add(file, at(htmlRe.lastIndex + 1 + s.index), s.value, `innerHTML — ${s.where}`, groupFor(file, m[1].split(".").pop(), s.value));
    }
  }

  // setLoading(pct, "…") — the loader beats
  const loadRe = /\bsetLoading\(\s*[^,()]+,\s*/g;
  while ((m = loadRe.exec(src))) {
    const lit = readLiteral(src, loadRe.lastIndex);
    if (!lit) continue;
    add(file, at(m.index), lit.value, "loading line", "start");
  }

  // setObjective("…") — the objective pill
  const objRe = /\bsetObjective\(\s*/g;
  while ((m = objRe.exec(src))) {
    const lit = readLiteral(src, objRe.lastIndex);
    if (!lit) continue;
    add(file, at(m.index), lit.value, "objective pill", groupFor(file, "hud.objective", lit.value));
  }

  // the short message that holds the prompt for a couple of seconds
  const flashRe = /promptFlash\s*=\s*\{\s*text:\s*/g;
  while ((m = flashRe.exec(src))) {
    const lit = readLiteral(src, flashRe.lastIndex);
    if (!lit) continue;
    add(file, at(m.index), lit.value, "prompt flash", "prompts");
  }

  // fillText("LANE", …) — labels painted on the minimap canvas
  const fillRe = /\.fillText\(\s*/g;
  while ((m = fillRe.exec(src))) {
    const lit = readLiteral(src, fillRe.lastIndex);
    if (!lit) continue;
    add(file, at(m.index), lit.value, "minimap canvas label", lit.value === "LANE" ? "lane" : "hud");
  }

  // a prompt built into a local first: `text = "E — light this post"`, or a
  // ternary of two prompts spanning the next few lines. Every literal in the
  // statement counts, which is what makes the multi-line form work.
  const varRe = /\b(text|prompt|label|message|hint|title|note)\s*=(?!=)/g;
  while ((m = varRe.exec(src))) {
    const end = statementEnd(src, varRe.lastIndex);
    for (let i = varRe.lastIndex; i < end; i++) {
      const c = src[i];
      if (c !== '"' && c !== "'" && c !== "`") continue;
      const lit = readLiteral(src, i);
      if (!lit) break;
      if (looksLikeCopy(lit.value) && /\s/.test(lit.value)) {
        add(file, at(i), lit.value, `${m[1]} literal`, groupFor(file, "promptEl", lit.value));
      }
      i = lit.end - 1;
    }
    varRe.lastIndex = Math.max(varRe.lastIndex, end);
  }

  // carveArc(canvas, "PRATHAMESH KULKARNI", …) — the words cut into the
  // monument's stone texture, which the player reads in the plaza
  const carveRe = /\bcarveArc\(\s*[^,]+,\s*/g;
  while ((m = carveRe.exec(src))) {
    const lit = readLiteral(src, carveRe.lastIndex);
    if (!lit) continue;
    add(file, at(m.index), lit.value, "monument inscription (carveArc)", "world");
  }

  // E_VERB — the verb the prompt line starts with ("Press" or "Tap")
  const verbRe = /\bE_VERB\s*=\s*([^;\n]+);/g;
  while ((m = verbRe.exec(src))) {
    for (let i = 0; i < m[1].length; i++) {
      const c = m[1][i];
      if (c !== '"' && c !== "'") continue;
      const lit = readLiteral(m[1], i);
      if (!lit) break;
      add(file, at(m.index), lit.value, "prompt verb (E_VERB)", "prompts");
      i = lit.end - 1;
    }
  }

  // any template literal that is really markup (a rendered panel or row)
  for (const t of findTemplateLiterals(src)) {
    if (!HTMLISH.test(t.value)) continue;
    for (const s of extractHtmlText(t.value)) {
      add(file, at(t.contentStart + s.index), s.value, `template literal — ${s.where}`, fallback);
    }
  }

  // `label:` / `title:` / `text:` style properties in the files that hold
  // copy as data, and nowhere else — in the rest they are geometry, colours
  // and shader uniforms
  if (["src/ui/readMode.js", "src/ui/minimap.js"].includes(file)) {
    const propRe = /\b(label|title|text|note|prompt|hint|message|summary)\s*:\s*(?=["'`])/g;
    while ((m = propRe.exec(src))) {
      const lit = readLiteral(src, propRe.lastIndex);
      if (!lit || !looksLikeCopy(lit.value)) continue;
      add(file, at(m.index), lit.value, `"${m[1]}" property`, fallback);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Walking the repo                                                    */
/* ------------------------------------------------------------------ */

function walkJs(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkJs(full, out);
    else if (entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}

export function collectStrings(root = REPO_ROOT) {
  const found = [];
  const seen = new Set();

  const add = (file, line, value, where, group) => {
    const v = collapse(value ?? "");
    if (!v) return;
    const key = `${file}\u0000${line}\u0000${v}`;
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ file, line, value: v, where, group: group || "panels" });
  };

  const htmlPath = path.join(root, "index.html");
  if (existsSync(htmlPath)) {
    try {
      for (const s of collectFromHtml(readFileSync(htmlPath, "utf8"))) {
        add(s.file, s.line, s.value, s.where, s.group);
      }
    } catch {
      /* an unreadable file must not stop the run */
    }
  }

  const files = walkJs(path.join(root, "src")).map((f) =>
    path.relative(root, f).split(path.sep).join("/")
  );

  for (const file of files) {
    let src;
    try {
      src = readFileSync(path.join(root, file), "utf8");
    } catch {
      continue;
    }
    try {
      if (file === "src/config.js") collectFromConfig(src, add);
      else if (file === "src/content.js") collectFromContent(src, add);
      else if (file === "src/ui/readMode.js") collectFromReadMode(src, add);
      collectGeneric(file, src, add);
    } catch {
      /* a file that does not parse is skipped, not fatal */
    }
  }

  found.sort((a, b) => {
    if (a.file !== b.file) return a.file === "index.html" ? -1 : b.file === "index.html" ? 1 : a.file.localeCompare(b.file);
    return a.line - b.line;
  });
  return found;
}

/* ------------------------------------------------------------------ */
/* The markdown                                                        */
/* ------------------------------------------------------------------ */

const CLIP = 120;

function clip(s) {
  return s.length > CLIP ? s.slice(0, CLIP - 1).trimEnd() + "…" : s;
}

function cell(s) {
  return s.replace(/\|/g, "\\|").replace(/`/g, "'");
}

function code(s) {
  return "`" + cell(clip(s)).replace(/`/g, "'") + "`";
}

export function renderMarkdown(strings) {
  const lines = [];
  const counts = new Map(GROUP_ORDER.map((g) => [g, 0]));
  for (const s of strings) counts.set(s.group, (counts.get(s.group) || 0) + 1);
  const files = [...new Set(strings.map((s) => s.file))];

  lines.push("# Volume 3, Chapter 1 — the string inventory");
  lines.push("");
  lines.push(
    "Every string a player can read in the game, with the file and line it is written on."
  );
  lines.push(
    "It covers `index.html` (the loader, the start card, the HUD, the help panel, the"
  );
  lines.push(
    "victory and travel dialogs, the Read-mode overlay) and the `src/**/*.js` files that"
  );
  lines.push(
    "build the rest: the four station panels in `src/config.js`, the eight notes and the"
  );
  lines.push(
    "lane lore in `src/content.js`, the loading beats in `src/main.js` and"
  );
  lines.push("`src/world/city.js`, and the prompts, objective pill and labels in between.");
  lines.push("");
  lines.push(
    "This file is generated. Do not edit it by hand — change the string in the source and"
  );
  lines.push("regenerate:"
  );
  lines.push("");
  lines.push("```sh");
  lines.push("node scripts/strings.mjs > docs/volumes/v3-strings.md");
  lines.push("```");
  lines.push("");
  lines.push(
    `**${strings.length} strings** across ${files.length} files (\`index.html\` and ${files.length - 1} under \`src/\`).`
  );
  lines.push("");
  lines.push(
    `Long strings are clipped at ${CLIP} characters in the table and the grouped list; the full`
  );
  lines.push("text is at the file and line given.");
  lines.push("");
  lines.push("## The table");
  lines.push("");
  lines.push("| file | line | the string | where it appears |");
  lines.push("| --- | --- | --- | --- |");
  for (const s of strings) {
    lines.push(
      `| \`${s.file}\` | ${s.line} | ${code(s.value)} | ${cell(s.where)} |`
    );
  }
  lines.push("");
  lines.push("## Grouped");
  lines.push("");
  lines.push("| group | strings |");
  lines.push("| --- | --- |");
  for (const [id, title] of GROUPS) {
    lines.push(`| ${title} | ${counts.get(id) || 0} |`);
  }
  lines.push("");

  for (const [id, title] of GROUPS) {
    const rows = strings.filter((s) => s.group === id);
    lines.push(`### ${title} — ${rows.length}`);
    lines.push("");
    if (!rows.length) {
      lines.push("_Nothing yet._");
      lines.push("");
      continue;
    }
    for (const s of rows) {
      lines.push(`- ${code(s.value)} — \`${s.file}:${s.line}\` (${s.where})`);
    }
    lines.push("");
  }

  lines.push("## What the script reads, and what it does not");
  lines.push("");
  lines.push("It reads, by regex, the patterns the repo uses for player-facing copy:");
  lines.push("");
  lines.push(
    "- the visible text and the `aria-label` / `alt` / `placeholder` / `title` attributes of `index.html`, plus the `<title>`"
  );
  lines.push(
    "- `textContent` and `innerHTML` assignments in `src/**/*.js`, and any template literal that is markup"
  );
  lines.push(
    "- `STATIONS` (`label`, `guide`, `html`) and `FIRST_STEPS`, `POWERS`, `WEATHERS` in `src/config.js`"
  );
  lines.push(
    "- `NOTES` and `LANE_LORE` in `src/content.js`"
  );
  lines.push(
    "- `PROFILE` and `LINKS` in `src/ui/readMode.js`"
  );
  lines.push(
    "- `setLoading(...)`, `setObjective(...)`, `promptFlash`, `fillText(...)`, `E_VERB`"
  );
  lines.push(
    "- `carveArc(...)` — the inscription cut into the monument's texture in `src/world/city.js`"
  );
  lines.push("");
  lines.push(
    "It does not read: HTML comments, the `<script>` blocks (including the JSON-LD), the"
  );
  lines.push(
    "SEO `<meta>` descriptions and the `console.warn` fallbacks — a player never sees"
  );
  lines.push(
    "them — CSS, the numbers and keys in the code, or any string a file builds at runtime"
  );
  lines.push(
    "out of parts (a template literal that interpolates `${…}` is skipped, since the words"
  );
  lines.push("are not a literal). Files it cannot parse are skipped rather than thrown on.");
  lines.push("");
  lines.push(
    "The `errors` group is every string that reports a setback rather than a step forward"
  );
  lines.push(
    "(the prompt and objective copy that names a loss, an empty oil reserve or a blocked"
  );
  lines.push(
    "action). The game has no crash or WebGL-unsupported message today: when the renderer"
  );
  lines.push("cannot start, nothing is shown to the player. Not stated anywhere in the repo —");
  lines.push("there is simply no such string.");
  lines.push("");
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Entry                                                               */
/* ------------------------------------------------------------------ */

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const strings = collectStrings();
  process.stdout.write(renderMarkdown(strings));
}
