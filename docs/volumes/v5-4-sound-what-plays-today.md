# Volume 5, Chapter 4 — Sound: what plays today

This chapter is the audio of the game in two halves. Sections 1 to 2 are the
inventory: the ten wav files under `public/audio/`, measured off the bytes with
Python's `wave` module and a plain FFT, and the WebAudio layer in
`src/audio.js` read line by line — the `sfx` table, `blip()`, the ambience
start-up path, the fallback chain, and every call site across `src/`. Sections
3 to 5 are what follows from it: a recipe card per sound, the audio rules the
game follows today and the ones it does not, and a ranked list of what to add.

The two halves answer different questions. "What plays" is a fact about the
bytes and the code, and every line of it carries a `file:line`. "How to
regenerate it" is inference, marked **inferred** wherever it appears, because
no generator script exists in the repository and the wav headers carry no
metadata — the numbers in §3 are the numbers that would reproduce what §1
measured, not the code that made the files. Where neither the code nor a
document settles a point, this chapter writes **not stated**.

Written against `volumes/end-to-end` at `b01f73a` ("docs(volumes): V5.3 the VFX
priority list"), 2 January 2027. Volume 5 Chapter 2 is the asset pipeline and
the byte accounting this chapter assumes; Chapter 3 is the VFX priority list and
the ranking method §5 reuses. Neither is repeated here.

---

Sources read: every file under `public/audio/` (headers with Python's `wave`
module, samples with `numpy` and `numpy.fft`, method in §1.1), `src/audio.js`
(266 lines, read in full), `src/config.js`, `src/main.js` (616 lines),
`src/game/loop.js`, `src/game/game.js`, `src/game/wick.js`, `src/game/car.js`,
`src/game/lamps.js`, `src/world/weather.js`, `src/world/notes.js`,
`src/world/secret.js`, `src/ui/controls.js`, `src/ui/interaction.js`,
`src/ui/settings.js`, `index.html`, `ATTRIBUTION.md`, `ARCHITECTURE.md`,
`docs/accessibility.md`, `docs/plan-queue.md`, `docs/playtest.md`,
`docs/first-minute.md`, `test/controls.test.js`, `test/loop.test.js`,
`test/wiring.test.js`, `scripts/` (four files), and
`docs/volumes/v5-2-the-asset-pipeline.md` for the house style.

Two limits on this reading, stated up front. **Nothing here was listened to.**
The sandbox renders at about 0.4 fps and no audio device exists in it, so every
characterisation of a sound is derived from its samples, not from hearing it.
**The clone is shallow** (`git clone --depth 1`), so `git log` on
`public/audio/` returns one commit — the tip — and the history of the wavs
could not be read. Whether an earlier commit ever held a generator is **not
stated**; what this chapter can say is that the current tree does not have one.

---

## 1. The ten wav files, measured

### 1.1 Method

For each file: `wave.open()` for channels, sample width, sample rate and frame
count; `readframes()` decoded as little-endian signed 16-bit and scaled by
1/32768 to ±1. Peak and RMS are over the whole file, in dBFS as
`20·log10(value)`. Crest factor is peak minus RMS in dB. Spectral figures come
from one Hann-windowed `rfft` of the whole file at its own sample rate:
**spectral centroid** is the power-weighted mean frequency, the **85 % rolloff**
is the frequency below which 85 % of the power lies, and the **octave table** in
§1.5 splits the same power into fixed bands. The **envelope** is the RMS of the
file cut into ten equal slices. The **attack** is the sample index of the
largest absolute value; the **decay** is the slope of a least-squares line
through the 10 ms RMS envelope in dB per second, and the **−40 dB point** is
where that envelope first falls 40 dB below its own maximum. Zero crossings per
second is a cheap tonal-vs-noisy indicator.

No figure below is quoted from a document. `docs/perf.md` does not mention
audio at all (a grep for `audio` or `wav` over it finds nothing).

### 1.2 The header facts, all ten identical

Every file is **RIFF/WAVE, mono, 16-bit PCM, 22050 Hz**, uncompressed
(`comptype` `NONE`). Each carries exactly two chunks, `fmt ` and `data`, and
nothing else — no `LIST`/`INFO`, no comment, no producer string, no `smpl`
loop marker. File size is therefore always `44 + 2 × frames`:

| File | Bytes | Frames | Duration | Rate | Channels | Bits |
| --- | --- | --- | --- | --- | --- | --- |
| `drone.wav` | 352,844 | 176,400 | **8.000 s** | 22050 | 1 | 16 |
| `wind.wav` | 264,644 | 132,300 | **6.000 s** | 22050 | 1 | 16 |
| `rain.wav` | 264,644 | 132,300 | **6.000 s** | 22050 | 1 | 16 |
| `thunder.wav` | 141,164 | 70,560 | **3.200 s** | 22050 | 1 | 16 |
| `step1.wav` | 7,100 | 3,528 | **0.160 s** | 22050 | 1 | 16 |
| `step2.wav` | 7,100 | 3,528 | **0.160 s** | 22050 | 1 | 16 |
| `step3.wav` | 7,100 | 3,528 | **0.160 s** | 22050 | 1 | 16 |
| `splash1.wav` | 11,510 | 5,733 | **0.260 s** | 22050 | 1 | 16 |
| `splash2.wav` | 11,510 | 5,733 | **0.260 s** | 22050 | 1 | 16 |
| `splash3.wav` | 11,510 | 5,733 | **0.260 s** | 22050 | 1 | 16 |

The ten total **1,079,126 bytes**, 18.94 % of `public/`'s 5,698,738 bytes — the
figure Volume 5 Chapter 2 §1.2 gives, re-checked here by summing the ten file
sizes. The three steps and the three splashes are the same length and the same
byte count but **not** the same file: all ten MD5 digests differ.

### 1.3 The measured table

dBFS throughout. `RMS` is the whole-file RMS of the samples as stored, before
any playback gain — §1.8 applies the gains `src/audio.js` uses.

| File | Peak | RMS | Crest | Centroid | 85 % rolloff | Zero-crossings/s |
| --- | --- | --- | --- | --- | --- | --- |
| `drone.wav` | −2.87 | −13.46 | 10.58 dB | 68.2 Hz | 82.6 Hz | 123 |
| `wind.wav` | −6.25 | −18.86 | 12.61 dB | 266.5 Hz | 315.2 Hz | 733 |
| `rain.wav` | −5.19 | −23.86 | 18.67 dB | 6056.7 Hz | 9580.5 Hz | 6017 |
| `thunder.wav` | −1.94 | −24.26 | 22.33 dB | 59.4 Hz | 51.9 Hz | 408 |
| `step1.wav` | −2.01 | −20.45 | 18.44 dB | 5538.6 Hz | 9281.2 Hz | 5503 |
| `step2.wav` | −2.09 | −19.93 | 17.84 dB | 5424.1 Hz | 9462.5 Hz | 5606 |
| `step3.wav` | −0.59 | −20.41 | 19.82 dB | 5351.1 Hz | 9293.8 Hz | 5441 |
| `splash1.wav` | −6.02 | −23.82 | 17.80 dB | 6328.9 Hz | 9734.6 Hz | 5852 |
| `splash2.wav` | −6.02 | −24.06 | 18.04 dB | 6149.4 Hz | 9730.8 Hz | 5873 |
| `splash3.wav` | −6.02 | −24.99 | 18.97 dB | 6463.7 Hz | 9846.2 Hz | 6125 |

Three things fall out of the table before any listening:

- **Two of the ten are tonal, eight are noise.** `drone` and `thunder` put most
  of their power below 100 Hz and have low zero-crossing counts (123/s, 408/s);
  the other eight sit at 5–6 kHz centroid with 5,400–6,100 crossings a second,
  which is the signature of broadband noise, not of a tone.
- **The three steps share one shape**, the three splashes share another: within
  the step triple the centroid spans 3.5 % (5,351–5,539 Hz) and the rolloff
  2.0 %, and within the splash triple 5.1 % and 1.2 %, while the peak sample
  differs. They read as three takes of one recipe with different noise, not as
  three different designs.
- **Every splash peaks at exactly 0.500** (sample value 16384 of ±32767), all
  three of them. The steps do not: 0.794, 0.786, 0.934. So the splashes were
  peak-normalised to half scale and the steps were not — which is why the
  splashes sit 4.0 dB lower at the sample peak than the steps do even though
  they play 5.3 dB louder (gain 0.22 against 0.12) and come out 1.3 dB above
  them at the output peak (§1.8).

### 1.4 What each file's samples say about its waveform

Derived from the samples only. Nothing in this section was heard.

**`drone.wav` — a four-partial low tone, no noise.** A least-squares fit of
sines at the four strongest peaks accounts for the file down to a −19.26 dBFS
residual against a −13.46 dBFS signal: 55.0 Hz at amplitude 0.2098, 82.5 Hz at
0.1199, 110.0 Hz at 0.0841, 165.0 Hz at 0.0331. The ratios are 1 : 1.5 : 2 : 3
of 55 Hz, so the reading is a 55 Hz fundamental with a fifth above it and two
harmonics. 97.4 % of the power is below 125 Hz and 0.0 % above 2 kHz. It is not
perfectly steady: the 50 ms envelope swings between −11 and −14 dBFS, and a
spectrum of that envelope peaks at **27.4 Hz** — which is 82.5 − 55.0, so the
wobble is the beat between the fundamental and the fifth, not an LFO. There is
also a DC offset: the mean sample value is −0.00568.

**`wind.wav` — low-passed noise with a slow gust.** Power density falls 5 to 6
dB per octave from 250 Hz up: 42.9 % of the power is below 62.5 Hz, 22.9 % in
the next octave, 15.4 %, 9.2 %, 4.8 %, 2.4 %, 1.3 %, 0.8 % and 0.3 % above
8 kHz — about −5.2 dB/octave between the 250–500 and 500–1k bands. The
strongest spectral peaks are all below 260 Hz (7.2, 48.7, 26.5, 70.5, 86.3,
120.8, 161.5 Hz), which is what a low-pass on noise looks like — many similar
partials, none dominant. The envelope spectrum peaks at **0.33 Hz**, a gust
roughly every three seconds.

**`rain.wav` — noise with a rising spectrum and almost nothing low.** 0.2 %,
0.2 %, 0.5 %, 1.0 %, 2.3 %, 6.9 %, 17.5 %, 40.1 %, 31.4 % across the nine bands.
Divided by each band's width, the power per hertz runs 0.003 %/Hz in the bottom
band, 0.0046 %/Hz at 500 Hz–1 kHz, 0.010 %/Hz at 4–8 kHz and 0.010 %/Hz above
8 kHz: a rise of about 10 dB across the spectrum, i.e. noise tilted away from
the low end rather than flat white. No partial dominates: the ten strongest bins
hold 0.17 % of the power.

**`thunder.wav` — a crack, then a one-way rumble.** 87.7 % of the power is
below 62.5 Hz and the strongest bins are at 0, 22.2, 51.9, 69.4, 91.2 and
113.8 Hz — rumble rather than a tone, though the ten strongest bins hold 31.5 %
of the power, so it is more tonal than `wind` is. The waveform does not begin at
zero: sample 1 is −0.078 and the peak sample (0.800) is 2.1 ms in. The first
0.4 s is a jagged burst (the 10 ms envelope jumps between −12 and −25 dBFS
sample to sample), and after that it is a clean exponential: −12 dB per second,
40 dB down from the envelope maximum at 1.892 s, last tenth of the file at
−56.8 dBFS. The file ends at a non-zero sample value (0.0006) with no fade-out
— it is a one-shot, not a loop, which matches how the code plays it (§2.6).

**`step1.wav` / `step2.wav` / `step3.wav` — 0.16 s noise bursts, hard attack,
−330 dB/s decay.** Peak sample lands at 5.8, 5.1 and 7.7 ms; the envelope is
already 4 dB down by the second tenth and 40 dB down at 129, 126 and 128 ms of a
160 ms file, ending at −64.7, −63.4 and −64.9 dBFS. The spectra are the same
family as `rain`'s: 27.0 %, 26.4 %, 27.5 % of the power above 8 kHz and
19.8 / 18.4 / 18.4 % in the 2–4 kHz band, with under 3 % below 250 Hz. So a
high-passed noise burst with a fast exponential decay — a footstep on dry
ground, as `ATTRIBUTION.md:34` names it.

**`splash1.wav` / `splash2.wav` / `splash3.wav` — 0.26 s noise bursts, softer
attack, slower decay.** Peak sample at 17.1, 18.8 and 22.4 ms — three to four
times later than the steps — and the decay slope is −139, −164 and −188 dB/s
against the steps' −330. The spectra are again the same family (33.6 / 32.9 /
35.4 % above 8 kHz) but with the low end almost completely gone: 0.0 % below
125 Hz in all three, where the steps have 0.8–1.4 %. So the splash is the same
noise recipe with a slower envelope and a higher high-pass corner.

