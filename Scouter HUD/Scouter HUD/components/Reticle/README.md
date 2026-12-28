# Reticle

The Scouter target reticle: a dashed outer ring with ticks, an inner ring, a gapped crosshair, corner brackets and a 3px core, drawn as one inline SVG in `scouter-green`.

**Markup.** `<div class="sc-reticle" style="--size:160px" data-sc-reticle></div>`. `bundle.js` fills it with the SVG on load; `Scouter.reticle()` returns the markup, and `Scouter.hydrate(el)` fills reticles inserted later. It colours itself with `currentColor`. The consumer provides the size and positions it over the subject (absolute, centred).

**States.**
- `--scan`: the outer ring rotates once every 6s while searching (stops under reduced motion).
- `--locked`: `saiyan-gold` with `glow-gold` once a target or rep is confirmed.
- `--alert`: `kaioken-crimson` for a form break or out-of-range reading.

Pair it with a `pixel-micro` status line under or beside it. **Don't** fill the reticle, change its stroke widths (they stay at `stroke-hud` / `stroke-hair` at any size), or place two on one screen.
