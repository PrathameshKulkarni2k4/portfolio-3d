// ---------------------------------------------------------------------------
// M7 — the resize path.
//
// On a desktop one `resize` event covers everything. On a phone it does not:
// a rotation fires `orientationchange` (and, on some Androids, no `resize` at
// all), and the iOS URL bar collapsing or expanding changes innerHeight with a
// `visualViewport` resize — the canvas would otherwise keep the height it had
// when the bar was showing, and the picture would stretch. So all three
// listeners go to the same handler.
//
// The handler resizes the renderer, the composer and the bloom buffer. The
// pixel ratio is the one set at startup: `setSize` never touches it, so it is
// deliberately not passed here (M7 — keep the existing ratio).
//
// No DOM, no three.js: everything it touches is handed in, so the node tests
// can stub a window, a renderer and a composer and check the calls.
// ---------------------------------------------------------------------------

// Apply the current window size to the camera, the renderer and the composer,
// then hand the bloom buffer back to the tier's resolution (the composer
// resize puts every pass at the full window size, which is not what the
// quality tier asked for). Returns the size it applied.
export function resizeOnce(deps) {
  const { win, renderer, composer, camera, bloom, applyBloomTier, before } = deps;
  const width = win.innerWidth;
  const height = win.innerHeight;

  if (typeof before === "function") before(width, height);

  if (camera) {
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  if (renderer && typeof renderer.setSize === "function") renderer.setSize(width, height);

  if (composer && typeof composer.setSize === "function") composer.setSize(width, height);

  if (bloom && typeof applyBloomTier === "function") {
    const q = deps.quality;
    const tier = typeof q === "function" ? q() : q;
    applyBloomTier(bloom, width, height, tier);
  }

  return { width, height };
}

// Bind the handler to the three events that change innerWidth/innerHeight on a
// phone (and the one that does on a desktop). Returns the handler, so a caller
// — or a test — can fire it directly.
export function installResize(deps) {
  const { win } = deps;
  const handler = () => resizeOnce(deps);
  const on = (target, type) => {
    if (target && typeof target.addEventListener === "function") {
      target.addEventListener(type, handler);
    }
  };
  on(win, "resize");
  on(win, "orientationchange");
  on(win && win.visualViewport, "resize");
  return handler;
}
