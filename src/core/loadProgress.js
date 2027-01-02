// ---------------------------------------------------------------------------
// M8 — loading progress in bytes, and the deferred loader.
//
// Two small helpers that main.js wraps around the one shared GLTFLoader:
//
//   createLoadProgress()   — adds up the bytes of the model files as they
//                            arrive. A loader's progress event carries `loaded`
//                            and, when the server sent a Content-Length,
//                            `total`; the sum of both becomes one percentage
//                            for the loader text ("Waking the ruins… 42%").
//                            A file that arrives with no Content-Length cannot
//                            be measured, so while it is still in flight the
//                            percentage is held at 99 instead of claiming to be
//                            finished.
//   createDeferredLoader() — queues `load()` calls until `start()`, so the car
//                            and the guardians do not compete with the hero for
//                            a phone's bandwidth before the first frame is on
//                            screen.
//
// No three.js, no DOM and no module-level state: both are handed what they need
// and can be tested in node.
// ---------------------------------------------------------------------------

/* ------------------------------------------------------------------ */
/* The percentage, as text on the end of a loading beat                */
/* ------------------------------------------------------------------ */

// "Waking the ruins…" + 42 -> "Waking the ruins… 42%"
export function formatLoaderText(beat, pct) {
  const text = String(beat || "").trim();
  const n = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  return text ? `${text} ${n}%` : `${n}%`;
}

/* ------------------------------------------------------------------ */
/* createLoadProgress — bytes in, one percentage out                   */
/* ------------------------------------------------------------------ */

export function createLoadProgress(deps = {}) {
  const { onUpdate = () => {}, names = [] } = deps;

  // one entry per file: how many bytes have arrived, how many are expected
  // (0 until the server tells us) and whether the file is finished
  const files = new Map();
  const entry = (name) => {
    if (!files.has(name)) files.set(name, { loaded: 0, total: 0, done: false });
    return files.get(name);
  };
  for (const n of names) entry(n);

  let last = -1;

  function percent() {
    let loaded = 0;
    let total = 0;
    let pending = false;
    for (const f of files.values()) {
      // a file with no Content-Length adds nothing to either sum: it is
      // invisible to the maths but still holds the percentage below 100
      if (f.total > 0) {
        loaded += Math.min(f.loaded, f.total);
        total += f.total;
      }
      if (!f.done) pending = true;
    }
    // nothing measured at all: no progress while anything is still in flight,
    // and 100 once every file has arrived
    if (total === 0) return files.size === 0 ? 0 : pending ? 0 : 100;
    const pct = Math.round((loaded / total) * 100);
    return pending ? Math.min(pct, 99) : Math.min(pct, 100);
  }

  function update() {
    const pct = percent();
    if (pct !== last) {
      last = pct;
      onUpdate(pct);
    }
    return pct;
  }

  // the name a file is counted under: the last path segment of its url
  function nameOf(url) {
    return String(url).split(/[?#]/)[0].split("/").pop();
  }

  // one progress event for one file
  function report(url, evt) {
    const f = entry(nameOf(url));
    const loaded = Number(evt && evt.loaded) || 0;
    const total = Number(evt && evt.total) || 0;
    f.loaded = loaded;
    if (total > 0) f.total = total;
    return update();
  }

  // the file arrived (or failed — either way it is no longer in flight)
  function complete(url) {
    const f = entry(nameOf(url));
    f.done = true;
    // a file with no Content-Length has no total to reach: let it count as all
    if (f.total > 0) f.loaded = f.total;
    return update();
  }

  // wrap a loader so every load() it serves feeds the byte counter. Only
  // load() is proxied — that is all the hero, the car and the guardians use.
  function wrapLoader(inner) {
    return {
      load(url, onLoad, onProgress, onError) {
        return inner.load(
          url,
          (result) => {
            complete(url);
            if (onLoad) onLoad(result);
          },
          (evt) => {
            report(url, evt);
            if (onProgress) onProgress(evt);
          },
          (err) => {
            complete(url);
            if (onError) onError(err);
          }
        );
      },
    };
  }

  return {
    percent,
    report,
    complete,
    wrapLoader,
    bytes() {
      let loaded = 0;
      let total = 0;
      for (const f of files.values()) {
        loaded += f.loaded;
        total += f.total;
      }
      return { loaded, total };
    },
    get done() {
      for (const f of files.values()) if (!f.done) return false;
      return files.size > 0;
    },
  };
}

/* ------------------------------------------------------------------ */
/* createDeferredLoader — hold the load() calls until start()          */
/* ------------------------------------------------------------------ */

export function createDeferredLoader(loader, deps = {}) {
  const { onStart = () => {} } = deps;
  const queue = [];
  let started = false;

  const deferred = {
    // queued until start(); after that a load goes straight through
    load(url, onLoad, onProgress, onError) {
      if (started) return loader.load(url, onLoad, onProgress, onError);
      queue.push([url, onLoad, onProgress, onError]);
      return undefined;
    },
    start() {
      if (started) return 0;
      started = true;
      const waiting = queue.splice(0);
      for (const [url, onLoad, onProgress, onError] of waiting) {
        loader.load(url, onLoad, onProgress, onError);
      }
      onStart(waiting.length);
      return waiting.length;
    },
    get started() {
      return started;
    },
    get pending() {
      return queue.length;
    },
  };

  return deferred;
}
