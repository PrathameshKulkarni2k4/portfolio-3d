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
