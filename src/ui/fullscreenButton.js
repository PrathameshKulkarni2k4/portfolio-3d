// ---------------------------------------------------------------------------
// M11 — the fullscreen button in the touch layer.
//
// The button is the one control that does not exist everywhere. Android
// Chrome, and desktop browsers, have the Fullscreen API, so the button sits
// next to the other small action buttons and toggles the page in and out of
// fullscreen. iPhone Safari has no page fullscreen at all — the API is simply
// missing — so the button is hidden there rather than shipped dead: a control
// that does nothing is worse than no control.
//
// The toggle itself is not written here. controls.js hands in the game's one
// toggleFullscreen (src/ui/overlays.js), so there is a single place that knows
// how to enter and leave fullscreen.
//
// DOM-only and injectable: the tests hand in their own element and document,
// so nothing here needs a browser.
// ---------------------------------------------------------------------------

/**
 * Is the page-fullscreen API available? iPhone Safari (and older iPad Safari)
 * leaves `document.documentElement.requestFullscreen` undefined.
 */
export function fullscreenSupported(doc) {
  const el = doc && doc.documentElement;
  return !!(el && typeof el.requestFullscreen === "function");
}

/** Is the page in fullscreen right now? */
export function isFullscreen(doc) {
  return !!(doc && doc.fullscreenElement);
}

/**
 * Wire the touch layer's fullscreen button.
 *
 *   const btn = initFullscreenButton({
 *     btn: document.getElementById("btn-fullscreen"),
 *     toggle: toggleFullscreen,          // from src/ui/overlays.js
 *     doc: document,
 *   });
 *
 * Returns `{ supported, visible }` — `visible` is false when the API is
 * missing and the button has been hidden. It stays in the DOM (hidden) rather
 * than being removed, so the layout never shifts and a test can still find it.
 */
export function initFullscreenButton(deps = {}) {
  const {
    btn = null,
    toggle = () => {},
    doc = typeof document !== "undefined" ? document : null,
  } = deps;

  if (!btn) return { supported: false, visible: false };

  if (!fullscreenSupported(doc)) {
    hide(btn);
    return { supported: false, visible: false };
  }

  show(btn);

  const onClick = () => toggle();
  if (btn.addEventListener) btn.addEventListener("click", onClick);

  // the label follows the state, so a screen reader says "Exit fullscreen"
  // while the page is fullscreen and "Fullscreen" when it is not
  const sync = () => {
    const on = isFullscreen(doc);
    if (btn.setAttribute) btn.setAttribute("aria-pressed", on ? "true" : "false");
    if (btn.classList) btn.classList.toggle("is-fullscreen", on);
  };
  sync();
  if (doc && doc.addEventListener) doc.addEventListener("fullscreenchange", sync);

  return {
    supported: true,
    visible: true,
    destroy() {
      if (btn.removeEventListener) btn.removeEventListener("click", onClick);
      if (doc && doc.removeEventListener) doc.removeEventListener("fullscreenchange", sync);
    },
  };
}

function hide(btn) {
  btn.hidden = true;
  if (btn.classList) btn.classList.add("hidden");
  else if (btn.style) btn.style.display = "none";
}

function show(btn) {
  btn.hidden = false;
  if (btn.classList) btn.classList.remove("hidden");
  else if (btn.style) btn.style.display = "";
}
