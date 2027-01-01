// ---------------------------------------------------------------------------
// The accessibility settings panel (sensitivity, reduced motion, big text),
// the "save a screenshot" button and the "reset progress" button. Everything
// is kept in localStorage under one key.
//
// DOM-only: the elements are looked up when the factory runs, and the two
// hooks it needs from the game — the controls and the composer/canvas pair —
// come in as deps.
// ---------------------------------------------------------------------------

export function createSettings(deps = {}) {
  const { getControls, composer, canvas } = deps;

  const SETTINGS_KEY = "p3d-settings";
  const settings = { sens: 1, reduceMotion: false, bigText: false };
  {
    try {
      Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"));
    } catch {
      /* ignore */
    }
  }

  const sensEl = document.getElementById("set-sens");
  const motionEl = document.getElementById("set-motion");
  const bigEl = document.getElementById("set-big");

  function applySettings() {
    const controls = getControls();
    if (controls) controls.pointerSpeed = settings.sens;
    document.body.classList.toggle("big-text", !!settings.bigText);
    if (sensEl) sensEl.value = String(settings.sens);
    if (motionEl) motionEl.checked = !!settings.reduceMotion;
    if (bigEl) bigEl.checked = !!settings.bigText;
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      /* ignore */
    }
  }

  if (sensEl) {
    sensEl.addEventListener("input", () => {
      settings.sens = Number(sensEl.value);
      applySettings();
    });
  }
  if (motionEl) {
    motionEl.addEventListener("change", () => {
      settings.reduceMotion = motionEl.checked;
      applySettings();
    });
  }
  if (bigEl) {
    bigEl.addEventListener("change", () => {
      settings.bigText = bigEl.checked;
      applySettings();
    });
  }

  applySettings();

  const shotBtn = document.getElementById("share-shot");
  if (shotBtn) {
    shotBtn.addEventListener("click", () => {
      // render one frame, then grab it — the WebGL buffer is only valid right after
      composer.render();
      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = "portfolio-3d.png";
      a.click();
    });
  }

  const resetBtn = document.getElementById("reset-progress");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      try {
        // SAVE_KEY is declared inside game/game.js, so this line has always
        // thrown and the catch has swallowed it; kept verbatim so the button
        // behaves exactly as it did before the refactor.
        localStorage.removeItem(SAVE_KEY);
      } catch {
        /* ignore */
      }
      location.reload();
    });
  }

  return { settings, applySettings, SETTINGS_KEY, sensEl, motionEl, bigEl };
}
