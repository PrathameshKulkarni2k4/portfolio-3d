// ---------------------------------------------------------------------------
// M6 — haptics. Three short buzzes for the three moments a phone player needs
// to feel without looking at the screen: a lamp planted, a hit taken, a note
// picked up.
//
// Everything here is a no-op where the Vibration API is missing (iOS Safari has
// no navigator.vibrate at all, desktop browsers mostly do not), and nothing in
// this file can throw: a game loop must never break because a phone refused to
// buzz. The durations are deliberately short — 15 ms reads as a tap, 25 ms as a
// pickup, 40 ms as a hit — because a phone that vibrates for 200 ms feels
// broken, not emphatic.
//
// A leaf module: it imports nothing, so game/ and world/ modules may import it
// (see ARCHITECTURE.md and the LEAVES list in test/wiring.test.js).
// ---------------------------------------------------------------------------

// ms, per event. Frozen so a stray write cannot retune the feel at runtime.
export const HAPTIC_MS = Object.freeze({
  plant: 15,
  hit: 40,
  pickup: 25,
});

// One vibration, guarded twice: navigator may not exist (node, workers) and
// navigator.vibrate may not exist (iOS Safari, desktop). Returns true when the
// API accepted the buzz, false when there was nothing to call or it said no.
export function vibrate(ms) {
  try {
    if (typeof navigator === "undefined") return false;
    if (!navigator || typeof navigator.vibrate !== "function") return false;
    const ok = navigator.vibrate(ms);
    return ok !== false;
  } catch {
    // a blocked or missing API, or a device that refuses the pattern
    return false;
  }
}

export function hapticPlant() {
  return vibrate(HAPTIC_MS.plant);
}

export function hapticHit() {
  return vibrate(HAPTIC_MS.hit);
}

export function hapticPickup() {
  return vibrate(HAPTIC_MS.pickup);
}
