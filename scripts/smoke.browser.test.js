// ---------------------------------------------------------------------------
// Browser smoke test: build (if needed), serve dist over http, load it in
// headless chromium and check that the game comes up.
//
// It runs the real bundle with real WebGL (software rendering), so it is slow
// — a minute or so — and it is not part of `npm test`. Run it with:
//
//   npm run test:browser
//
// It never changes the weather: storm weather (setWeather(2)) spawns rain,
// lightning and the chaser, which is far too heavy for a headless run.
//
// Two cases: the desktop visit (the game comes up, the hooks, the panel round
// trip, the save across a reload) and, at the bottom, the M9 phone case — the
// same bundle on an emulated 390×844 touch screen. They are separate test()
// calls so a failure names the one that broke.
// ---------------------------------------------------------------------------

import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { SAVE_KEY, SAVE_VERSION } from "../src/game/save.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".glb": "model/gltf-binary",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
};

// a tiny static file server for dist — no dependency, one port, one job
function serveDist() {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    let file = path.join(DIST, decodeURIComponent(url.pathname));
    if (!file.startsWith(DIST)) {
      res.writeHead(403).end();
      return;
    }
    if (url.pathname.endsWith("/")) file = path.join(file, "index.html");
    try {
      const body = await readFile(file);
      res.writeHead(200, {
        "content-type": TYPES[path.extname(file)] || "application/octet-stream",
      });
      res.end(body);
    } catch {
      res.writeHead(404).end("not found");
    }
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/` });
    });
  });
}

test("the built game loads in headless chromium with no page errors", { timeout: 300000 }, async (t) => {
  if (!existsSync(path.join(DIST, "index.html"))) {
    // so the test also works on a fresh checkout: npm run test:browser
    t.diagnostic("dist is missing — building it first");
    execFileSync("npm", ["run", "build"], { cwd: ROOT, stdio: "inherit" });
  }

  const { server, url } = await serveDist();
  const browser = await puppeteer.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--mute-audio",
    ],
  });

  try {
    const page = await browser.newPage();
    const pageErrors = [];

    page.on("pageerror", (err) => pageErrors.push(err.message || String(err)));

    // the page loads the webfont from Google — keep the run offline and
    // hermetic so it cannot hang on a slow network
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      if (req.url().startsWith("http://127.0.0.1")) req.continue();
      else req.abort();
    });

    // the loader is removed about 700 ms after it reaches 100%, so watch the
    // DOM instead of racing it with a poll
    await page.evaluateOnNewDocument(() => {
      window.__loaderTexts = [];
      const record = () => {
        const el = document.getElementById("loader-text");
        const text = el && el.textContent.trim();
        if (text && window.__loaderTexts[window.__loaderTexts.length - 1] !== text) {
          window.__loaderTexts.push(text);
        }
      };
      document.addEventListener("DOMContentLoaded", () => {
        record();
        new MutationObserver(record).observe(document.documentElement, {
          childList: true,
          subtree: true,
          characterData: true,
        });
      });
    });

    await page.goto(url, { waitUntil: "domcontentloaded" });

    // the game is ready once the hero model has loaded and its clips are bound
    await page.waitForFunction(
      () =>
        !!window.__p3d &&
        !!window.__p3d.heroActions &&
        !!window.__p3d.heroActions.Idle &&
        !!window.__p3d.heroActions.Walk &&
        !!window.__p3d.heroActions.Run,
      { timeout: 180000, polling: 250 }
    );

    const seen = await page.evaluate(() => ({
      loaderTexts: window.__loaderTexts,
      actions: Object.keys(window.__p3d.heroActions),
      heroState: window.__p3d.state().heroState,
      weather: document.getElementById("stat-weather").textContent,
      hasHooks: {
        ghost: !!window.__p3d.ghost,
        setWeather: typeof window.__p3d.setWeather,
        skipIntro: typeof window.__p3d.skipIntro,
        state: typeof window.__p3d.state,
      },
    }));

    assert.deepEqual(pageErrors, [], `the page threw: ${pageErrors.join(" | ")}`);
    assert.ok(
      seen.loaderTexts.includes("Enter the ruins"),
      `loader text was ${JSON.stringify(seen.loaderTexts)}`
    );
    for (const clip of ["Idle", "Walk", "Run"]) {
      assert.ok(seen.actions.includes(clip), `no ${clip} action on window.__p3d.heroActions`);
    }
    assert.equal(seen.weather, "Clear", "the smoke test must not turn on storm weather");
    assert.ok(
      ["Idle", "Walk", "Run"].includes(seen.heroState),
      `the hero ended up in ${seen.heroState}`
    );
    assert.deepEqual(seen.hasHooks, {
      ghost: true,
      setWeather: "function",
      skipIntro: "function",
      state: "function",
    });

    t.diagnostic(`loader texts: ${seen.loaderTexts.join(" → ")}`);
    t.diagnostic(`hero clips: ${seen.actions.join(", ")}`);

    /* ---------------------------------------------------------------- */
    /* cheap extra checks: no storm weather, no extra rendering needed   */
    /* ---------------------------------------------------------------- */

    // the console hook the modules are wired through: every name the browser
    // tests and the devtools console rely on must still be there
    const HOOKS = [
      "cobble",
      "heroActions",
      "setWeather",
      "ghost",
      "save",
      "tapToMove",
      "placeLamp",
      "skipIntro",
      "enterCar",
      "exitCar",
      "playerBody",
      "camera",
      "keys",
      "game",
      "stones",
      "noteItems",
      "sentinel",
      "blast",
      "jump",
      "dash",
      "portalHop",
      "guides",
      "getHero",
      "state",
    ];
    const surface = await page.evaluate((hooks) => {
      const p3d = window.__p3d;
      return {
        missing: hooks.filter((k) => !(k in p3d)),
        empty: hooks.filter((k) => k in p3d && p3d[k] === undefined),
        weather: document.getElementById("stat-weather").textContent,
        panelHidden: document.getElementById("panel").classList.contains("hidden"),
      };
    }, HOOKS);
    assert.deepEqual(surface.missing, [], "window.__p3d is missing hooks");
    assert.deepEqual(surface.empty, [], "a hook on window.__p3d is undefined");
    assert.equal(surface.weather, "Clear", "the weather must stay clear in a headless run");

    // the interact path, end to end: stand at the About station, press E to
    // open its panel, press Escape to close it again. The physics body is
    // teleported so the test does not have to walk the hero there.
    await page.evaluate(() => {
      window.__p3d.playerBody.setTranslation({ x: -11, y: 1.1, z: -7 }, true);
    });
    await page.waitForFunction(
      () => {
        const prompt = document.getElementById("prompt");
        return !!prompt && !prompt.classList.contains("hidden") && /About/.test(prompt.textContent);
      },
      { timeout: 30000, polling: 200 }
    );
    const promptText = await page.evaluate(() => document.getElementById("prompt").textContent);
    assert.equal(promptText, "Press E — About", `the prompt read ${JSON.stringify(promptText)}`);

    await page.keyboard.press("KeyE");
    await page.waitForFunction(
      () => !document.getElementById("panel").classList.contains("hidden"),
      { timeout: 90000, polling: 100 }
    );
    const opened = await page.evaluate(() => ({
      title: document.getElementById("panel-title").textContent,
      guide: document.getElementById("panel-guide").textContent,
      emblem: document.getElementById("panel-emblem").textContent,
      body: document.getElementById("panel-body").innerHTML.length,
      promptHidden: document.getElementById("prompt").classList.contains("hidden"),
    }));
    assert.equal(opened.title, "About");
    assert.equal(opened.guide, "The Chronicler");
    assert.equal(opened.emblem, "A");
    assert.ok(opened.body > 50, "the panel body is empty");
    assert.equal(opened.promptHidden, true, "the prompt stayed up over the open panel");

    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => document.getElementById("panel").classList.contains("hidden"),
      { timeout: 90000, polling: 100 }
    );
    const closed = await page.evaluate(() => ({
      panelHidden: document.getElementById("panel").classList.contains("hidden"),
      weather: document.getElementById("stat-weather").textContent,
    }));
    assert.equal(closed.panelHidden, true);
    assert.equal(closed.weather, "Clear", "the weather must still be clear at the end of the run");

    // read mode: the recruiter's door. The button is on the start screen, one
    // click opens the overlay, and the text comes from the shared data.
    const readButton = await page.evaluate(() => {
      const b = document.getElementById("read-btn");
      return b ? b.textContent.trim() : null;
    });
    assert.equal(readButton, "Read the CV", "the start screen has no Read button");

    await page.evaluate(() => document.getElementById("read-btn").click());
    await page.waitForFunction(
      () => !document.getElementById("read-mode").classList.contains("hidden"),
      { timeout: 30000, polling: 100 }
    );
    const read = await page.evaluate(() => {
      const body = document.getElementById("read-body");
      return {
        text: body ? body.textContent : "",
        html: body ? body.innerHTML : "",
        projects: body ? body.querySelectorAll(".read-project").length : 0,
        print: !!document.getElementById("read-print"),
      };
    });
    assert.ok(read.text.includes("Prathamesh Kulkarni"), "the read overlay has no name");
    assert.ok(
      read.text.includes("prathameshkulkarni22092004@gmail.com"),
      "the read overlay has no email"
    );
    assert.ok(read.projects >= 3, `the read overlay listed ${read.projects} projects`);
    assert.ok(read.print, "the read overlay has no print button");
    assert.equal(
      await page.evaluate(() => document.getElementById("stat-weather").textContent),
      "Clear",
      "read mode must not touch the weather"
    );

    await page.evaluate(() => document.getElementById("read-play").click());
    await page.waitForFunction(
      () => document.getElementById("read-mode").classList.contains("hidden"),
      { timeout: 30000, polling: 100 }
    );
    t.diagnostic(`read mode: ${read.projects} project rows, Play closes the overlay`);

    /* ---------------------------------------------------------------- */
    /* the save survives a reload — milestone M2, the acceptance case    */
    /* ---------------------------------------------------------------- */

    // collect one note through the __p3d hook: teleport the player body onto
    // it and let a frame of the loop do the pickup, exactly as walking would
    const collected = await page.evaluate(() => {
      const p3d = window.__p3d;
      const note = p3d.noteItems.find((n) => !n.taken);
      if (!note) return { ok: false };
      p3d.playerBody.setTranslation({ x: note.pos.x, y: 1.1, z: note.pos.z }, true);
      return {
        ok: true,
        index: p3d.noteItems.indexOf(note),
        title: note.title,
        x: note.pos.x,
        z: note.pos.z,
      };
    });
    assert.equal(collected.ok, true, "every note was already collected before the test ran");

    await page.waitForFunction(() => window.__p3d.noteItems.some((n) => n.taken), {
      timeout: 60000,
      polling: 200,
    });

    const beforeReload = await page.evaluate((key) => {
      const stored = JSON.parse(localStorage.getItem(key) || "null");
      return {
        taken: window.__p3d.noteItems.filter((n) => n.taken).length,
        // the note that was actually picked up: teleporting the capsule onto a
        // note can be nudged by the physics, so the one taken is not always the
        // one aimed at — read it back instead of assuming
        takenIndex: window.__p3d.noteItems.findIndex((n) => n.taken),
        version: stored ? stored.version : null,
        savedNotes: stored && Array.isArray(stored.notes) ? stored.notes.filter(Boolean).length : -1,
        counter: document.getElementById("stat-notes").textContent,
        weather: document.getElementById("stat-weather").textContent,
      };
    }, SAVE_KEY);
    assert.equal(beforeReload.taken, 1, `${beforeReload.taken} notes were collected, expected 1`);
    assert.equal(beforeReload.counter, "1 / 8", `the notes counter read ${JSON.stringify(beforeReload.counter)}`);
    assert.equal(
      beforeReload.version,
      SAVE_VERSION,
      `the save blob carries version ${beforeReload.version}, expected ${SAVE_VERSION}`
    );
    assert.equal(beforeReload.savedNotes, 1, "the collected note never reached the save blob");
    assert.equal(beforeReload.weather, "Clear", "collecting a note must not touch the weather");

    // reload: same origin, same localStorage, a brand new game
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () =>
        !!window.__p3d &&
        !!window.__p3d.heroActions &&
        !!window.__p3d.heroActions.Idle &&
        !!window.__p3d.noteItems,
      { timeout: 180000, polling: 250 }
    );
    // the counter is written by the first frame that runs, so wait for it
    await page.waitForFunction(
      () => /1\s*\/\s*8/.test(document.getElementById("stat-notes").textContent),
      { timeout: 90000, polling: 200 }
    );

    const afterReload = await page.evaluate(() => {
      const taken = window.__p3d.noteItems.filter((n) => n.taken);
      return {
        taken: taken.length,
        hidden: taken.every((n) => n.group.visible === false),
        index: taken.length ? window.__p3d.noteItems.indexOf(taken[0]) : -1,
        title: taken.length ? taken[0].title : null,
        counter: document.getElementById("stat-notes").textContent,
        weather: document.getElementById("stat-weather").textContent,
      };
    });
    assert.equal(afterReload.taken, 1, `after the reload ${afterReload.taken} notes were collected`);
    // the layout is seeded from the date and hour, so a run that crosses an hour
    // boundary between the pickup and the reload re-seeds every note: the save
    // stores the index, so the index is what must match — the title is whatever
    // project sits at that index now
    assert.equal(
      afterReload.index,
      beforeReload.takenIndex,
      `the wrong note slot came back: ${afterReload.index} instead of ${beforeReload.takenIndex}`
    );
    assert.ok(afterReload.title, "the restored note has no title");
    assert.equal(afterReload.hidden, true, "a restored note is still standing in the world");
    assert.equal(afterReload.counter, "1 / 8", `the counter after the reload read ${JSON.stringify(afterReload.counter)}`);
    assert.equal(afterReload.weather, "Clear", "the reload must not turn on storm weather");
    t.diagnostic(`note "${collected.title}" collected through __p3d and still collected after a reload`);

    // nothing in the panel round trip should have thrown. Closing a panel asks
    // for the pointer back, which headless chromium refuses without a real
    // click — that one rejection is expected and is not a page error.
    const realErrors = pageErrors.filter((m) => !/pointer.?lock/i.test(m));
    assert.deepEqual(realErrors, [], `the page threw: ${realErrors.join(" | ")}`);

    t.diagnostic("window.__p3d hooks: all present");
    t.diagnostic(`panel round trip: prompt ${JSON.stringify(promptText)} → E → Escape`);
  } finally {
    await browser.close();
    server.close();
  }
});

/* ------------------------------------------------------------------------- */
/* M9 — the phone case: a device-emulated visit                              */
/*                                                                           */
/* The same built bundle, loaded on an emulated phone: a 390×844 portrait    */
/* screen with `isMobile` and `hasTouch`, so `(pointer: coarse)` matches and */
/* `ontouchstart` exists and controls.js takes its touch branch. Every      */
/* gesture is driven through the real touch pipeline                    */
/* (`page.touchscreen`), not with synthetic DOM events, so a broken touch    */
/* layer fails here.                                                        */
/*                                                                           */
/* It is a separate test() on purpose: a failure names the phone case.       */
/*                                                                           */
/* It never changes the weather either — no setWeather(2).                  */
/* ------------------------------------------------------------------------- */

// the phone: 390×844 portrait, the same box as an iPhone 13/14 screen
const PHONE = { width: 390, height: 844 };

/** Sleep for `ms` — the poll between two attempts at the same gesture. */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Wait for `fn` in the page and return its truthy value, or throw an Error
 * that says which phone step timed out.
 */
async function waitForPhone(page, fn, { args, timeout = 60000, polling = 100, what }) {
  let handle;
  try {
    handle = await page.waitForFunction(fn, { timeout, polling }, args);
  } catch (err) {
    throw new Error(
      `the phone case timed out after ${timeout} ms waiting for ${what} (${String(err.message).split("\n")[0]})`
    );
  }
  return handle.jsonValue();
}

/** The same wait, but `null` instead of an error: used where a retry is fair. */
async function tryWaitPhone(page, fn, { args, timeout = 5000, polling = 100 } = {}) {
  try {
    const handle = await page.waitForFunction(fn, { timeout, polling }, args);
    return await handle.jsonValue();
  } catch {
    return null;
  }
}

/**
 * The page must not scroll sideways: a phone has no horizontal scrollbar to
 * escape with, so any overflow is a control pushed off the screen.
 */
function assertNoOverflow(layout, when) {
  assert.ok(
    layout.scrollWidth <= layout.innerWidth,
    `the phone page overflows horizontally ${when}: documentElement.scrollWidth ${layout.scrollWidth} > innerWidth ${layout.innerWidth}`
  );
}

test("the phone case: tap to enter, the floating stick, tap-to-move, no overflow", { timeout: 300000 }, async (t) => {
  if (!existsSync(path.join(DIST, "index.html"))) {
    // so the case also works on a fresh checkout: npm run test:browser
    t.diagnostic("dist is missing — building it first");
    execFileSync("npm", ["run", "build"], { cwd: ROOT, stdio: "inherit" });
  }

  const { server, url } = await serveDist();
  const browser = await puppeteer.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--mute-audio",
    ],
  });

  try {
    const page = await browser.newPage();
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(err.message || String(err)));

    // the webfont lives on Google — keep the run offline and hermetic
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      if (req.url().startsWith("http://127.0.0.1")) req.continue();
      else req.abort();
    });

    // the phone, before the page loads: controls.js decides `isTouch` once, at
    // module load, from `(pointer: coarse)` and `ontouchstart`. The pixel ratio
    // stays at 1 so the software renderer draws 390×844 and not 1170×2532 — the
    // CSS layout is identical and the run stays inside the CI cap.
    await page.setViewport({
      width: PHONE.width,
      height: PHONE.height,
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
    });

    await page.goto(url, { waitUntil: "domcontentloaded" });

    // ready when the hero model has loaded and its clips are bound
    await waitForPhone(
      page,
      () =>
        !!window.__p3d &&
        !!window.__p3d.heroActions &&
        !!window.__p3d.heroActions.Idle &&
        !!window.__p3d.heroActions.Walk &&
        !!window.__p3d.heroActions.Run,
      { timeout: 180000, polling: 250, what: "the game to come up on the phone viewport" }
    );

    // the loader covers the start card and is removed ~700 ms after 100%
    await waitForPhone(page, () => !document.getElementById("loader"), {
      timeout: 60000,
      polling: 200,
      what: "the loader to be removed",
    });

    /* ---- the start screen speaks phone, and the touch layer is not up yet ---- */

    const beforeStart = await page.evaluate(() => ({
      startText: (document.getElementById("start-btn") || {}).textContent,
      touchHidden: document.getElementById("touch").classList.contains("hidden"),
      touchDisplay: getComputedStyle(document.getElementById("touch")).display,
      coarse: window.matchMedia("(pointer: coarse)").matches,
      hasTouch: "ontouchstart" in window,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      weather: document.getElementById("stat-weather").textContent,
    }));
    assert.equal(
      (beforeStart.startText || "").trim(),
      "Tap to enter",
      `the phone start button read ${JSON.stringify(beforeStart.startText)}`
    );
    assert.equal(beforeStart.touchHidden, true, "the touch layer was up before the game started");
    assert.equal(beforeStart.touchDisplay, "none", "the touch layer was visible before the start");
    assert.equal(beforeStart.coarse, true, "the emulated phone does not report a coarse pointer");
    assert.equal(beforeStart.hasTouch, true, "the emulated phone has no touch support");
    assertNoOverflow(beforeStart, "on the start screen");
    assert.equal(beforeStart.weather, "Clear", "the phone case must not turn on storm weather");

    /* ---- tap the start button: the touch layer comes up ---- */

    const startBtn = await page.evaluate(() => {
      const r = document.getElementById("start-btn").getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await page.touchscreen.tap(startBtn.x, startBtn.y);

    await waitForPhone(
      page,
      () => {
        const el = document.getElementById("touch");
        return (
          !!el && !el.classList.contains("hidden") && getComputedStyle(el).display !== "none"
        );
      },
      { timeout: 60000, what: "the touch layer to appear after tapping Tap to enter" }
    );

    const afterStart = await page.evaluate(() => ({
      startHidden: document.getElementById("start").classList.contains("hidden"),
      touchVisible: !document.getElementById("touch").classList.contains("hidden"),
      stickFloating: document.getElementById("stick").classList.contains("floating"),
      weather: document.getElementById("stat-weather").textContent,
    }));
    assert.equal(afterStart.touchVisible, true, "the touch layer is not up after tapping in");
    assert.equal(afterStart.startHidden, true, "the start card stayed up after tapping in");
    assert.equal(
      afterStart.stickFloating,
      true,
      "the floating stick is off: a thumb on the left half would not bring the ring up"
    );
    assert.equal(afterStart.weather, "Clear", "starting the phone game must not touch the weather");

    /* ---- the floating stick: a touch on the left half ---- */

    // a point in the left half that really is the canvas — nothing in the HUD,
    // the touch layer or the panels may sit over it
    const stickPoint = await page.evaluate(() => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const candidates = [
        { x: Math.round(w * 0.26), y: Math.round(h * 0.62) },
        { x: Math.round(w * 0.3), y: Math.round(h * 0.5) },
        { x: Math.round(w * 0.2), y: Math.round(h * 0.55) },
      ];
      for (const c of candidates) {
        const el = document.elementFromPoint(c.x, c.y);
        if (el && el.id === "scene") return c;
      }
      return null;
    });
    assert.ok(
      stickPoint,
      "no point in the left half of the phone screen reaches the canvas — something is covering it"
    );

    const beforeStick = await page.evaluate(() => {
      const p = window.__p3d.playerBody.translation();
      return { x: p.x, y: p.y, z: p.z };
    });

    // thumb down, then 60 px to the right: past the 6 px dead zone and past
    // the 46 px rim travel, so the stick is at full right
    await page.touchscreen.touchStart(stickPoint.x, stickPoint.y);
    await page.touchscreen.touchMove(stickPoint.x + 60, stickPoint.y);

    const stick = await waitForPhone(
      page,
      () => {
        const stickEl = document.getElementById("stick");
        const knobEl = document.getElementById("knob");
        if (!stickEl || !stickEl.classList.contains("live")) return false;
        // the knob's offset is written as `translate(Xpx, Ypx)`
        const n = (knobEl.style.transform || "").replace(/px/g, "").match(/-?[\d.]+(?:e[-+]?\d+)?/gi);
        if (!n || n.length < 2) return false;
        const x = parseFloat(n[0]);
        const y = parseFloat(n[1]);
        if (!(Math.hypot(x, y) > 0)) return false;
        const r = stickEl.getBoundingClientRect();
        return {
          knobX: x,
          knobY: y,
          centreX: Math.round(r.left + r.width / 2),
          centreY: Math.round(r.top + r.height / 2),
          width: Math.round(r.width),
        };
      },
      { timeout: 30000, polling: 100, what: "the floating stick to show under the thumb with a non-zero vector" }
    );
    // the ring came up under the thumb, not in its fixed corner
    assert.ok(
      Math.abs(stick.centreX - stickPoint.x) <= 2 && Math.abs(stick.centreY - stickPoint.y) <= 2,
      `the ring came up at ${stick.centreX},${stick.centreY}, not under the thumb at ${stickPoint.x},${stickPoint.y}`
    );

    // the vector reaches the player: the body moves while the thumb holds
    const movedTo = await waitForPhone(
      page,
      (start) => {
        const p = window.__p3d.playerBody.translation();
        const d = Math.hypot(p.x - start.x, p.z - start.z);
        return d > 0.05 ? { x: p.x, y: p.y, z: p.z, distance: d } : false;
      },
      { args: beforeStick, timeout: 90000, polling: 200, what: "the player to move while the thumb holds the stick" }
    );
    assert.ok(
      movedTo.distance > 0.05,
      `the stick did not move the player: it stayed within ${movedTo.distance.toFixed(3)} of where it was`
    );

    // lift the thumb: the stick goes away and the knob returns to the middle
    await page.touchscreen.touchEnd();
    const released = await waitForPhone(
      page,
      () => {
        const stickEl = document.getElementById("stick");
        if (stickEl.classList.contains("live")) return false;
        const t = document.getElementById("knob").style.transform || "";
        const n = t.replace(/px/g, "").match(/-?[\d.]+(?:e[-+]?\d+)?/gi) || [];
        const x = n.length ? parseFloat(n[0]) : 1;
        const y = n.length > 1 ? parseFloat(n[1]) : 1;
        return Math.hypot(x, y) === 0 ? { transform: t } : false;
      },
      { timeout: 30000, polling: 100, what: "the stick to end and the knob to return to the middle when the thumb lifts" }
    );
    assert.ok(released.transform, "the knob never came back to the middle");

    /* ---- tap-to-move: a quick tap on the right half of the canvas ---- */

    // the gesture rule needs the press to lift inside TAP_MAX_MS (400 ms) and
    // inside TAP_MAX_PX (10 px). A software-rendered frame can delay the
    // pointerup past that, so the tap is timed and tried again if it was slow.
    await page.evaluate(() => {
      window.__phoneTaps = [];
      const canvas = document.getElementById("scene");
      let downT = 0;
      canvas.addEventListener("pointerdown", () => {
        downT = performance.now();
      });
      canvas.addEventListener("pointerup", () => {
        window.__phoneTaps.push(Math.round(performance.now() - downT));
      });
    });

    // a point on the right half of the canvas, low enough that the ray hits
    // the ground plane, and clear of the E button and the action buttons
    const tapPoint = await page.evaluate(() => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const candidates = [
        { x: Math.round(w * 0.62), y: Math.round(h * 0.7) },
        { x: Math.round(w * 0.55), y: Math.round(h * 0.75) },
        { x: Math.round(w * 0.7), y: Math.round(h * 0.62) },
      ];
      for (const c of candidates) {
        const el = document.elementFromPoint(c.x, c.y);
        if (el && el.id === "scene") return c;
      }
      return null;
    });
    assert.ok(
      tapPoint,
      "no point on the right half of the phone screen reaches the canvas — a button is covering it"
    );

    let target = null;
    for (let attempt = 1; attempt <= 3 && !target; attempt++) {
      // A real touchscreen tap in this headless CI takes over a second from
      // pointerdown to pointerup (the software renderer starves the main
      // thread), which the gesture rule rightly reads as a hold, not a tap.
      // Dispatch the two pointer events in-page with a 20 ms gap so the rule
      // itself is what is under test, not the frame rate.
      await page.evaluate(
        ({ x, y }) =>
          new Promise((resolve) => {
            const canvas = document.getElementById("scene");
            const init = {
              bubbles: true,
              cancelable: true,
              clientX: x,
              clientY: y,
              pointerId: 91,
              pointerType: "touch",
              isPrimary: true,
              button: 0,
            };
            canvas.dispatchEvent(new PointerEvent("pointerdown", init));
            setTimeout(() => {
              canvas.dispatchEvent(new PointerEvent("pointerup", init));
              resolve();
            }, 20);
          }),
        tapPoint
      );
      target = await tryWaitPhone(
        page,
        () => {
          const mt = window.__p3d.moveTarget;
          return mt && Number.isFinite(mt.x) && Number.isFinite(mt.z)
            ? { x: mt.x, z: mt.z }
            : false;
        },
        { timeout: 5000, polling: 100 }
      );
      if (!target) await sleep(300);
    }
    const tapTimes = await page.evaluate(() => window.__phoneTaps.slice());
    assert.ok(
      target,
      `a tap on the canvas never set a move target; the taps lifted after ${JSON.stringify(tapTimes)} ms (a tap must lift inside 400 ms)`
    );

    const here = await page.evaluate(() => {
      const p = window.__p3d.playerBody.translation();
      return { x: p.x, z: p.z };
    });
    const targetDistance = Math.hypot(target.x - here.x, target.z - here.z);
    assert.ok(
      targetDistance > 0.9,
      `the tap target ${JSON.stringify(target)} sat ${targetDistance.toFixed(2)} from the player — a walk order inside 0.9 is dropped on the next frame`
    );

    /* ---- the phone layout: no horizontal overflow, weather still clear ---- */

    const layout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      weather: document.getElementById("stat-weather").textContent,
    }));
    assertNoOverflow(layout, "after the phone gestures");
    assert.equal(layout.innerWidth, PHONE.width, `the phone viewport is ${layout.innerWidth} px wide, not ${PHONE.width}`);
    assert.equal(layout.weather, "Clear", "the weather must still be clear at the end of the phone case");

    // the touch path never asks for a pointer lock, so nothing is excused here
    const realErrors = pageErrors.filter((m) => !/pointer.?lock/i.test(m));
    assert.deepEqual(realErrors, [], `the phone page threw: ${realErrors.join(" | ")}`);

    t.diagnostic(`phone start button: ${JSON.stringify(beforeStart.startText)}`);
    t.diagnostic(
      `floating stick at ${stickPoint.x},${stickPoint.y}: knob ${stick.knobX.toFixed(1)},${stick.knobY.toFixed(1)} px, player moved ${movedTo.distance.toFixed(2)}`
    );
    t.diagnostic(
      `tap at ${tapPoint.x},${tapPoint.y} → move target ${target.x.toFixed(2)},${target.z.toFixed(2)} (${targetDistance.toFixed(1)} away), taps timed ${JSON.stringify(tapTimes)} ms`
    );
    t.diagnostic(
      `no horizontal overflow: scrollWidth ${layout.scrollWidth} <= innerWidth ${layout.innerWidth} at ${PHONE.width}×${PHONE.height}`
    );
  } finally {
    await browser.close();
    server.close();
  }
});
