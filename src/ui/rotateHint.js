// ---------------------------------------------------------------------------
// M10 — the landscape nudge.
//
// Portrait is the one-handed layout: the stick sits in the bottom-left thumb
// corner and the action buttons in the bottom-right one, and that is what the
// game is tuned for. Landscape still works (the layout moves the controls out
// of the notch and turns the button column into a row), but a phone on its
// side is a two-handed grip, so the first time a phone is held sideways the
// game says so once, in one line, and then never again.
//
// The line is a nudge, not a gate: it never takes a touch away from the scene
// (the box is pointer-events: none; only its small close button is live), and
// play continues behind it whether it is read, dismissed or ignored.
//
// Where the "seen" flag lives: its own localStorage key (ROTATE_KEY), the same
// way the M5 gesture hint does it — ui/settings.js rewrites the p3d-settings
// blob from its own object on every change, so a flag parked there would be
// dropped the first time a setting moved.
//
// DOM-only and injectable: the tests hand in their own element, storage and
// landscape test, so nothing here needs a browser.
// ---------------------------------------------------------------------------

export const ROTATE_KEY = "p3d-rotate-hint-seen";

// one line, plain words: landscape is fine, portrait is better for one thumb
export const ROTATE_TEXT =
  "Landscape works — turn the phone upright for one-thumb play";

/**
 * Is this a phone lying on its side? Width greater than height on a coarse
 * pointer — the same test the landscape CSS block uses.
 */
export function isLandscapePhone(win) {
  if (!win) return false;
  const coarse =
    typeof win.matchMedia === "function"
      ? !!win.matchMedia("(pointer: coarse)").matches
      : false;
  return coarse && win.innerWidth > win.innerHeight;
}

/**
 * The rotate-hint controller.
 *
 *   const hint = createRotateHint({ el, isLandscape: () => isLandscapePhone(window) });
 *   hint.refresh();  // show it if the phone is on its side and has never seen it
 *   hint.dismiss();  // the close button puts it away for good
 */
export function createRotateHint(deps = {}) {
  const {
    el = null,
    storage =
      typeof localStorage !== "undefined" && localStorage ? localStorage : null,
    isLandscape = () => false,
  } = deps;

  let visible = false;
  // whether this phone had already been shown the line before this page load.
  // Read once, at construction and never again: show() writes the flag, and a
  // second refresh a moment later (a resize, then an orientationchange) must
  // not read the flag it just wrote and take the line back down.
  const alreadySeen = readSeen();
  let dismissed = false;

  /** Has this phone already been shown the landscape line? */
  function readSeen() {
    try {
      return !!(storage && storage.getItem(ROTATE_KEY));
    } catch {
      return false;
    }
  }

  function markSeen() {
    try {
      if (storage) storage.setItem(ROTATE_KEY, "1");
    } catch {
      /* private mode or a full quota: the line shows once per visit, and that
         is the only thing lost */
    }
  }

  function hide() {
    visible = false;
    if (!el) return;
    if (el.classList) el.classList.add("hidden");
    else el.style.display = "none";
  }

  /**
   * Show the line if this phone is in landscape and has never seen it.
   * Returns true only when it actually appeared, so the caller (and the test)
   * can tell "first time on its side" from "seen before" or "upright".
   */
  function show() {
    if (!isLandscape() || dismissed) {
      hide();
      return false;
    }
    if (alreadySeen) {
      hide();
      return false;
    }
    if (!el) return false;
    markSeen();
    visible = true;
    if (el.classList) el.classList.remove("hidden");
    else el.style.display = "";
    return true;
  }

  /** Follow the phone: show it on the first landscape moment, put it away
   *  again when the phone is held upright. */
  function refresh() {
    return show();
  }

  /** The close button: gone now, gone for good (the flag is already written). */
  function dismiss() {
    dismissed = true;
    if (!visible) return false;
    hide();
    return true;
  }

  return {
    show,
    refresh,
    dismiss,
    hide,
    seen: readSeen,
    isVisible: () => visible,
    ROTATE_KEY,
    ROTATE_TEXT,
  };
}
