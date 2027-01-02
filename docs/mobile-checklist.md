# Mobile — the real-device checklist

Milestone M9's second half. The first half is code: the phone case at the bottom
of `scripts/smoke.browser.test.js` loads the built bundle on an emulated
390×844 touch screen (`isMobile` + `hasTouch`) and checks the contract that a
machine can check — the start button says `Tap to enter`, tapping it brings the
touch layer up, a touch on the left half puts the floating ring under the thumb
and moves the player, lifting it ends the stick, a tap on the canvas sets a move
target, and the page does not scroll sideways.

This file is the other half: the things a headless Chromium cannot tell you.
A real thumb on real glass, a real GPU, a notch, a 4G network, iOS Safari's
audio rules and its missing `navigator.vibrate`.

**It has not been run yet.** Nobody in this repo has sat with a phone — the
record table at the bottom is empty and waiting. Write what you actually saw,
including the failures; a checklist that only ever records passes is not
evidence.

---

## Before the run — the device block

Fill this in once per device. Everything below refers back to it.

| Field | What to write |
|-------|---------------|
| Device | e.g. iPhone 13, Redmi Note 12, Pixel 8 |
| OS and version | e.g. iOS 18.2, Android 14 |
| Browser and version | e.g. Safari 18, Chrome 131, Firefox for Android |
| Screen | e.g. 390×844 CSS px, or the model's size |
| URL | the deployed page, or your laptop's LAN address (below) |
| Network | Wi-Fi / 4G / 5G, and how many bars |
| Date and hour | the plaza layout is seeded from the date and hour (`worldSeed` in `src/config.js`), so two runs an hour apart are not the same map |
| Settings at start | the Floating stick toggle, the Quality tier, Reduce motion — note them, they change what you see |
| Clean or returning | a first visit, or a phone that has been here before |

### Where to point the phone

- The deployed page: <https://prathameshkulkarni2k4.github.io/portfolio-3d/>
- Or a laptop on the same Wi-Fi: `npm run dev -- --host`, then open
  `http://<laptop-ip>:5173/` on the phone. The dev server prints the address.

### Clearing the phone between runs

Three keys in the site's storage decide what you see, and the phone's own
browser settings clear them (Safari: Settings → Safari → Advanced → Website
Data; Chrome: the padlock → Cookies and site data):

| Key | What it holds |
|-----|---------------|
| `p3d-save` | the run: notes and stones collected, lamps placed, best time |
| `p3d-touch-hint-seen` | whether this phone has already been shown the 3-second gesture hint |
| `p3d-settings` | look sensitivity, reduce motion, bigger text, the Floating stick toggle, the quality tier |

Clear them all before a first-visit run, or check 1 will not show you the hint.

---

## The checks

Nine of them, in the order a stranger meets the game. Do them in order on the
first run; on later runs you can jump to the one you changed.

