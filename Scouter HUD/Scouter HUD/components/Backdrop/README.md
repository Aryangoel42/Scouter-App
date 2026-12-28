# Backdrop

A scene from the **Backdrops** asset group laid behind content, with a scrim so text and cards stay readable. Every screen gets one.

**Markup.** `<div class="sc-backdrop"><img src="…backdrop-<scene>.webp" alt=""></div>` as the first child of a `position: relative` container; put the content after it in `.sc-layer` (or any positioned element). The image is decorative: `alt=""`. Set `--bd-y` (e.g. `80%`) to choose which part of the 9:16 scene shows.

**Variants.**
- default (screen): image at `backdrop-screen` (45%) behind a whole screen, `scrim` at the top under the status and app bars, fading to `obsidian` by 88% height so the lower half (buttons, nav) sits on plain ground. Cards over it stay `slate-glass`.
- `--panel`: image at `backdrop-panel` (90%) inside a framed Viewport, where the scene is the content; a `scrim` vignette at the edges.
- `--full`: image at `backdrop-full` (70%) for splash, set-complete and results screens that carry only a title and one button.
- `--alert`: adds a bottom-up `crimson-wash` for an out-of-range or boss state. Pair it with a crimson Badge.

**Picking a scene.** Training screens: `time-chamber-hud`, `time-chamber`, `lab-tank`, `reactor-room`. Normal arenas: `tournament-dome`, `canyon-day`, `sea-cliffs`, `sacred-plaza`, `floating-ruins`, `golden-sky`, `frozen-city`, `canyon-storm`, `red-canyon-dusk`. High intensity (pair with crimson): `lava-plateau`, `shattered-lava`, `storm-rift`, `ruined-city`, `alien-city-earthrise`, `orbit`.

**Don't** put text straight on an image without `scrim-strong` behind it, use the 7 MB originals from Backgrounds in a UI, or show two different scenes full-screen at once.