### 1.5 The octave table

Percent of total spectral power, one Hann-windowed `rfft` per file.

| File | 0–62.5 | 62.5–125 | 125–250 | 250–500 | 500–1k | 1–2k | 2–4k | 4–8k | 8–11k |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `drone.wav` | 75.5 | 21.9 | 2.2 | 0.2 | 0.1 | 0.1 | 0.0 | 0.0 | 0.0 |
| `wind.wav` | 42.9 | 22.9 | 15.4 | 9.2 | 4.8 | 2.4 | 1.3 | 0.8 | 0.3 |
| `rain.wav` | 0.2 | 0.2 | 0.5 | 1.0 | 2.3 | 6.9 | 17.5 | 40.1 | 31.4 |
| `thunder.wav` | 87.7 | 5.9 | 3.1 | 1.6 | 0.8 | 0.4 | 0.2 | 0.1 | 0.1 |
| `step1.wav` | 0.4 | 0.4 | 1.5 | 1.7 | 4.7 | 8.5 | 19.8 | 36.2 | 27.0 |
| `step2.wav` | 1.0 | 0.4 | 1.1 | 1.9 | 4.8 | 9.1 | 18.4 | 37.0 | 26.4 |
| `step3.wav` | 0.8 | 0.4 | 1.7 | 2.5 | 5.5 | 10.1 | 18.4 | 32.9 | 27.5 |
| `splash1.wav` | 0.0 | 0.0 | 0.0 | 0.5 | 1.9 | 6.3 | 16.4 | 41.3 | 33.6 |
| `splash2.wav` | 0.0 | 0.0 | 0.0 | 0.2 | 1.5 | 8.5 | 17.5 | 39.3 | 32.9 |
| `splash3.wav` | 0.0 | 0.0 | 0.0 | 0.1 | 1.0 | 5.8 | 17.3 | 40.3 | 35.4 |

The top band stops at 11,025 Hz — the Nyquist limit of a 22050 Hz file.

### 1.6 The envelopes, in ten slices

RMS of each tenth of the file, dBFS. This is the attack-and-decay shape a recipe
has to reproduce.

| File | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `drone.wav` | −13.3 | −10.6 | −10.7 | −11.8 | −13.6 | −15.8 | −16.1 | −16.2 | −16.0 | −16.3 |
| `wind.wav` | −21.7 | −18.9 | −17.9 | −18.0 | −19.3 | −18.0 | −18.1 | −18.1 | −18.9 | −21.6 |
| `rain.wav` | −25.7 | −23.7 | −23.8 | −23.7 | −23.5 | −23.7 | −23.2 | −23.6 | −23.2 | −25.5 |
| `thunder.wav` | −16.3 | −20.7 | −23.6 | −30.4 | −35.5 | −39.4 | −42.5 | −46.4 | −48.3 | −56.8 |
| `step1.wav` | −12.2 | −16.7 | −21.8 | −28.1 | −32.7 | −37.2 | −42.7 | −48.6 | −53.8 | −59.1 |
| `step2.wav` | −11.6 | −16.5 | −22.0 | −27.1 | −32.4 | −37.4 | −42.5 | −48.7 | −53.9 | −58.7 |
| `step3.wav` | −12.3 | −16.3 | −22.6 | −27.8 | −32.4 | −37.4 | −43.5 | −48.2 | −53.9 | −58.8 |
| `splash1.wav` | −17.5 | −18.8 | −22.2 | −25.6 | −29.3 | −33.0 | −36.5 | −40.5 | −43.8 | −47.5 |
| `splash2.wav` | −17.3 | −18.9 | −23.2 | −27.3 | −32.4 | −35.7 | −40.0 | −44.6 | −48.6 | −53.1 |
| `splash3.wav` | −17.8 | −20.1 | −24.6 | −29.1 | −34.4 | −39.5 | −44.2 | −49.3 | −54.2 | −59.4 |

The three beds (`drone`, `wind`, `rain`) have flat middles and a dip at both
ends; the four one-shots (`thunder`, `step*`, `splash*`) are monotone
descending.

### 1.7 Loop seams and fades

`drone`, `wind` and `rain` are played with `loop = true` (`src/audio.js:46`,
`:63`, `:75`), so the two ends have to meet. They do, in the weak sense that
both ends are **zero**: the last sample of each of the three is 0, and each file
opens with a fade from silence. Measured as the first point where a 20 ms RMS
envelope reaches 90 % of the file's median level, and the mirror at the end:

