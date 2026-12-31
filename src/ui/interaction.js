// ---------------------------------------------------------------------------
// Interaction: the station panels, the prompt element and what the interact
// key does. Only the DOM — the guide, the car and the pointer lock are handed
// in as deps.
// ---------------------------------------------------------------------------

export function createInteraction(deps) {
  const {
    state,
    sfx,
    car,
    guides,
    setGuideClip,
    getControls,
    getStartEl,
    getMobileActive,
  } = deps;

// the guardian currently woken by an open panel
let activeGuide = null;

  /* ------------------------------------------------------------------ */
  /* Interaction                                                         */
  /* ------------------------------------------------------------------ */

  const promptEl = document.getElementById("prompt");
  const panelGuideEl = document.getElementById("panel-guide");
  const panelEmblemEl = document.getElementById("panel-emblem");
  const panelEl = document.getElementById("panel");
  const panelTitle = document.getElementById("panel-title");
  const panelBody = document.getElementById("panel-body");
  document.getElementById("panel-close").addEventListener("click", closePanel);

  let panelOpen = false;

  function openPanel(st) {
    panelTitle.textContent = st.label;
    panelGuideEl.textContent = st.guide || "";
    panelEmblemEl.textContent = st.label[0];
    panelEl.style.setProperty(
      "--accent",
      "#" + st.color.toString(16).padStart(6, "0")
    );
    panelBody.innerHTML = st.html;
    panelEl.classList.remove("hidden");
    panelOpen = true;
    sfx.panel();

    activeGuide = guides.find((g) => g.st === st) || null;
    if (activeGuide) {
      activeGuide.awake = true;
      setGuideClip(activeGuide, "Wave");
    }
    promptEl.classList.add("hidden");

    getControls().unlock();
  }

  function closePanel() {
    if (!panelOpen) return;
    panelEl.classList.add("hidden");
    panelOpen = false;
    sfx.panel();
    if (activeGuide) {
      activeGuide.awake = false;
      setGuideClip(activeGuide, "Idle");
      activeGuide = null;
    }
    getStartEl().classList.add("hidden");
    if (!getMobileActive()) getControls().lock();
  }
  function tryInteract() {
    if (panelOpen) {
      closePanel();
      return;
    }
    if (state.driving) {
      car.exitCar();
      return;
    }
    if (state.nearCar) {
      car.enterCar();
      return;
    }
    if (state.nearStation) openPanel(state.nearStation);
  }

  return {
    promptEl,
    openPanel,
    closePanel,
    tryInteract,
    isPanelOpen: () => panelOpen,
    getActiveGuide: () => activeGuide,
  };
}
