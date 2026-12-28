# ScouterVisor

The first-person view through the scouter: a reddish-pink tinted lens (`visor-tint` centre → `visor-deep` edge → `obsidian`) with CRT scanlines and a green bottom edge. Used at the top of CalibrationScreen.

**Anatomy.** Top-left: made-up pixel glyphs (alien telemetry, decorative, `aria-hidden`) over a status line (`TARGET // UNKNOWN · CALIBRATING`). Top-right: `POWER` and the gold number. Centre: a 200px lock zone holding the calibration silhouette (`Scouter/calibration-silhouette.webp`, 140 × 184, transparent background, scanline mask, a duplicate layer that glitches) with a gold `?` on the chest, framed by three gold arrows (▶ left, ◀ right, ▲ bottom). Sides: four vector nodes (PUSH, PULL left; LEGS, CORE right). Bottom bar: `WEAKEST LINK // 4 VECTORS` and the form (`LV 8 · SSJ 3`).

**Rule: nothing over the centre.** All numbers live in the top row, the side columns (76px each) and the bottom bar. The silhouette and its `?` are the only things in the lock zone.

**States.** Default (glitch every ~2s). `is-scanning` — arrows step 5–6px inward for 180ms on each input. `is-locked` — arrows close in 8–10px, glitch stops, `?` becomes `L{level}`. Reduced motion: no glitch, no arrow transition.

**Tokens.** `visor-tint`, `visor-deep`, `scouter-green`, `saiyan-gold`, `ink-muted`, `slate-glass` (node plates). Green, gold and muted text pass AA on both the centre and the edge of the tint.

To swap the figure, replace the image; keep a transparent background and leave the chest clear for the `?`.
