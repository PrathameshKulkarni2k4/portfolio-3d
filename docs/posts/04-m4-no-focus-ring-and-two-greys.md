# No focus ring, and two greys that failed 4.5 to 1

*Milestone M4 — the accessibility pass.*

I tabbed through my own start screen for the first time and could not see the
focus.

## What broke

`src/style.css` had no `:focus` or `:focus-visible` rule anywhere. The browser
default was the only focus indicator, and these buttons have a `background` and
`border: 0` — the default drew nothing on them. A keyboard user got an invisible
cursor.

Then I measured the contrast instead of guessing, and three pairs failed: the
start button label, white on its fill, 3.19:1; the start screen small print,
`#64748b` on the start background, 4.22:1; the "Play again" button, 3.19:1 on
the same fill. AA wants 4.5:1.

## Why it got out

Because I judged it by eye on a bright monitor and both greys looked fine.
"Looks readable" is not a measurement, and a focus ring you never needed is one
you never notice is missing.

## The fix

`:focus-visible` — not `:focus`, so a mouse click draws nothing new — with a
2 px accent outline and a dark `box-shadow` halo, because the ring has to stay
readable on the amber "Play" button and over the bright parts of the canvas. The
start screen and the Read mode overlay get a 3 px ring; those are where a
keyboard user lands first.

The button fill went from `#d97706` to `#b45309` and the hover to `#92400e`
(7.09:1). The small print went from `#64748b` to the existing `--muted` token
`#94a3b8`. Nothing else changed — same size, same position, same hover. All of
it cost 198 bytes of gzip (960,618 → 960,816), inside the budget.

## The guard

The WCAG 2.1 maths now lives in `src/ui/a11y.js` — `relativeLuminance()`,
`contrastRatio()`, `MIN_CONTRAST = 4.5`, `MIN_CONTRAST_LARGE = 3` — and the
pairs the stylesheet ships are data: `PALETTE_PAIRS`, eleven entries, the focus
ring held to the 3:1 UI rule. `test/a11y.test.js` asserts no shipped pair fails
its minimum, and that a known-bad pair (`#64748b` on `#0a0705`, 4.22:1) *is*
caught — the check is not a rubber stamp.

The same milestone made the OS `prefers-reduced-motion` preference the default
for the game's own setting, so a player who never opens the settings panel still
gets the calmer camera. `docs/accessibility.md` keeps the checklist, including
what still fails — focus trapping in the dialogs, HUD announcements, contrast
over the canvas, the uncapped lightning flash. `docs/backlog.md` tracks them.

The live game: <https://prathameshkulkarni2k4.github.io/portfolio-3d/> ·
Source: <https://github.com/PrathameshKulkarni2k4/portfolio-3d>