| File | Fade-in | Fade-out starts | Fade-out length |
| --- | --- | --- | --- |
| `drone.wav` | 0.175 s | 7.816 s | 0.184 s |
| `wind.wav` | 0.324 s | 5.614 s | 0.386 s |
| `rain.wav` | 0.245 s | 5.744 s | 0.256 s |

So a loop of `wind.wav` dips about 10 dB and returns twice every 6 s (the dip is
visible in the envelope table above: −21.7 and −21.6 in the first and last
tenths against −18.0 in the middle). Whether that dip is audible as a pulse was
not tested — **not stated**. `thunder.wav` is not a loop and is not faded: it
starts at −0.078 and ends at 0.0006 (§1.4).

### 1.8 The level each sound actually plays at

`src/audio.js` applies a fixed `GainNode` value to each. Peak and RMS in the
right-hand columns are the measured figures from §1.3 plus `20·log10(gain)` —
arithmetic on the measured numbers, not a measurement of the output.

| Sound | Gain (source) | Peak at that gain | RMS at that gain |
| --- | --- | --- | --- |
| `drone.wav`, looped | 0.22 (`src/audio.js:48`) | −16.0 dBFS | −26.6 dBFS |
| `wind.wav`, looped | 0.55 (`src/audio.js:65`) | −11.4 dBFS | −24.1 dBFS |
| `rain.wav`, looped | 0 at start (`:77`), then 1.0 / 0.55 / 0 (`src/game/game.js:648`) | −5.2 / −10.4 dBFS | −23.9 / −29.1 dBFS |
| `thunder.wav` | 0.75 (`src/audio.js:206`) | −4.4 dBFS | −26.8 dBFS |
| `step*.wav` | 0.12 (`:166`) | −20.4 dBFS (step1) | −38.9 dBFS (step1) |
| `splash*.wav` | 0.22 (`:154`) | −19.2 dBFS (splash1) | −37.0 dBFS (splash1) |

`playbackRate` shifts both pitch and length: the steps play at 0.85–1.15×
(`:164`), so 0.139 s to 0.188 s long; the splashes at 0.90–1.15× (`:152`),
0.226 s to 0.289 s; thunder at 0.85–1.15× (`:204`), 2.78 s to 3.77 s. The
thunder sample therefore reaches a −4.4 dBFS peak, the loudest single event in
the mix, and the drone bed sits 20 dB under it at −26.6 dBFS RMS.

### 1.9 There is no generator script

The wavs are committed binaries. Checked, in this order:

- `scripts/` holds exactly four files — `check-budget.mjs`, `make-og.py`,
  `sitemap.mjs`, `smoke.browser.test.js`. None of them writes audio; the only
  script that produces a binary asset is `scripts/make-og.py` (the share card,
  `ATTRIBUTION.md:57`).
- `package.json` has seven scripts (`dev`, `build`, `preview`, `test`,
  `test:watch`, `test:browser`, `check:budget`) and no audio step. A grep for
  `wave`, `struct.pack` or `audio/` across `scripts/` finds only
  `scripts/smoke.browser.test.js`.
- No test under `test/` exercises `src/audio.js` at all: `test/controls.test.js`
  stubs `initAudio` and `toggleMute` (`:123`, `:144`) and `test/loop.test.js`
  stubs `updateFootsteps` and `updateEngine` (`:129`, `:130`); `test/wiring.test.js:30`
  lists `audio.js` as a leaf module siblings may import. Nothing asserts a wav
  exists.
- `git log -- public/audio/` returns one commit, because the clone is shallow
  (§ the opener). A deeper history might hold a script that was deleted; **not
  stated**.

`ATTRIBUTION.md:25`–`26` states that all ten were "generated in this
repository". That claim is not contradicted by anything, and it is not
corroborated by anything either: no script, no metadata in the files, and no
document describes the method. **How the wavs were made is not stated.**

---

## 2. The WebAudio layer — `src/audio.js`, 266 lines, read in full

### 2.1 The file at a glance

One module, one context, no DOM and no three.js (the header comment at
`src/audio.js:1`–`4` says so). Its only import is `ASSET_BASE` from
`src/config.js` (`:6`). It exports `initAudio`, `blip`, `sfx`, `footstep`,
`updateFootsteps`, `updateEngine`, `setWindLevel`, `setRainLevel` and
`toggleMute` — nine exports, of which one (`sfx`) is an object of ten methods.

| Lines | What lives there |
| --- | --- |
| 1–6 | header comment, the `ASSET_BASE` import |
| 8–17 | `audioCtx` and `initAudio()` |
| 19–82 | `soundBuffers` and `loadSoundFiles()` — the ten fetches, then the drone, wind and rain beds |
| 84–97 | `blip()` — the only oscillator generator |
| 99–104 | module state: `windSource`, `windGain`, `rainGain`, `engineOsc`, `engineGain`, `stepTimer` |
| 106–141 | `startAmbience()` — synth wind, the once-a-second tick, the engine oscillator |
| 143–181 | `footstep()` — splash / step / triangle fallback |
| 183–228 | the `sfx` table, ten entries |
| 230–266 | the loop helpers: `updateFootsteps`, `updateEngine`, `setWindLevel`, `setRainLevel`, `toggleMute` |

`src/audio.js` is a leaf: it imports only `config.js`, which is the rule
`ARCHITECTURE.md:65`–`68` states and `test/wiring.test.js:30` enforces. Every
module that needs a sound is handed the `sfx` object as a dependency rather than
importing it (`ARCHITECTURE.md:149`).

### 2.2 `initAudio()` — the only door in

```text
10  export function initAudio() {
11    if (audioCtx) return;                       // idempotent
12    const AC = window.AudioContext || window.webkitAudioContext;
13    if (!AC) return;                            // no context, no audio, no error
14    audioCtx = new AC();
15    startAmbience();
16    loadSoundFiles();
17  }
```

`initAudio()` is called from exactly one place: the start button's click
handler, `src/ui/controls.js:87`, before `game.started` is set at `:89`. There
is no other `new AudioContext` in `src/` and none in `index.html`. That single
call site is what makes `docs/accessibility.md:51`'s row 1.19 ("No autoplaying
audio") a pass: nothing creates the context before the player clicks Start.
`test/controls.test.js:253`–`260` asserts the click calls it once.

Because line 11 returns early when a context exists, a second click cannot start
a second ambience. `startAmbience()` guards itself as well, at `:107`.

### 2.3 `loadSoundFiles()` — the ten fetches and the three beds

Lines 21–82. A `for` loop over the ten names, in the order `wind`, `step1`,
`step2`, `step3`, `drone`, `rain`, `thunder`, `splash1`, `splash2`, `splash3`
(`:23`–`34`), fetching `` `${ASSET_BASE}audio/${name}.wav` `` (`:36`),
`res.arrayBuffer()` (`:37`), `audioCtx.decodeAudioData(buf)` (`:38`), stored in
`soundBuffers[name]` (`:19`). The whole body is in a `try` whose `catch` is
empty — comment: `/* fall back to the synth */` (`:39`–`41`). Note that the
fetch is **not** checked for `res.ok`: a 404 body fails in `decodeAudioData` and
lands in the same catch.

Then three beds, each guarded on its own buffer:

| Bed | Lines | Source | Gain | Loop |
| --- | --- | --- | --- | --- |
| drone | `:43`–`51` | `soundBuffers.drone` | **0.22** (`:48`) | yes (`:46`) |
| wind | `:53`–`69` | `soundBuffers.wind` | **0.55** (`:65`) | yes (`:63`) |
| rain | `:72`–`81` | `soundBuffers.rain` | **0** (`:77`) | yes (`:75`) |

The wind block first stops the synth wind it is replacing (`:54`–`60`, in a
`try` for "already stopped") and then reassigns `windSource` (`:68`). The rain
block keeps its `GainNode` in `rainGain` (`:80`) so the weather can move it; the
drone block keeps nothing — its gain is never touched again, and there is no
`setDroneLevel`.

The loop is sequential with `await` inside, so the ten decode in order; the
drone, wind and rain beds start only after the **last** name, `splash3`, has
been fetched. Whether a slow network can leave the drone silent for a second or
two: it can, and the code does not hide it — **not stated** as a behaviour in
any doc, but the ordering is plain at `:23`–`34` and `:43`.

### 2.4 `startAmbience()` — the synth wind, the tick, the engine

Lines 106–141. Guarded by `if (!audioCtx || windSource) return` (`:107`). It
builds one 2-second buffer of **white noise** — `Math.floor(sampleRate * 2)`
frames, mono, each sample `Math.random() * 2 - 1` (`:109`–`112`) — and then:

