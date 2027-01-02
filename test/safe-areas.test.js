// ---------------------------------------------------------------------------
// M1 — safe areas and the thumb layout.
//
// The phone controls have to stay out of the notch, the rounded corners and
// the home bar, and every one of them has to be big enough for a thumb. None
// of that can be seen without a real phone, so this file checks the two
// sources of truth instead: the viewport meta in index.html (which is what
// lets the page reach the notch at all) and the rules in src/style.css.
//
// The CSS is parsed, not grepped, so reformatting the file — different
// indentation, one declaration per line or all on one, a comment in the
// middle — does not break these cases.
//
// Nothing here starts a browser.
// ---------------------------------------------------------------------------

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const html = readFileSync(join(ROOT, "index.html"), "utf8");
const css = readFileSync(join(ROOT, "src/style.css"), "utf8");

// --- a small CSS reader -----------------------------------------------------

/** Every rule in the stylesheet as { selector, media, decls }, nested at-rules included. */
function parseRules(src, media = "") {
  const rules = [];
  const text = src.replace(/\/\*[\s\S]*?\*\//g, "");
  let buf = "";
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "{") {
      const prelude = buf.trim();
      buf = "";
      let depth = 1;
      let j = i + 1;
      while (j < text.length && depth > 0) {
        if (text[j] === "{") depth++;
        else if (text[j] === "}") depth--;
        j++;
      }
      const inner = text.slice(i + 1, j - 1);
      if (prelude.startsWith("@")) {
        // @media / @supports / @layer wrap more rules; @keyframes does not
        if (/^@(media|supports|layer)\b/i.test(prelude)) {
          rules.push(...parseRules(inner, media ? `${media} ${prelude}` : prelude));
        }
      } else if (prelude) {
        rules.push({ selector: prelude.replace(/\s+/g, " "), media, decls: decls(inner) });
      }
      i = j;
    } else {
      if (ch !== "}") buf += ch;
      i++;
    }
  }
  return rules;
}

/** A rule body as a { property: value } map. */
function decls(body) {
  const out = {};
  for (const part of body.split(";")) {
    const at = part.indexOf(":");
    if (at === -1) continue;
    const prop = part.slice(0, at).trim().toLowerCase();
    const value = part.slice(at + 1).trim();
    if (prop) out[prop] = value;
  }
  return out;
}

const rules = parseRules(css);

/** Every rule whose selector list contains `selector` exactly (`.stick`, not `.stick-ring`). */
function rulesFor(selector) {
  return rules.filter((r) =>
    r.selector
      .split(",")
      .map((s) => s.trim())
      .includes(selector)
  );
}

/** The one rule for a selector — fails loudly if the stylesheet has none. */
function ruleFor(selector) {
  const found = rulesFor(selector);
  assert.ok(found.length > 0, `src/style.css has no rule for ${selector}`);
  return found[0];
}

/** The first px number in a value, e.g. "calc(22px + env(...))" -> 22. */
function px(value) {
  const m = String(value).match(/(\d+(?:\.\d+)?)px/);
  assert.ok(m, `no px length in "${value}"`);
  return Number(m[1]);
}

const SAFE_AREA = /env\(\s*safe-area-inset-(left|right|bottom|top)\s*(,[^)]*)?\)/;

