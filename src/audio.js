// ---------------------------------------------------------------------------
// Audio: one WebAudio context, small synthesised effects, the ambience beds
// and the sampled wind / footsteps / drone. No DOM, no three.js.
// ---------------------------------------------------------------------------

import { ASSET_BASE } from "./config.js";

let audioCtx = null;

export function initAudio() {
  if (audioCtx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audioCtx = new AC();
  startAmbience();
  loadSoundFiles();
}

// ---------------------------------------------------------------------------
// M6 — unlocking the context on the first touch.
//
// iOS Safari only lets an AudioContext run if it was created or resumed inside
// a user gesture, and a context created on the start button's click can still
// come up "suspended" on the phone. So the first pointerdown / touchstart
// anywhere on the page resumes it (or creates it, if the start button has not
// been pressed yet) and then the listeners take themselves off — one resume per
// page load, never two.
// ---------------------------------------------------------------------------

// Ask one context to resume, if it is the kind of context that needs it.
// Returns true when resume() was actually called.
export function resumeIfSuspended(ctx) {
  if (!ctx || typeof ctx.resume !== "function") return false;
  if (ctx.state !== "suspended") return false;
  try {
    ctx.resume();
  } catch {
    return false;
  }
  return true;
}

// The context is created if it does not exist yet — creating it inside the
// gesture is what iOS wants — and resumed if it came up suspended.
export function resumeAudio() {
  if (!audioCtx) initAudio();
  return resumeIfSuspended(audioCtx);
}

// Bind the unlock to the window's first gesture. `win` is passed in rather than
// read from the global so the tests can hand it a stub; `ensureAudio` is the
// resume step, injectable for the same reason. Returns a disposer that removes
// the listeners (calling it twice is harmless).
export function installAudioUnlock(win, ensureAudio = resumeAudio) {
  if (!win || typeof win.addEventListener !== "function") return () => {};
  let armed = true;

  const onGesture = () => {
    if (!armed) return;
    armed = false;
    remove();
    try {
      ensureAudio();
    } catch {
      /* audio must never break the touch */
    }
  };

  const remove = () => {
    if (typeof win.removeEventListener !== "function") return;
    win.removeEventListener("pointerdown", onGesture);
    win.removeEventListener("touchstart", onGesture);
  };

  win.addEventListener("pointerdown", onGesture, { passive: true });
  win.addEventListener("touchstart", onGesture, { passive: true });
  return remove;
}

const soundBuffers = {};

async function loadSoundFiles() {
  if (!audioCtx) return;
  for (const name of [
    "wind",
    "step1",
    "step2",
    "step3",
    "drone",
    "rain",
    "thunder",
    "splash1",
    "splash2",
    "splash3",
  ]) {
    try {
      const res = await fetch(`${ASSET_BASE}audio/${name}.wav`);
      const buf = await res.arrayBuffer();
      soundBuffers[name] = await audioCtx.decodeAudioData(buf);
    } catch {
      /* fall back to the synth */
    }
  }
  if (soundBuffers.drone) {
    const music = audioCtx.createBufferSource();
    music.buffer = soundBuffers.drone;
    music.loop = true;
    const g = audioCtx.createGain();
    g.gain.value = 0.22;
    music.connect(g).connect(audioCtx.destination);
    music.start();
  }

  if (soundBuffers.wind) {
    if (windSource) {
      try {
        windSource.stop();
      } catch {
        /* already stopped */
      }
    }
    const src = audioCtx.createBufferSource();
    src.buffer = soundBuffers.wind;
    src.loop = true;
    const g = audioCtx.createGain();
    g.gain.value = 0.55;
    src.connect(g).connect(audioCtx.destination);
    src.start();
    windSource = src;
  }

  // rain: a looping hiss whose level follows the weather
  if (soundBuffers.rain) {
    const src = audioCtx.createBufferSource();
    src.buffer = soundBuffers.rain;
    src.loop = true;
    const g = audioCtx.createGain();
    g.gain.value = 0;
    src.connect(g).connect(audioCtx.destination);
    src.start();
    rainGain = g;
  }
}

export function blip(freq, dur, type = "sine", vol = 0.2, slideTo = null) {
  if (!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type;
  const t0 = audioCtx.currentTime;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g).connect(audioCtx.destination);
  o.start(t0);
  o.stop(t0 + dur);
}

let windSource = null;
let windGain = null;
let rainGain = null;
let engineOsc = null;
let engineGain = null;
let stepTimer = 0;

function startAmbience() {
  if (!audioCtx || windSource) return;

  const len = Math.floor(audioCtx.sampleRate * 2);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

  // wind: looping noise through a low-pass filter
  windSource = audioCtx.createBufferSource();
  windSource.buffer = buf;
  windSource.loop = true;
  const filter = audioCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 380;
  const gain = audioCtx.createGain();
  gain.gain.value = 0.045;
  windGain = gain;
  windSource.connect(filter).connect(gain).connect(audioCtx.destination);
  windSource.start();

  // a quiet clock tick, once a second — the Dark-series hall feel
  setInterval(() => {
    if (!audioCtx || audioCtx.state !== "running") return;
    blip(1400, 0.02, "square", 0.012);
  }, 1000);

  // engine: a sawtooth whose pitch follows the car speed
  engineOsc = audioCtx.createOscillator();
  engineOsc.type = "sawtooth";
  engineOsc.frequency.value = 60;
  engineGain = audioCtx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(engineGain).connect(audioCtx.destination);
  engineOsc.start();
}

export function footstep() {
  if (!audioCtx) return;

  // when it is raining the step is a splash instead of a dry crunch
  const wet = rainGain && rainGain.gain.value > 0.25;
  if (wet && soundBuffers.splash1) {
    const names = ["splash1", "splash2", "splash3"].filter((n) => soundBuffers[n]);
    const src = audioCtx.createBufferSource();
    src.buffer = soundBuffers[names[Math.floor(Math.random() * names.length)]];
    src.playbackRate.value = 0.9 + Math.random() * 0.25;
    const g = audioCtx.createGain();
    g.gain.value = 0.22;
    src.connect(g).connect(audioCtx.destination);
    src.start();
    return;
  }

  if (soundBuffers.step1) {
    const names = ["step1", "step2", "step3"].filter((n) => soundBuffers[n]);
    const src = audioCtx.createBufferSource();
    src.buffer = soundBuffers[names[Math.floor(Math.random() * names.length)]];
    src.playbackRate.value = 0.85 + Math.random() * 0.3;
    const g = audioCtx.createGain();
    g.gain.value = 0.12;
    src.connect(g).connect(audioCtx.destination);
    src.start();
    return;
  }

  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(90 + Math.random() * 30, audioCtx.currentTime);
  g.gain.setValueAtTime(0.02, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
  o.connect(g).connect(audioCtx.destination);
  o.start();
  o.stop(audioCtx.currentTime + 0.12);
}

export const sfx = {
  pickup() {
    blip(660, 0.12, "triangle", 0.25);
    setTimeout(() => blip(990, 0.18, "triangle", 0.22), 90);
  },
  jump() {
    blip(300, 0.18, "sine", 0.16, 620);
  },
  dash() {
    blip(180, 0.2, "sawtooth", 0.12, 520);
  },
  blast() {
    blip(140, 0.22, "square", 0.16, 60);
  },
  hurt() {
    blip(120, 0.25, "sawtooth", 0.2, 60);
  },
  thunder() {
    if (soundBuffers.thunder && audioCtx) {
      const src = audioCtx.createBufferSource();
      src.buffer = soundBuffers.thunder;
      src.playbackRate.value = 0.85 + Math.random() * 0.3;
      const g = audioCtx.createGain();
      g.gain.value = 0.75;
      src.connect(g).connect(audioCtx.destination);
      src.start();
      return;
    }
    blip(55, 0.9, "sawtooth", 0.22, 30);
  },
  panel() {
    blip(520, 0.08, "sine", 0.1);
    setTimeout(() => blip(780, 0.1, "sine", 0.08), 70);
  },
  torch() {
    blip(220, 0.12, "triangle", 0.12, 480);
  },
  sentinel() {
    blip(70, 1.2, "sawtooth", 0.28, 35);
  },
  victory() {
    [523, 659, 784, 1046].forEach((f, i) =>
      setTimeout(() => blip(f, 0.5, "triangle", 0.2), i * 140)
    );
  },
};

// ---- helpers the game loop calls ----

export function updateFootsteps(dt, moving) {
  if (moving) {
    stepTimer -= dt;
    if (stepTimer <= 0) {
      stepTimer = 0.42;
      footstep();
    }
  } else {
    stepTimer = 0;
  }
}

export function updateEngine(driving, carSpeed) {
  if (!engineOsc || !engineGain) return;
  engineGain.gain.value = driving ? 0.035 : 0;
  engineOsc.frequency.value = 55 + Math.abs(carSpeed) * 6;
}

export function setWindLevel(target, dt) {
  if (!windGain) return;
  windGain.gain.value += (target - windGain.gain.value) * Math.min(1, dt * 2);
}

export function setRainLevel(target, dt) {
  if (!rainGain) return;
  rainGain.gain.value += (target - rainGain.gain.value) * Math.min(1, dt * 1.5);
}

let muted = false;
export function toggleMute() {
  if (!audioCtx) return;
  muted = !muted;
  if (muted) audioCtx.suspend();
  else audioCtx.resume();
}