1. **Synth wind** (`:115`–`125`): that noise, looping, through a `lowpass`
   `BiquadFilterNode` at **380 Hz** (`:119`–`120`) and a gain of **0.045**
   (`:122`), into `audioCtx.destination`. `windGain` is this gain (`:123`). No
   `Q` is set — the default applies.
2. **The tick** (`:127`–`131`): a `setInterval` every **1000 ms** that, only
   while `audioCtx.state === "running"`, calls
   `blip(1400, 0.02, "square", 0.012)` — 1400 Hz square, 20 ms, volume 0.012.
   The comment at `:127` calls it "a quiet clock tick, once a second — the
   Dark-series hall feel". The interval handle is never stored and never
   cleared.
3. **The engine** (`:133`–`140`): a `sawtooth` oscillator at **60 Hz** (`:136`)
   into a gain of **0** (`:138`), started immediately. It is silent until
   `updateEngine` raises it.

Nothing here is filtered by `prefers-reduced-motion`; the module does not read
any media query.

### 2.5 `blip()` — the one generator

Lines 84–97, exported (`:84`). Signature and defaults:

```text
84  export function blip(freq, dur, type = "sine", vol = 0.2, slideTo = null)
```

| Step | Line | What it does |
| --- | --- | --- |
| bail out | `:85` | `if (!audioCtx) return` — silent no-op before Start |
| build | `:86`–`88` | one `OscillatorNode`, one `GainNode`, `o.type = type` |
| start time | `:89` | `t0 = audioCtx.currentTime` |
| pitch | `:90` | `o.frequency.setValueAtTime(freq, t0)` |
| slide | `:91` | if `slideTo` is truthy, `exponentialRampToValueAtTime(slideTo, t0 + dur)` — the pitch glides across the whole note |
| level | `:92` | `g.gain.setValueAtTime(vol, t0)` |
| decay | `:93` | `exponentialRampToValueAtTime(0.001, t0 + dur)` — a linear-in-dB fade to 0.001, i.e. to −60 dBFS |
| out | `:94` | `o.connect(g).connect(audioCtx.destination)` — straight to the destination, no bus, no filter |
| stop | `:95`–`96` | `o.start(t0)`, `o.stop(t0 + dur)` |

So every `blip` is: an oscillator at a fixed waveform, a fixed starting level,
an exponential decay to 0.001 over its own duration, an optional exponential
pitch glide, and an immediate stop at the end. There is no attack ramp — the
level starts at `vol` on the first sample, which is the one thing that can click
when `vol` is not small. The decay to a floor of 0.001 means a quiet blip
(volume 0.012, the tick) covers only 21.6 dB of range while a loud one (volume
0.28, `sfx.sentinel`) covers 49 dB.

`blip` has 15 call sites: 12 inside the `sfx` table (`:185`, `:186`, `:189`,
`:192`, `:195`, `:198`, `:211`, `:214`, `:215`, `:218`, `:221`, `:225`), the tick
at `:130`, the night cricket at `src/game/loop.js:294`, and the sentinel shot at
`src/game/game.js:252`. The dry footstep fallback (`:172`–`180`) builds its own
oscillator rather than calling `blip`.

### 2.6 The `sfx` table, every entry

`src/audio.js:183`–`228`. Ten methods. `freq` and `slide` in Hz, `dur` in
seconds, `vol` is the `GainNode` value at t0.

| # | `sfx.` | Lines | Waveform | Freq → slide | Dur | Vol | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `pickup()` | 184–187 | triangle ×2 | 660, then 990 | 0.12 s, then 0.18 s | 0.25, then 0.22 | second note `setTimeout` 90 ms (`:186`) |
| 2 | `jump()` | 188–190 | sine | 300 → **620** | 0.18 s | 0.16 | rising glide (`:189`) |
| 3 | `dash()` | 191–193 | sawtooth | 180 → **520** | 0.20 s | 0.12 | rising glide (`:192`) |
| 4 | `blast()` | 194–196 | square | 140 → **60** | 0.22 s | 0.16 | falling glide (`:195`) |
| 5 | `hurt()` | 197–199 | sawtooth | 120 → **60** | 0.25 s | 0.20 | falling glide (`:198`) |
| 6 | `thunder()` | 200–212 | sample, else sawtooth | sample; fallback 55 → **30** | 3.2 s sample; 0.9 s fallback | 0.75 sample (`:206`); 0.22 fallback (`:211`) | the only `sfx` entry that reads a buffer |
| 7 | `panel()` | 213–216 | sine ×2 | 520, then 780 | 0.08 s, then 0.10 s | 0.10, then 0.08 | second note 70 ms later (`:215`) |
| 8 | `torch()` | 217–219 | triangle | 220 → **480** | 0.12 s | 0.12 | rising glide (`:218`) |
| 9 | `sentinel()` | 220–222 | sawtooth | 70 → **35** | **1.2 s** | **0.28** | the longest and loudest synth note (`:221`) |
| 10 | `victory()` | 223–227 | triangle ×4 | 523, 659, 784, 1046 | 0.5 s each | 0.20 each | a four-note arpeggio, one note every 140 ms (`:225`) |

The `thunder()` sample branch (`:201`–`209`) plays `soundBuffers.thunder` with
`playbackRate` 0.85 + `Math.random()` × 0.3 (`:204`) at gain 0.75 (`:206`), and
returns. If the buffer is missing it falls through to `blip(55, 0.9, "sawtooth",
0.22, 30)` (`:211`) — a low falling sawtooth. This is the only place the sample
and the synth are two versions of the same sound.

**`sfx.ignite` does not exist.** `src/game/wick.js:227` calls
`if (sfx?.ignite) sfx.ignite(); else if (sfx?.pickup) sfx.pickup();`. The `sfx`
object has no `ignite` key (`src/audio.js:183`–`228`), so the guard is always
false and lighting a lamp plays `pickup` — the 660/990 Hz triangle chime, the
same sound a collectible makes. Whether an `ignite` was intended is **not
stated**; the call site is written as if it might exist.

### 2.7 The four synth sounds that are not in `sfx`

| Sound | Site | Waveform | Freq | Dur | Vol | When |
| --- | --- | --- | --- | --- | --- | --- |
| the clock tick | `src/audio.js:130` | square | 1400 | 0.02 s | 0.012 | every 1000 ms, only while the context is `running` |
| the night cricket | `src/game/loop.js:294` | sine | 1700 + `Math.random()` × 900 → **1700–2600** | 0.05 s | 0.02 | each frame after dark, with probability `dt × 0.7`; the guard is `skyState.nightFactor > 0.5` (`:293`) |
| the sentinel shot | `src/game/game.js:252` | square | 180 → **80** | 0.18 s | 0.14 | inside `fireSentinelShot()` (`:240`) |
| the dry footstep fallback | `src/audio.js:172`–`180` | triangle | 90 + `Math.random()` × 30 → **90–120** | 0.1 s decay, stopped at 0.12 s | 0.02 | only if no `step*.wav` decoded |

The cricket is the only sound whose trigger is a per-frame random draw: at 60 fps
and `dt × 0.7` the expected rate is 0.7 chirps per second. At the sandbox's
0.4 fps it is one draw per 2.5 s — no measurement of the real rate was made
(**not stated**).

### 2.8 `footstep()` — the three-way chain

Lines 143–181, exported. In order:

1. **Wet test** (`:147`): `const wet = rainGain && rainGain.gain.value > 0.25;`
   — read off the live rain gain, so it is the *smoothed* level (§2.11), not the
   weather enum.
2. **Splash** (`:148`–`158`): if `wet` and `soundBuffers.splash1` exists, pick a
   random name from the splash variants that decoded (`:149`), `playbackRate`
   0.9 + `Math.random()` × 0.25 (`:152`), gain **0.22** (`:154`), one-shot, and
   return.
3. **Step** (`:160`–`170`): else if `soundBuffers.step1` exists, pick a random
   step variant (`:161`), `playbackRate` 0.85 + `Math.random()` × 0.3 (`:164`),
   gain **0.12** (`:166`), return.
4. **Fallback** (`:172`–`180`): a triangle at 90–120 Hz (`:175`), gain 0.02
   (`:176`), exponential decay to 0.001 over 0.1 s (`:177`), stopped at 0.12 s
   (`:180`).

Both sample branches guard on the **first** name only (`splash1`, `step1`) and
then filter the list to whatever decoded — so a partial decode plays the subset,
and a total failure plays the triangle. The gain is fixed per branch: the step
is 5 dB quieter than the splash (0.12 against 0.22), on top of the samples' own
levels (§1.8).

### 2.9 `updateFootsteps(dt, moving)` — the 0.42 s timer

