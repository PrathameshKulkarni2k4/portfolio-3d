// ---------------------------------------------------------------------------
// Accessibility helpers: the bits that can be decided without a browser.
//
// Two small, pure things live here so they can be tested in node:
//
//   1. prefersReducedMotion() / resolveReduceMotion() — the OS-level
//      "reduce motion" preference is a *default* for the game's own setting,
//      not a replacement for it. A player who has never opened the help panel
//      still gets the calmer camera; a player who explicitly unticked the box
//      keeps their choice.
//
//   2. contrastRatio() / PALETTE_PAIRS — the WCAG 2.1 contrast maths and the
//      palette pairs the CSS actually ships, so `npm test` fails if someone
//      dims a text colour below 4.5:1.
//
// No DOM, no three.js: this module imports nothing and reads nothing at load
// time. main.js hands it the `window` it should ask.
// ---------------------------------------------------------------------------

/** The media query the OS preference is read from. */
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Does the OS ask for reduced motion? `win` is the window to ask (main.js
 * passes the real one; tests pass a stub). Anything missing — no matchMedia,
 * a matchMedia that throws — answers `false`, because a broken media query
 * must not silently turn the game's motion off.
 */
export function prefersReducedMotion(win = globalThis.window) {
  if (!win || typeof win.matchMedia !== "function") return false;
  try {
    const mq = win.matchMedia(REDUCED_MOTION_QUERY);
    return !!(mq && mq.matches);
  } catch {
    return false;
  }
}

/**
 * The reduce-motion value to start the game with.
 *
 * `stored` is what localStorage held — a boolean if the player has ever
 * touched the checkbox, otherwise undefined. An explicit choice always wins;
 * with no stored choice the OS preference decides.
 */
export function resolveReduceMotion(stored, prefersReduced) {
  return typeof stored === "boolean" ? stored : !!prefersReduced;
}

/* ------------------------------------------------------------------ */
/* Contrast                                                            */
/* ------------------------------------------------------------------ */

/** WCAG 2.1 minimum for normal-size text (AA). */
export const MIN_CONTRAST = 4.5;

/** WCAG 2.1 minimum for large text and for UI component boundaries (AA). */
export const MIN_CONTRAST_LARGE = 3;

/** WCAG 2.1 relative luminance of a #rrggbb colour. */
export function relativeLuminance(hex) {
  const h = String(hex).replace("#", "");
  const channels = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const linear = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

/** WCAG 2.1 contrast ratio of two #rrggbb colours: 1 (same) … 21 (black/white). */
export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * The palette pairs src/style.css ships, as (text, background) hex pairs.
 * Only pairs whose background is a solid colour are listed: text that sits on
 * a translucent panel over the 3D canvas has no single measurable background
 * and is recorded in docs/accessibility.md as a known gap instead.
 *
 * `composite` names a translucent background already flattened over the page
 * background, so the pair is still a definite colour.
 */
export const PALETTE_PAIRS = [
  { name: "ink on page", fg: "#f1f5f9", bg: "#05060a", min: MIN_CONTRAST },
  { name: "muted on page", fg: "#94a3b8", bg: "#05060a", min: MIN_CONTRAST },
  { name: "accent on page", fg: "#ffb347", bg: "#05060a", min: MIN_CONTRAST },
  // --panel text (#cbd5e1) on rgba(10,12,20,0.92) flattened over #05060a
  { name: "panel body text", fg: "#cbd5e1", bg: "#0a0c14", min: MIN_CONTRAST },
  // the start screen's radial gradient, at its dark end
  { name: "start screen sub", fg: "#94a3b8", bg: "#0a0705", min: MIN_CONTRAST },
  { name: "start screen small print", fg: "#94a3b8", bg: "#0a0705", min: MIN_CONTRAST },
  { name: "start button label", fg: "#ffffff", bg: "#b45309", min: MIN_CONTRAST },
  { name: "start button label (hover)", fg: "#ffffff", bg: "#92400e", min: MIN_CONTRAST },
  { name: "read-play label", fg: "#1b120c", bg: "#ffb347", min: MIN_CONTRAST },
  { name: "read button label", fg: "#ffb347", bg: "#0a0705", min: MIN_CONTRAST },
  // the focus ring is a UI boundary, so it is held to the 3:1 rule
  { name: "focus ring on page", fg: "#ffb347", bg: "#05060a", min: MIN_CONTRAST_LARGE },
];

/** Every pair, with its measured ratio and whether it clears its minimum. */
export function paletteReport(pairs = PALETTE_PAIRS) {
  return pairs.map((p) => {
    const ratio = contrastRatio(p.fg, p.bg);
    return { ...p, ratio, pass: ratio >= p.min };
  });
}

/** Just the pairs that fail, for a test or a docs table. */
export function paletteFailures(pairs = PALETTE_PAIRS) {
  return paletteReport(pairs).filter((p) => !p.pass);
}