/** The viewport meta tag's content attribute, whatever order the attributes are in. */
function viewportContent() {
  const tag = html.match(/<meta\b[^>]*\bname\s*=\s*["']viewport["'][^>]*>/i)?.[0];
  assert.ok(tag, "index.html has no viewport meta");
  return tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
}

// --- the cases --------------------------------------------------------------

test("the viewport meta asks for the full screen, notch included", () => {
  const content = viewportContent();
  assert.match(content, /width\s*=\s*device-width/i);
  assert.match(
    content,
    /viewport-fit\s*=\s*cover/i,
    `viewport meta must contain viewport-fit=cover, got "${content}"`
  );
});

test("the stick keeps clear of the notch and the home bar", () => {
  const stick = ruleFor(".stick").decls;
  assert.match(stick.left, /calc\(/, ".stick left should be a calc() offset");
  assert.match(stick.left, SAFE_AREA, ".stick left must use env(safe-area-inset-left, ...)");
  assert.match(stick["bottom"], /calc\(/, ".stick bottom should be a calc() offset");
  assert.match(
    stick["bottom"],
    /env\(\s*safe-area-inset-bottom/,
    ".stick bottom must use env(safe-area-inset-bottom, ...)"
  );
  // the env() call must carry a fallback so old browsers still get a number
  assert.match(stick.left, /env\(\s*safe-area-inset-left\s*,\s*[\d.]+px\s*\)/);
  assert.match(stick["bottom"], /env\(\s*safe-area-inset-bottom\s*,\s*[\d.]+px\s*\)/);
});

test("the action buttons keep clear of the notch and the home bar", () => {
  const act = ruleFor(".act").decls;
  assert.match(act.right, /calc\(/, ".act right should be a calc() offset");
  assert.match(act.right, SAFE_AREA, ".act right must use env(safe-area-inset-right, ...)");
  assert.match(act["bottom"], /calc\(/, ".act bottom should be a calc() offset");
  assert.match(
    act["bottom"],
    /env\(\s*safe-area-inset-bottom/,
    ".act bottom must use env(safe-area-inset-bottom, ...)"
  );

  // the small buttons live in the .touch-actions column: the whole column moves
  // with the safe area, so every button in it does too
  const column = ruleFor(".touch-actions").decls;
  assert.match(column.right, /env\(\s*safe-area-inset-right/);
  assert.match(column["bottom"], /env\(\s*safe-area-inset-bottom/);

  // and the phone-width override of that column keeps the safe-area maths
  const narrow = rulesFor(".touch-actions").filter((r) => /max-width/.test(r.media));
  assert.ok(narrow.length > 0, "no phone-width rule for .touch-actions");
  for (const r of narrow) {
    assert.match(r.decls.right ?? "", /env\(\s*safe-area-inset-right/, `right in ${r.media}`);
    assert.match(
      r.decls["bottom"] ?? "",
      /env\(\s*safe-area-inset-bottom/,
      `bottom in ${r.media}`
    );
  }
});

test("every touch target is at least 48 px", () => {
  const MIN = 48;

  const act = ruleFor(".act").decls;
  assert.ok(px(act.width) >= MIN, `.act width is ${act.width}`);
  assert.ok(px(act.height) >= MIN, `.act height is ${act.height}`);

  const stick = ruleFor(".stick").decls;
  assert.ok(px(stick.width) >= MIN, `.stick width is ${stick.width}`);
  assert.ok(px(stick.height) >= MIN, `.stick height is ${stick.height}`);

  // .act.small is the small action button, and the phone media query shrinks it
  // again — check every rule that sizes it, whatever block it sits in
  const small = rulesFor(".act.small").filter((r) => r.decls.width || r.decls.height);
  assert.ok(small.length > 0, "no rule sizes .act.small");
  for (const r of small) {
    for (const prop of ["width", "height", "min-width", "min-height"]) {
      const value = r.decls[prop];
      if (!value) continue;
      assert.ok(
        px(value) >= MIN,
        `.act.small ${prop} is ${value}${r.media ? ` (${r.media})` : ""}, under ${MIN}px`
      );
    }
  }

  // a floor declared on the base rules, so a later size tweak cannot drop below
  for (const sel of [".act", ".act.small"]) {
    const floors = rulesFor(sel).filter((r) => r.decls["min-width"] || r.decls["min-height"]);
    assert.ok(floors.length > 0, `${sel} should declare a min-width/min-height floor`);
    for (const r of floors) {
      for (const prop of ["min-width", "min-height"]) {
        if (r.decls[prop]) assert.ok(px(r.decls[prop]) >= MIN, `${sel} ${prop} is ${r.decls[prop]}`);
      }
    }
  }
});

test("the middle of the screen stays clear: stick left, buttons right", () => {
  const stick = ruleFor(".stick").decls;
  const act = ruleFor(".act").decls;
  const column = ruleFor(".touch-actions").decls;

  // the stick is anchored to the left edge and the buttons to the right one
  assert.ok(stick.left, ".stick should be anchored with left");
  assert.equal(stick.right, undefined, ".stick should not be anchored to both sides");
  assert.ok(act.right, ".act should be anchored with right");
  assert.equal(act.left, undefined, ".act should not be anchored to both sides");
  assert.ok(column.right, ".touch-actions should be anchored with right");
  assert.equal(column.left, undefined, ".touch-actions should not be anchored to both sides");

  // all three sit at the bottom of the screen, never vertically centred
  for (const [name, d] of [
    [".stick", stick],
    [".act", act],
    [".touch-actions", column],
  ]) {
    assert.ok(d["bottom"], `${name} should be anchored with bottom`);
    assert.equal(d.top, undefined, `${name} should not be anchored to the top`);
  }

  // no control is centred on the screen. (.knob is exempt: it is centred
  // inside the stick, which is itself in the bottom-left corner.)
  const touchLayer = [".touch", ".stick", ".act", ".act.small", ".touch-actions"];
  for (const rule of rules) {
    const sels = rule.selector.split(",").map((s) => s.trim());
    if (!sels.some((s) => touchLayer.includes(s))) continue;
    for (const prop of ["left", "right"]) {
      const v = rule.decls[prop];
      if (v) assert.doesNotMatch(v, /\b50%/, `${rule.selector} ${prop} is centred: ${v}`);
    }
  }
});