Lines 232–242. Module state `stepTimer` (`:104`), initialised to 0.

- `moving` true: `stepTimer -= dt`; if it is `<= 0`, set it to **0.42** (`:236`)
  and call `footstep()` (`:237`).
- `moving` false: `stepTimer = 0` (`:240`), so the next step after a stop is
  immediate.

At a fixed 60 fps that is one step every 0.42 s, about 2.4 a second. The call
site passes the condition, not a flag:
`src/game/loop.js:298`–`301` calls it with
`!state.driving && state.heroSpeed > 0.5 && state.charCtrl.computedGrounded()` —
so walking, not driving, faster than 0.5, and on the ground. Sprinting does not
shorten the interval: the timer is a constant 0.42 s regardless of speed. The
`0.5` threshold and the `0.42` are the only two numbers; neither is in
`src/config.js`.

### 2.10 `updateEngine(driving, carSpeed)` — the drone that follows the car

Lines 244–248. Returns immediately if either `engineOsc` or `engineGain` is
null (`:245`). Otherwise, every call:

- `engineGain.gain.value = driving ? 0.035 : 0` (`:246`) — a hard switch, no
  ramp;
- `engineOsc.frequency.value = 55 + Math.abs(carSpeed) * 6` (`:247`) — a
  sawtooth that starts at 55 Hz at rest and rises 6 Hz per unit of speed.

`carSpeed` is `state.carSpeed` (`src/game/loop.js:302`). The frequency is written
straight to the AudioParam with no `setTargetAtTime`, so the pitch steps once
per frame rather than gliding; at 60 fps the steps are small. What `carSpeed`'s
units are is a `src/game/car.js` question and **not stated** in this chapter's
sources; the code here only says the multiplier is 6 Hz per unit. The oscillator
runs from `startAmbience()` (`:140`) for the whole session at gain 0 when the
player is on foot.

### 2.11 `setWindLevel` / `setRainLevel` — two one-line smoothers, and a bug

```text
250  export function setWindLevel(target, dt) {
251    if (!windGain) return;
252    windGain.gain.value += (target - windGain.gain.value) * Math.min(1, dt * 2);
253  }
254
255  export function setRainLevel(target, dt) {
256    if (!rainGain) return;
257    rainGain.gain.value += (target - rainGain.gain.value) * Math.min(1, dt * 1.5);
258  }
```

Both are one-pole smoothers: move a fraction `min(1, dt × k)` of the way to the
target each call, with `k = 2` for wind and `k = 1.5` for rain. Both are called
once per frame from `src/game/game.js:647`–`648`, with targets chosen from the
weather index:

| `getWeather()` | wind target | rain target |
| --- | --- | --- |
| 0 (clear) | 0.045 | 0 |
| 1 (rain) | 0.09 | 0.55 |
| 2 (storm) | 0.14 | 1 |
| 3 (fog) | 0.045 | 0 |
| 4 (snow) | 0.045 | 0 |

(The code is a nested ternary: `getWeather() === 2 ? … : getWeather() === 1 ? … :
0.045` at `:647`, and `=== 2 ? 1 : === 1 ? 0.55 : 0` at `:648`. Weather 3 and 4
fall into the last branch. The weather names are from `index.html:178`.)

**The wind smoother has nothing to move once the wav decodes.** `windGain` is
set once, at `src/audio.js:123`, to the gain of the *synthesised* wind built in
`startAmbience()` at 0.045. `loadSoundFiles()` then builds a **new** `GainNode`
for the sampled wind at `:64`–`65` (value 0.55) and never assigns it to
`windGain`. So after the ten wavs decode, `setWindLevel` writes to the gain of a
`BufferSource` that was stopped at `:56`. The sampled wind plays at a fixed 0.55
in every weather, and the wind targets 0.045 / 0.09 / 0.14 at
`src/game/game.js:647` reach nothing. If the wav fails to load, the smoother
works — on the 380 Hz low-passed noise at 0.045. `rainGain` does not have this
problem: it is assigned to the sampled rain's gain at `:80`, and the rain target
therefore does move the sampled rain. But if `rain.wav` fails to decode there is
no synth rain to fall back to at all, and `setRainLevel` returns at `:256` — the
`rainGain &&` guard in `footstep()` at `:147` then keeps every step dry.

Neither behaviour is written down in any document. It is read off the code and
is checkable at the lines named.

### 2.12 `toggleMute()`

Lines 260–266. A module-local `muted` flag (`:260`), flipped at `:263`; muted
calls `audioCtx.suspend()` (`:264`), unmuted `audioCtx.resume()` (`:265`).
`if (!audioCtx) return` at `:262` — **before** the flag flips, so pressing `N` on
the start screen, where the context does not yet exist, neither mutes nor arms a
mute for later. The flag is not exported, there is no `isMuted()`, and nothing in
the DOM reflects it: no class, no label, no icon. The only UI statement of the
feature is the help row at `index.html:183` — `<kbd>N</kbd><span>Mute / unmute
all sound</span>`.

Suspending the context also silences the tick, because the interval callback
checks `audioCtx.state !== "running"` and returns (`:129`). Suspending does not
clear the interval; the timer keeps firing and returning.

### 2.13 Every call site, across `src/`

| Sound / function | Defined | Called from |
| --- | --- | --- |
| `initAudio()` | `src/audio.js:10` | `src/ui/controls.js:87` (start button click); imported at `src/main.js:29`, handed to controls at `src/main.js:449` |
| `blip()` | `src/audio.js:84` | `src/audio.js:130` (tick), `src/audio.js:185`–`225` (inside `sfx`); `src/game/game.js:252` (sentinel shot, imported at `:10`); `src/game/loop.js:294` (cricket); imported at `src/main.js:30`, handed to the loop at `src/main.js:552` |
| `sfx.pickup()` | `:184` | `src/game/game.js:418` (a stone collected), `src/world/notes.js:138` (a note collected), `src/world/secret.js:60` (the secret relic), `src/game/lamps.js:167` (a lamp planted), `src/game/wick.js:166` (oil drawn), `src/game/wick.js:228` (fallback when `sfx.ignite` is absent) |
| `sfx.jump()` | `:188` | `src/game/game.js:442` |
| `sfx.dash()` | `:191` | `src/game/game.js:451` (the dash), `:322` (the Aegis shield absorbing a hit), `:511` (portal hop) |
| `sfx.blast()` | `:194` | `src/game/game.js:459` |
| `sfx.hurt()` | `:197` | `src/game/game.js:329`, `src/game/wick.js:251` |
| `sfx.thunder()` | `:200` | `src/world/weather.js:66` (a lightning strike) |
| `sfx.panel()` | `:213` | `src/ui/interaction.js:47` (a station panel opens), `:63` (it closes) |
| `sfx.torch()` | `:217` | `src/ui/controls.js:74` (`T` key), `src/ui/controls.js:286` (gamepad Y) |
| `sfx.sentinel()` | `:220` | `src/game/game.js:429` (the sentinel wakes), `:585` (it charges), `src/game/car.js:174` (the storm chaser appears) |
| `sfx.victory()` | `:223` | `src/game/game.js:520` |
| `sfx.ignite()` | — | `src/game/wick.js:227` — **no such key** (§2.6) |
| `footstep()` | `:143` | `src/audio.js:237` only (inside `updateFootsteps`); imported at `src/main.js:32` and **never used** there |
| `updateFootsteps()` | `:232` | `src/game/loop.js:298`; imported at `src/main.js:34`, handed on at `src/main.js:553` |
| `updateEngine()` | `:244` | `src/game/loop.js:302`; imported at `src/main.js:35`, handed on at `src/main.js:554` |
| `setWindLevel()` | `:250` | `src/game/game.js:647`; imported at `src/main.js:36`, handed to `createGame` at `src/main.js:370` |
| `setRainLevel()` | `:255` | `src/game/game.js:648`; imported at `src/main.js:37`, handed at `src/main.js:371` |
| `toggleMute()` | `:261` | `src/ui/controls.js:70` (`KeyN`); imported at `src/main.js:33`, handed to controls at `src/main.js:469` |

The `sfx` object itself is imported once, at `src/main.js:31`, and handed to
nine factories: `createWeather` (`:202`), `createSecret`
(`:224`), `createNotes` (`:240`), `createCar` (`:263`), `createLamps` (`:336`),
`createWick` (`:352`), `createInteraction` (`:406`), `createGame` (`:365`) and
`createControls` (`:448`). Nothing under `src/` imports `sfx` directly except
`main.js` — the leaf rule holds.

Two dead references: `footstep` imported at `src/main.js:32` and used nowhere
(a grep for `footstep` in `main.js` finds the import line only), and
`sfx.ignite` at `src/game/wick.js:227` (§2.6).

