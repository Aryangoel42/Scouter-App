# Slider

A range input on a chamfered `slate-raised` track whose filled part and thumb are `saiyan-gold`, with a telemetry readout above.

**Where.** Setup and settings screens only (choosing target intensity, rest time, weight steps). Never on a live-set screen: mid-workout, users bump it, and during a set the value should be read-only — show it as a Telemetry meter instead.

**Markup.** `.sc-slider` > `.sc-slider__head` (`.sc-slider__label` + `output.sc-slider__value` holding a `[data-v]` span) > `.sc-slider__rail` (`.sc-chamfer.sc-slider__track`, `.sc-slider__ticks`, `input[type=range]`) > optional `.sc-slider__scale`. The consumer provides min, max, value and unit. `bundle.js` keeps the fill (`--val`) and the readout in sync on every input; call `Scouter.hydrate(el)` after inserting a slider later.

**Rules.** The row is 44px tall, so the whole rail is the touch target; the visible thumb is 16×28px. Always show the value in `telemetry` with its unit in `ink-muted`. `.sc-slider--alert` turns fill and value `kaioken-crimson` past a danger threshold, and the unit text must say why (`% · over limit`). Focus shows the 2px `ink` ring.

**Don't** hide the numeric value, or use gold for a slider that isn't currently interactive.