| # | What to try | What you should see |
|---|-------------|---------------------|
| **1** | **Start.** Open the URL on the phone and wait. | The loader: `DOOMSDAY`, `Waking the ruins…`, a bar that fills, and a real percentage while the models load. Then the start card: the button says **`Tap to enter`** (not "Click"), the line under the title ends "tap in, then walk to the glowing note", and the small line reads `left thumb moves · drag to look · E acts`. No keyboard hint. Tap **Tap to enter**. |
| | *then* | The card fades, the HUD comes up — `Find the glowing note` at the top, the `▲` marker, `NOTES 0 / 8`, `OIL 60` — and the touch layer appears: the round **E** button bottom-right, four smaller buttons above it (✦ blast, » dash, ⤒ jump, ◉ plant), and **no stick** until a thumb lands. On a first visit only, `left thumb moves · drag to look · E acts` shows for about three seconds, or until your first touch. Sound: the first tap is what lets iOS start audio — note whether the game is audible at all. |
| **2** | **The stick.** Put your left thumb down anywhere in the **left half** of the screen — not in a corner — and drag. | The amber ring appears **under your thumb**, not in the corner, and the knob follows your thumb; the hero walks. A small wobble (a resting thumb, about 6 px) does not move the hero. Slide your thumb well outside the ring: steering carries on at full speed. Lift: the ring goes and the hero stops. Then open the `?` button, turn **Floating stick** off, and touch the bottom-left corner instead: now the ring stays in the corner and only a touch inside it steers. Turn it back on afterwards. |
| **3** | **Tap-to-move.** With no thumb on the stick, give the ground a quick tap — a tap, not a drag. | The hero walks to the spot you tapped and stops there. A tap must be short: less than 10 px of travel and lifted within 400 ms — a slow, heavy press is treated as a drag and nothing happens. A thumb on the stick overrides the walk order. Tapping a button (E, ◉, ⤒, » , ✦, `?`) never starts a walk. |
| **4** | **Look drag.** Drag on the **right** half of the screen. | The camera turns with your finger; dragging up and down tilts it, and the tilt stops well short of straight up or straight down, so the view never flips over. The camera does not turn while you are steering with the left thumb. |
| **5** | **Plant a lamp.** Walk out to Lamplighter's Lane (check 6) and stand at a dead post. The prompt reads `E — light this post (10 oil)`. Now **hold the ◉ button** for a beat — about a third of a second. | The post lights: a warm lamp, the OIL counter drops by 10, the dark edge in front of the post starts to fall back, and the phone buzzes on the models where `navigator.vibrate` exists (Android; iOS Safari has no vibrate at all). Lifting the thumb before the hold completes lights nothing. |
| | *the split to write down* | The **◉** button (aria-label "Plant a lamp") is the touch twin of the plant half of the `E` key. The **E** button on the touch layer draws oil at a wick font and reads a station; it does **not** start a plant. On a keyboard `E` does all three. Say in the note which button you used and whether that split felt wrong. |
| **6** | **The lane.** Look for the amber **LANE** dot on the minimap and walk out to it: ring 3, wedge 4, in the −x/−z quarter, across the plaza from the camp. | The lane is there and the `OIL` counter is live. Facts to check against the screen: oil starts at 60 and caps at 100; 10 oil lights a post; a lamp burns 45 s and holds about a 7-unit radius of light; the dark edges advance when no lit lamp is near and recede under one; a dark edge that touches you costs 5 oil and shoves you back; at 0 oil you are snuffed and wake at the Wicket Gate with 20 oil. Standing at a wick font (`E — draw oil at the wick font`) drips oil in slowly; a press draws 20 and then locks out for a few seconds. The lane's lore card appears the first time you reach the landmark. **Note:** there is no touch fast-travel button — `M` is a keyboard key — so getting there means walking. Write down how long that took. |
| **7** | **Read the CV.** From the start screen, tap **Read the CV**. Also try the page with `?read` on the end of the URL. | The overlay opens over the scene: your name, the email, the project rows, **Print / save as PDF**, and **Play ▶**, which closes it again. On a phone the button must be reachable — the floating stick must not sit on top of it. Note whether the CV text appears before the 3D scene has finished loading, and whether the text is readable at arm's length without pinching. |
| **8** | **Rotate.** Turn the phone to landscape, wait a few seconds, then turn it back to portrait. | The scene redraws at the new aspect: no stretched or squashed view, no half-rendered frame, the canvas fills the screen again. The HUD re-lays out. Landscape is **not** a finished layout yet — M10 (a rotate hint, and a layout that keeps the stick clear of the notch in landscape) has not been built — so write down exactly what is clipped, off-screen or unreachable with the phone on its side: the E button, the stick's corner, the action buttons, the stats, the notch or the rounded corner. |
| **9** | **Go to the home screen.** Press the home button (or swipe up) mid-walk, wait about 30 seconds, and come back to the browser. | The game is where you left it: the hero has not run off on its own and the clock has not jumped. Then try **Add to Home Screen** and open it from the icon. M11 (the manifest, `apple-mobile-web-app-capable`, the icons, the fullscreen button) is not built, so expect it to open in the browser with its URL bar showing — write down what the icon and the launch look like. |

---

## What to write down

One row per check per device. **Pass** or **Fail** — and if it is a fail, the
note is the useful part: what you did, what you saw, and the smallest thing
that reproduces it.

| # | Pass/Fail | Device | Browser | Note |
|---|-----------|--------|---------|------|
| 1 Start | | | | |
| 2 Stick | | | | |
| 3 Tap-to-move | | | | |
| 4 Look drag | | | | |
| 5 Plant a lamp | | | | |
| 6 The lane | | | | |
| 7 Read the CV | | | | |
| 8 Rotate | | | | |
| 9 Home screen | | | | |

### Notes on the notes

- **Write the device and the browser even on a pass.** "It worked" from an
  unknown phone is worth nothing six months later, when the only report is from
  the one model nobody owns.
- **Say which button you pressed**, by its mark (E, ◉, ⤒, », ✦, `?`) — the
  touch layer has five of them and two of them read as "act".
- **Write the numbers you saw**: the OIL reading before and after a plant, the
  seconds the loader took, how far the hero walked on one tap, the percentage
  the loader showed. Guesses are not data.
- **A pass with a caveat is a fail with a soft edge.** "Works, but the stick
  covers the minimap" is the most valuable line in the table.
- **One run per device per browser.** A second browser on the same phone is a
  second block, not a second row in the same one.
- The emulated case in CI covers the layout and the gesture rules; if a check
  fails here and the smoke test is green, the difference is the device — say
  which device, in the note.