### 2.14 What survives a failed fetch — the fallback matrix

The `catch` at `src/audio.js:39`–`41` is empty, so a missing or undecodable wav
is simply absent from `soundBuffers`. Reading every consumer, the matrix is:

| Wav missing | What the player hears instead | Line that decides it |
| --- | --- | --- |
| `wind.wav` | the 2 s white-noise buffer through a 380 Hz low-pass at gain 0.045 — and the wind smoother works | `:115`–`125`, `:53` |
| `drone.wav` | **nothing.** No synth drone exists; the block is skipped and no other code plays a bed | `:43` |
| `rain.wav` | **nothing.** No synth rain exists, and `setRainLevel` becomes a no-op; steps stay dry | `:72`, `:256` |
| `thunder.wav` | `blip(55, 0.9, "sawtooth", 0.22, 30)` | `:211` |
| `step1.wav` | the triangle 90–120 Hz fallback at gain 0.02 | `:172`–`180` |
| `step2.wav`, `step3.wav` | the remaining steps, picked from the filtered list | `:161` |
| `splash1.wav` | the dry step sample (the wet test also requires `splash1`) | `:148` |
| `splash2.wav`, `splash3.wav` | the remaining splashes | `:149` |

So the comment `/* fall back to the synth */` is true for wind, thunder and
footsteps, and not true for the drone and the rain bed: those two have no synth
equivalent at all. That is the single most useful fact in this section for
anyone changing `public/audio/`.

---

## 3. The recipes

### 3.1 What a recipe here is, and how much of it is inference

