// ---------------------------------------------------------------------------
// M5 — the one-time gesture hint on a phone.
//
// A first visit on a phone gets one small overlay for about three seconds, or
// until the first touch, naming the three gestures: left thumb moves, drag to
// look, E acts. It is shown once and never again.
//
// Where the "seen" flag lives: its own localStorage key (HINT_KEY), not the
// p3d-settings blob. ui/settings.js rewrites that blob from its own object on
// every change, so a flag parked there would be dropped the first time a
// setting moved; a key of its own cannot be overwritten by the settings panel
// and survives "Reset progress" (which clears the save, not the preferences).
//
// DOM-only and clock-injected: the tests hand in their own element, storage
// and timer, so nothing here needs a browser.
// ---------------------------------------------------------------------------

export const HINT_KEY = "p3d-touch-hint-seen";

// the three gestures, in the order the hands meet them: left thumb, drag, E
export const HINT_TEXT = "left thumb moves · drag to look · E acts";

// about three seconds on screen, then it goes on its own
export const HINT_MS = 3000;

/**
 * The hint controller.
 *
 *   const hint = createGestureHint({ el });   // el is #gesture-hint
 *   hint.show();     // true the first time on a phone, false ever after
 *   hint.dismiss();  // the first touch puts it away early
 */
export function createGestureHint(deps = {}) {
  const {
    el = null,
    storage =
      typeof localStorage !== "undefined" && localStorage ? localStorage : null,
    ms = HINT_MS,
    setTimer = (fn, t) => setTimeout(fn, t),
    clearTimer = (id) => clearTimeout(id),
  } = deps;

  let timer = null;
  let visible = false;

  /** Has this phone already been shown the hint? */
  function seen() {
    try {
      return !!(storage && storage.getItem(HINT_KEY));
    } catch {
      return false;
    }
  }

  function markSeen() {
    try {
      if (storage) storage.setItem(HINT_KEY, "1");
    } catch {
      /* private mode or a full quota: the hint shows once per visit, and that
         is the only thing lost */
    }
  }

  function hide() {
    if (timer !== null) {
      clearTimer(timer);
      timer = null;
    }
    visible = false;
    if (!el) return;
    if (el.classList) el.classList.add("hidden");
    else el.style.display = "none";
  }

  /**
   * Show the hint if this phone has never seen it. Returns true when it
   * actually showed, so the caller (and the test) can tell the difference
   * between "first visit" and "seen before".
   */
  function show() {
    if (seen()) {
      hide();
      return false;
    }
    if (!el) return false;
    markSeen();
    visible = true;
    if (el.classList) el.classList.remove("hidden");
    else el.style.display = "";
    if (el.setAttribute) el.setAttribute("aria-hidden", "false");
    if (timer !== null) clearTimer(timer);
    timer = setTimer(() => hide(), ms);
    return true;
  }

  /** The first touch puts it away; the timer does not survive the touch. */
  function dismiss() {
    if (!visible) return false;
    hide();
    return true;
  }

  return {
    show,
    dismiss,
    hide,
    seen,
    isVisible: () => visible,
    HINT_KEY,
    HINT_TEXT,
    HINT_MS: ms,
  };
}
