// ---------------------------------------------------------------------------
// Accessibility helpers (milestone M4): the OS reduce-motion default and the
// WCAG contrast maths behind the palette check. Pure functions, no DOM — the
// window is a stub handed in as an argument.
// ---------------------------------------------------------------------------

import test from "node:test";
import assert from "node:assert/strict";
import {
  REDUCED_MOTION_QUERY,
  MIN_CONTRAST,
  MIN_CONTRAST_LARGE,
  prefersReducedMotion,
  resolveReduceMotion,
  relativeLuminance,
  contrastRatio,
  PALETTE_PAIRS,
  paletteReport,
  paletteFailures,
} from "../src/ui/a11y.js";

/* ---- prefers-reduced-motion ------------------------------------------ */

test("the media query is the standard one", () => {
  assert.equal(REDUCED_MOTION_QUERY, "(prefers-reduced-motion: reduce)");
});

test("prefersReducedMotion reads the media query result", () => {
  const asked = [];
  const win = {
    matchMedia: (q) => {
      asked.push(q);
      return { matches: true };
    },
  };
  assert.equal(prefersReducedMotion(win), true);
  assert.deepEqual(asked, ["(prefers-reduced-motion: reduce)"]);
});

test("prefersReducedMotion is false when the OS does not ask for it", () => {
  assert.equal(prefersReducedMotion({ matchMedia: () => ({ matches: false }) }), false);
});

test("prefersReducedMotion is false when matchMedia is missing", () => {
  assert.equal(prefersReducedMotion({}), false);
  assert.equal(prefersReducedMotion(null), false);
  assert.equal(prefersReducedMotion(undefined), false);
});

test("a matchMedia that throws does not turn the game's motion off", () => {
  const win = {
    matchMedia: () => {
      throw new Error("no media queries here");
    },
  };
  assert.equal(prefersReducedMotion(win), false);
});

/* ---- the startup default --------------------------------------------- */

test("with nothing stored, the OS preference decides", () => {
  assert.equal(resolveReduceMotion(undefined, true), true);
  assert.equal(resolveReduceMotion(undefined, false), false);
  assert.equal(resolveReduceMotion(null, true), true);
});

test("an explicit stored choice always wins over the OS preference", () => {
  assert.equal(resolveReduceMotion(false, true), false, "the player unticked the box");
  assert.equal(resolveReduceMotion(true, false), true, "the player ticked the box");
});

test("a non-boolean stored value is ignored, not coerced into a choice", () => {
  assert.equal(resolveReduceMotion("yes", true), true);
  assert.equal(resolveReduceMotion(0, true), true);
});

/* ---- contrast maths --------------------------------------------------- */

test("relative luminance runs from black (0) to white (1)", () => {
  assert.equal(relativeLuminance("#000000"), 0);
  assert.ok(Math.abs(relativeLuminance("#ffffff") - 1) < 1e-9);
  // the 0.03928 knee: mid greys take the power curve, not the linear branch
  assert.ok(relativeLuminance("#808080") > 0.2 && relativeLuminance("#808080") < 0.23);
});

test("contrast ratio of black on white is the maximum, 21:1", () => {
  assert.ok(Math.abs(contrastRatio("#000000", "#ffffff") - 21) < 1e-6);
  assert.equal(contrastRatio("#123456", "#123456"), 1);
});

test("contrast ratio is symmetric and order-independent", () => {
  assert.ok(
    Math.abs(contrastRatio("#ffb347", "#05060a") - contrastRatio("#05060a", "#ffb347")) < 1e-12
  );
});

test("the WCAG thresholds are the AA ones", () => {
  assert.equal(MIN_CONTRAST, 4.5);
  assert.equal(MIN_CONTRAST_LARGE, 3);
});

/* ---- the shipped palette --------------------------------------------- */

test("every palette pair is a real 6-digit hex pair with a minimum", () => {
  for (const p of PALETTE_PAIRS) {
    assert.match(p.fg, /^#[0-9a-f]{6}$/i, `${p.name} fg`);
    assert.match(p.bg, /^#[0-9a-f]{6}$/i, `${p.name} bg`);
    assert.ok(p.min === MIN_CONTRAST || p.min === MIN_CONTRAST_LARGE, p.name);
  }
});

test("no pair in the shipped palette fails its contrast minimum", () => {
  const failing = paletteFailures().map(
    (p) => `${p.name}: ${p.ratio.toFixed(2)} < ${p.min}`
  );
  assert.deepEqual(failing, [], `contrast failures:\n${failing.join("\n")}`);
});

test("paletteReport measures every pair and reports a pass flag", () => {
  const report = paletteReport();
  assert.equal(report.length, PALETTE_PAIRS.length);
  for (const p of report) {
    assert.equal(typeof p.ratio, "number");
    assert.equal(p.pass, p.ratio >= p.min);
  }
  const ink = report.find((p) => p.name === "ink on page");
  assert.ok(ink.ratio > 15, `ink on page measured ${ink.ratio}`);
});

test("a dim colour is caught — the check is not a rubber stamp", () => {
  const bad = paletteReport([{ name: "dim grey", fg: "#64748b", bg: "#0a0705", min: MIN_CONTRAST }]);
  assert.equal(bad[0].pass, false, "#64748b on the start screen background is 4.22:1");
  assert.ok(bad[0].ratio < 4.5);
});