Nothing in the repository says how the ten wavs were made (§1.9). What follows
is therefore **inferred** from the measurements in §1 and labelled so. Each card
states the target the recipe has to hit — sample rate, length, the measured peak
and RMS, the spectral shape and the envelope — and then the simplest synthesis
that hits it. A card is a specification to reproduce the sound, not a claim
about the code that produced it. Where a parameter cannot be derived from the
measurements (a filter's Q, a random seed, the order the stages ran in) the card
says **not stated**.

For the synthesised sounds (§3.8) there is no inference: the recipe is the code,
and the line numbers are given.

### 3.2 `drone.wav` — inferred

**Target.** 8.000 s, mono, 22050 Hz; peak −2.87 dBFS, RMS −13.46 dBFS; centroid
68.2 Hz; 97.4 % of power below 125 Hz; four partials at 55.0 / 82.5 / 110.0 /
165.0 Hz with amplitudes 0.2098 / 0.1199 / 0.0841 / 0.0331; a slow beat at
27.4 Hz; 0.175 s fade in, 0.184 s fade out; DC offset −0.0057.

**Recipe (inferred).**

```text
sr = 22050;  n = 176400                     # 8 s
for i in 0..n:
    t = i / sr
    x = 0.2098*sin(2π*55.0*t) + 0.1199*sin(2π*82.5*t)
      + 0.0841*sin(2π*110.0*t) + 0.0331*sin(2π*165.0*t)
    x *= fade(i, n, in=0.175*sr, out=0.184*sr)   # linear or cosine, not stated
write 16-bit mono PCM at 22050 Hz
```

The beat at 27.4 Hz is not a separate stage: it is what 82.5 − 55.0 gives for
free. The 0.006 DC offset is small enough to be a rounding artefact of the
16-bit quantisation of a signal with a non-zero mean over the window — the
summed partials' phases can produce it — so it is not reproduced deliberately.
Whether the generator used a wavetable or a sum of sines is **not stated**; a
sum of sines fits the samples to a −19.26 dBFS residual, and the remaining
residual is not explained by this card.

**Why it loops.** Both ends are faded, so the loop has a 0.18 s dip at the seam
(§1.7). The code plays it at gain 0.22 (`src/audio.js:48`) and never modulates
it.

### 3.3 `wind.wav` — inferred

**Target.** 6.000 s; peak −6.25 dBFS, RMS −18.86 dBFS; centroid 266.5 Hz; the
octave profile of §1.5 falling about 5 dB per octave from 42.9 % below 62.5 Hz to
0.3 % above 8 kHz; an envelope that moves at 0.33 Hz; 0.324 s fade in, 0.386 s
fade out.

**Recipe (inferred).** Brown-ish noise (a noise source whose power falls about
5 dB per octave, i.e. between pink and brown) through a low-pass around 300–400
Hz, with a slow amplitude LFO at about 0.33 Hz of a few dB depth, then the fades.

```text
sr = 22050;  n = 132300                     # 6 s
nz  = white noise, unit variance
b   = lowpass(nz, fc ≈ 350 Hz)              # fc is inferred, not stated
x   = b * (1 + d*sin(2π*0.33*t))            # d ≈ 0.2–0.4, depth not stated
x  *= fade(i, n, in=0.324*sr, out=0.386*sr)
normalise to peak −6.25 dBFS
```

Two honest notes. The measured rolloff is about 5 dB/octave, which is steeper
than pink (3 dB) and shallower than brown (6 dB); the measured 85 % rolloff is
315 Hz, which sits naturally against the **380 Hz** low-pass the synthesised
wind uses at `src/audio.js:120` — a similar corner, not the same code. And the
synth wind is unfiltered white noise plus one biquad, no LFO, at 0.045 gain;
`wind.wav` is a different signal, and nothing in the repo relates the two.

### 3.4 `rain.wav` — inferred

**Target.** 6.000 s; peak −5.19 dBFS, RMS −23.86 dBFS; centroid 6056.7 Hz; the
octave profile rising to 40.1 % in 4–8 kHz and 31.4 % above 8 kHz with 0.5 %
below 250 Hz; a flat envelope that moves at 0.17–0.33 Hz; 0.245 s fade in,
0.256 s fade out; no partial dominant (top ten bins hold 0.17 % of the power).

**Recipe (inferred).** White noise, high-passed somewhere under 1 kHz (the
measured octave table implies a corner in the 500 Hz–1 kHz region), with a slow
amplitude movement of a few dB, then the fades, then normalise.

```text
sr = 22050;  n = 132300                     # 6 s
x = highpass(white noise, fc ≈ 600–1000 Hz) # corner inferred
x *= 1 + small slow LFO (0.17–0.33 Hz)      # depth not stated
x *= fade(...);  normalise to peak −5.19 dBFS
```

This is the only bed with no synth equivalent (§2.14), so the recipe is the only
description of the sound that exists.

### 3.5 `thunder.wav` — inferred

**Target.** 3.200 s; peak −1.94 dBFS, RMS −24.26 dBFS; centroid 59.4 Hz; 87.7 %
of power below 62.5 Hz; strongest bins at 0, 22.2, 51.9, 69.4, 91.2, 113.8 Hz
with 31.5 % of the power in the top ten bins; **no fade-in** (sample 1 is
−0.078, the peak sample is 2.1 ms in); a jagged first 0.4 s; then a −12 dB/s
exponential; 40 dB down at 1.892 s; no fade-out (last sample 0.0006).

**Recipe (inferred).** Two layers: a short, band-limited noise crack, and a long
low rumble that decays exponentially.

```text
sr = 22050;  n = 70560                      # 3.2 s
rumble = lowpass(white noise, fc ≈ 120 Hz)  # inferred corner; the power is
                                            # 87.7 % below 62.5 Hz
env    = exp(-t / τ)                        # −12 dB/s ⇒ τ ≈ 0.5 s
crack  = highpassed noise burst, ~0.4 s, level ~8 dB above the rumble
x      = rumble * env + crack * env_short   # the 0.4 s jagged region
normalise to peak −1.94 dBFS
```

The 31.5 % in the top ten bins says the rumble has some tone in it — a low
resonance or a fixed-frequency component near 50–70 Hz would do that — but which
frequencies are resonances and which are the noise floor is **not stated**. The
decay is one-way: no second crack, no rebuild. The non-zero first sample means
the file starts mid-waveform; whether that was intended as a hard attack or is a
cropped recording of a longer synthesis is **not stated**.

### 3.6 `step1.wav` / `step2.wav` / `step3.wav` — inferred

**Target, all three.** 0.160 s; centroid 5,351–5,539 Hz; 27 % of power above
8 kHz; under 3 % below 250 Hz; peak sample at 5.1–7.7 ms; exponential decay
−324 to −331 dB/s; 40 dB down at 126–129 ms; last tenth at −64.7 to −63.4 dBFS.
Peaks 0.794 / 0.786 / 0.934 — **not** normalised to a common value.

**Recipe (inferred).** A high-passed noise burst with a fast exponential decay,
three takes with different noise.

```text
sr = 22050;  n = 3528                       # 0.16 s
x = highpass(white noise, fc ≈ 1 kHz)       # corner inferred from the octave
                                            # table; the low end is <2 %
env = exp(-t / τ), τ ≈ 0.013 s              # from −330 dB/s: 8.686/330
x *= env;  optional short 5 ms attack
no common peak normalisation                # measured peaks differ
```

τ is derived from the decay slope, not measured directly: a slope of −330 dB/s
is a factor of 10 every 30 ms, so τ ≈ 13 ms. The three files are the same recipe
with different random draws; the seed or order of the draws is **not stated**.

### 3.7 `splash1.wav` / `splash2.wav` / `splash3.wav` — inferred

**Target, all three.** 0.260 s; centroid 6,149–6,464 Hz; 33–35 % of power above
8 kHz; **0.0 % below 125 Hz**; peak sample at 17.1–22.4 ms; decay −139 to
−188 dB/s; peak sample exactly **0.500** in all three.

**Recipe (inferred).** The step recipe with a slower envelope, a higher
high-pass corner, and a peak normalisation to half scale.

```text
sr = 22050;  n = 5733                       # 0.26 s
x = highpass(white noise, fc ≈ 1.5–2 kHz)   # inferred; nothing below 125 Hz
env = attack ~20 ms, then exp(-t/τ), τ ≈ 0.05–0.06 s
                                            # from −139..−188 dB/s
normalise so the peak sample = 0.5          # measured: 0.500 in all three
```

The 20 ms attack is the clearest difference from the steps, which peak at 6 ms;
it is what makes the splash read as softer at the same level. Whether the attack
is linear or raised-cosine is **not stated**.

### 3.8 The synthesised sounds — the code-level recipes

These have no file. The recipe is `blip()` (`src/audio.js:84`–`97`) plus the
arguments, so it is exact.

**The generator, in one paragraph.** One oscillator of the named waveform; the
frequency set to `freq` at `t0` and, if `slideTo` is given, exponentially ramped
to it across `dur`; a gain set to `vol` at `t0` and exponentially ramped to
**0.001** across the same `dur`; connected straight to `audioCtx.destination`;
started at `t0` and stopped at `t0 + dur`.

| Sound | Recipe as code |
| --- | --- |
| `sfx.pickup` | two triangle blips: 660 Hz, 0.12 s, vol 0.25; then 90 ms later 990 Hz, 0.18 s, vol 0.22 (`src/audio.js:185`–`186`) |
| `sfx.jump` | sine, 300 → 620 Hz exponential glide, 0.18 s, vol 0.16 (`:189`) |
| `sfx.dash` | sawtooth, 180 → 520 Hz, 0.20 s, vol 0.12 (`:192`) |
| `sfx.blast` | square, 140 → 60 Hz, 0.22 s, vol 0.16 (`:195`) |
| `sfx.hurt` | sawtooth, 120 → 60 Hz, 0.25 s, vol 0.20 (`:198`) |
| `sfx.thunder` (fallback) | sawtooth, 55 → 30 Hz, 0.9 s, vol 0.22 (`:211`) |
| `sfx.panel` | sine 520 Hz, 0.08 s, vol 0.10; then 70 ms later sine 780 Hz, 0.10 s, vol 0.08 (`:214`–`215`) |
| `sfx.torch` | triangle, 220 → 480 Hz, 0.12 s, vol 0.12 (`:218`) |
| `sfx.sentinel` | sawtooth, 70 → 35 Hz, 1.2 s, vol 0.28 (`:221`) |
| `sfx.victory` | four triangles, 523 / 659 / 784 / 1046 Hz, 0.5 s each, vol 0.20, one every 140 ms (`:224`–`226`) — a C-major arpeggio, C5-E5-G5-C6 |
| the clock tick | square 1400 Hz, 0.02 s, vol 0.012, every 1000 ms (`:130`) |
| the night cricket | sine, 1700–2600 Hz uniform random, 0.05 s, vol 0.02, p = `dt × 0.7` after dark (`src/game/loop.js:294`) |
| the sentinel shot | square, 180 → 80 Hz, 0.18 s, vol 0.14 (`src/game/game.js:252`) |
| the dry footstep fallback | triangle, 90–120 Hz uniform random, gain 0.02, decay to 0.001 over 0.1 s, stopped at 0.12 s (`src/audio.js:172`–`180`) |
| the synth wind | 2 s of white noise (`Math.random()*2-1`), looping, low-pass biquad at 380 Hz, gain 0.045 (`:109`–`125`) |
| the engine | sawtooth, frequency `55 + |carSpeed| × 6` Hz, gain 0.035 while driving else 0 (`:133`–`140`, `:244`–`248`) |
| the drone bed (sampled) | `soundBuffers.drone`, `loop = true`, gain 0.22 (`:43`–`51`) — no recipe in code; the file is the sound |
| the rain bed (sampled) | `soundBuffers.rain`, `loop = true`, gain driven by `setRainLevel` (`:72`–`81`) |

**One thing the code recipes share.** Every `blip` decays to the same absolute
floor, 0.001, so the *range* of a blip is set by its `vol`: `sfx.sentinel` at
0.28 spans 49 dB, the tick at 0.012 spans 21.6 dB. That is a design choice
visible in one line (`:93`) and it means the quiet sounds fade out proportionally
faster in dB terms.

---

## 4. Audio accessibility: the rules the game follows

### 4.1 What `docs/accessibility.md` says

Two rows of the checklist are about sound, and they are the only two:

| # | Check | Result | Evidence in the doc |
| --- | --- | --- | --- |
| 1.19 | No autoplaying audio | **pass** | "the WebAudio context is created on the start button click (`initAudio()`), not at load" (`docs/accessibility.md:51`) |
| 1.20 | Sound can be muted | **pass** | "`N` toggles mute (`toggleMute`)" (`docs/accessibility.md:52`) |

And one out-of-scope bullet, in §4 of that document, which is the doc's own
statement of what it did **not** check: "**Captions or transcripts for audio
cues.** The sound design is decorative (footsteps, thunder, engine pitch) and its
gameplay information is already on screen; it has not been audited for a deaf or
hard-of-hearing player." (`docs/accessibility.md:310`–`312`). Spatial audio
navigation is named in the same list, at `:303`.

The audit's own scope note (`docs/accessibility.md:9`–`12`) says it was a manual
code and markup review with no assistive technology and no browser interaction —
so neither row 1.19 nor 1.20 was verified in a running page. They are true of the
code, which is what this chapter can check.

### 4.2 Rule 1.19, checked against the code

- `new AudioContext` appears once in `src/`, at `src/audio.js:14`, inside
  `initAudio()`.
- `initAudio()` is called once, from the start button's click handler at
  `src/ui/controls.js:87`. `test/controls.test.js:253`–`260` asserts the click
  calls it.
- Nothing calls `initAudio` on load: `src/main.js` imports it (`:29`) and hands
  it to `createControls` (`:449`), and that is all.
- No `<audio>` or `<video>` element exists in `index.html`.
- The context is not resumed anywhere except `toggleMute` (`src/audio.js:265`),
  which is behind the `N` key.

So the rule holds, and by construction: the sound cannot start before the click.
There is no `AudioContext` autoplay-policy workaround, no `resume()` on first
keypress, no silent buffer trick.

### 4.3 Rule 1.20, checked against the code

- The mute key is `KeyN` → `toggleMute()`, at `src/ui/controls.js:70`. It is
  the only binding.
- `toggleMute` suspends the whole context (`src/audio.js:264`) and resumes it
  (`:265`). Suspending the context stops every source, the beds, the engine, the
  tick — the tick's own guard at `:129` is what keeps it quiet.
- The help overlay lists the key: `index.html:183`, `<kbd>N</kbd><span>Mute /
  unmute all sound</span>`. The help is opened with `H` (`src/ui/controls.js:66`)
  or the `?` button.
- The start screen does not mention sound at all: a grep for `sound` or `audio`
  in `index.html` finds the help row only.
- The settings panel has three controls — look sensitivity, reduce motion,
  bigger text (`index.html:191`–`203`) — and **no** sound control: no volume
  slider, no mute checkbox.
- There is no gamepad mute binding. The gamepad `edge()` calls cover 1, 2, 3, 5
  and 9 (`src/ui/controls.js:281`–`288`): jump, dash, blast, torch, help.
- There is no touch mute button; the touch overlay is `#touch` with the action
  buttons (`index.html`), and no mute there.
- There is no persisted mute: `muted` is a module-local `let` at
  `src/audio.js:260`, never written to storage. Whether the settings store
  (`src/ui/settings.js:18`) has room for it is not the issue — it is not used.
- There is no visible state: after pressing `N` the page looks identical.

So 1.20 holds for a keyboard user on a desktop. It does not hold for a touch or
gamepad player, and it is not discoverable from the start screen.

### 4.4 What is missing

Read off the code and the docs, not invented:

1. **No captions or transcripts.** `docs/accessibility.md:310`–`312` says so in
   as many words, and the code agrees: no audio cue has a text counterpart, and
   no `aria-live` region announces a sound. `sfx.thunder` has a visual
   counterpart (the lightning flash, `src/world/weather.js:63`–`66` sets
   `strikeLight.intensity = 260`), and `sfx.sentinel` has the sentinel bar
   (`src/game/loop.js:308` `updateSentinelBar`), but the cricket, the tick, the
   engine, the wind, the rain bed and the torch have none.
2. **No sound setting.** No volume, no separate music/SFX buses, no mute
   checkbox, no persisted state (§4.3). A player who wants less sound but not
   none has no control.
3. **Mute is one key and nothing else.** No on-screen control, no touch target,
   no gamepad button, no indicator. The only documentation is a row in a help
   overlay that itself has to be discovered.
4. **`prefers-reduced-motion` does not touch audio.** The media query is read
   for motion (`src/ui/settings.js:29`–`36`, `docs/accessibility.md:55`), and
   `src/audio.js` reads no media query and no `matchMedia`. A player who has
   asked the OS for less stimulation still gets the constant tick, the looping
   beds and the engine.
5. **Mute before Start is a no-op** (`src/audio.js:262`): a player who presses
   `N` on the start screen to pre-mute gets sound on the first click, because
   the flag never flips.
6. **A failed fetch is silent and invisible.** The empty `catch` at
   `src/audio.js:39`–`41` means a missing `rain.wav` removes the rain bed with
   no console message and no fallback (§2.14).
7. **`docs/accessibility.md` does not test the audio.** No test asserts the
   context is created on click, that mute suspends it, or that a wav exists —
   `test/controls.test.js` mocks `initAudio` and `toggleMute`, which checks the
   wiring, not the module.

---

## 5. What to add next, ranked

Cost is a small/medium/large estimate from reading the code, in the currency
`docs/volumes/v5-3-vfx-priority-list.md` §5 uses — lines, files, and whether a
new asset is involved. Value is how often the player meets it and whether a repo
document already records the gap. Everything here is grounded in a section above;
nothing is a wish for a feature the game does not have.

| # | Change | Where | Cost | Why it is on the list |
| --- | --- | --- | --- | --- |
| 1 | Point `setWindLevel` at the sampled wind's gain | `src/audio.js:64`–`68` | **small** — one line, one file | §2.11: the wind targets 0.045 / 0.09 / 0.14 at `src/game/game.js:647` currently reach a stopped synth node, so the wind never changes with the weather while `wind.wav` plays at a fixed 0.55. The bug is in the code today and is checkable at two lines. |
| 2 | An `ignite` sound, or stop calling it | `src/game/wick.js:227`, `src/audio.js:183`–`228` | **small** — 2–4 lines | §2.6: `sfx.ignite` is guarded and undefined, so lighting a lamp plays the collectible chime. Either add `ignite()` to the table or delete the branch. |
| 3 | A mute that works before Start, and a visible mute state | `src/audio.js:260`–`266`, `src/ui/controls.js:70`, `index.html` | **small** — 10–20 lines, 2 files | §4.3–§4.4: the flag does not flip without a context, and nothing on screen says the game is muted. This is the accessibility row 1.20 made real for a player who does not read the help panel. |
| 4 | A sound control in the settings panel | `index.html:191`–`203`, `src/ui/settings.js` | **medium** — 30–50 lines, 2–3 files | §4.3–§4.4: three settings exist and none is sound. A persisted mute (and ideally a volume) belongs beside reduce-motion and bigger text, in the panel a player already opens. |
| 5 | A synth fallback for the rain bed and the drone bed | `src/audio.js:43`–`51`, `:72`–`81` | **medium** — 20–40 lines, one file | §2.14: wind, thunder and footsteps have a synth fallback; the two loudest beds do not, so a failed fetch removes them silently. The rain recipe in §3.4 and the drone recipe in §3.2 are the specifications. |
| 6 | A text or visual counterpart for the sound-only cues | `src/game/loop.js:293`–`295` (cricket), `src/audio.js:130` (tick), `src/game/loop.js:302` (engine) | **medium** — 15–30 lines, 1–2 files | §4.4: the doc records captions as out of scope; these three cues have no on-screen equivalent at all, while thunder and the sentinel do. |
| 7 | A generator script for the ten wavs | `scripts/` | **medium** — 80–150 lines, one new file, no bytes in the bundle | §1.9: the files are committed binaries and `ATTRIBUTION.md:25` claims they were generated here. §3 is a written specification; a script would make the claim reproducible and let the loop fades be fixed. |
| 8 | Fix the loop fade dips in the three beds | `public/audio/` | **medium** — regenerate three files | §1.7: `wind.wav` dips about 10 dB at both ends of a 6 s loop, so it pulses twice a loop; the drone and rain do the same at 0.18–0.26 s. Crossfading the ends would remove it. |
| 9 | Give the splashes a common peak with the steps | `public/audio/`, `src/audio.js:154` | **small** — one gain value | §1.3 and §1.8: the splashes are peak-normalised to 0.500 and the steps are not, so the splash is 5.3 dB louder in gain and 4.0 dB quieter in sample peak, a 1.3 dB net difference. Whether that is wrong is a design question — **not stated**. |
| 10 | A test that asserts the ten wavs exist and decode | `test/` | **small** — 15–25 lines, one file | §1.9 and §4.4: no test under `test/` touches `src/audio.js` or `public/audio/`; `ATTRIBUTION.md`'s list and the fetch loop at `src/audio.js:23`–`34` are the only things keeping the names in sync. |

Rejected, for the record: a positional or spatial audio layer (nothing in
`src/audio.js` uses `PannerNode` or a listener, and `docs/accessibility.md:303`
names spatial audio as out of scope); any new audio dependency (the project has
two runtime dependencies, `three` and `@dimforge/rapier3d-compat`); a music
track (no asset, no request, and the drone bed is the bed).

The first three are the ones this chapter would do now: each is a line or two, each
fixes a behaviour that is wrong in the code today, and none adds a file to
`public/`.

---

## 6. What is not stated

- **How the ten wavs were generated.** `ATTRIBUTION.md:25`–`26` says they were
  generated in this repository; no script exists under `scripts/`, no test or
  doc describes a method, and the RIFF headers carry no metadata. The recipes in
  §3 are inferred from the samples. **not stated.**
- **Whether a generator once existed and was removed.** The clone is shallow
  (`--depth 1`), so `git log -- public/audio/` shows one commit. **not stated.**
- **The filter corner, Q or order of any wav.** The octave tables bound a
  corner but do not name it; the cards in §3 give ranges, marked inferred. **not
  stated.**
- **The random seed or draw order behind the three step and three splash
  takes.** The files differ; how is **not stated.**
- **Whether the loop fade dips in `wind.wav`, `drone.wav` and `rain.wav` are
  audible.** Nothing was listened to and no document discusses them. **not
  stated.**
- **Why the splashes are peak-normalised to 0.500 and the steps are not.**
  **not stated.**
- **What `state.carSpeed`'s units are**, and therefore what 6 Hz per unit means
  in `updateEngine` (`src/audio.js:247`). A `src/game/car.js` question, not
  settled by this chapter's sources. **not stated.**
- **Whether `sfx.ignite` was intended to exist.** `src/game/wick.js:227` calls
  it behind a guard; `sfx` has no such key. **not stated.**
- **Whether `footstep` at `src/main.js:32` was meant to be used.** It is
  imported and never referenced. **not stated.**
- **Whether the wind-gain bug in §2.11 is known.** No doc, comment, backlog item
  or test mentions it; the comment at `src/audio.js:71` ("rain: a looping hiss
  whose level follows the weather") describes the rain path, which does work.
  **not stated.**
- **Any volume control, mix balance or master gain.** The only level controls
  are the per-sound gains in `src/audio.js` and the two smoothers; nothing sets
  a master. Whether the levels in §1.8 were chosen by ear is **not stated.**
- **Whether any of this has been heard in a browser.** `docs/accessibility.md:9`–`12`
  says no browser interaction was possible; this chapter listened to nothing.
  **not stated.**
- **The audio budget.** `docs/perf.md` mentions no audio, and no script, test or
  doc caps `public/audio/` at any byte count. **not stated.**
- **Whether a sound plays on the very first click** — the ten fetches at
  `src/audio.js:23`–`34` are awaited in sequence, so the sampled beds start
  after the last one resolves. How long that is on a real connection: **not
  stated.**
