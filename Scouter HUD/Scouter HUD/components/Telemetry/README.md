# Telemetry

A single sensor readout: a `telemetry` 12px uppercase label in `ink-muted`, a `telemetry` value with its unit, and an optional 5–20 segment meter. Lay them out three across with `.sc-tele-grid`, or as a full-width read-only row with `.sc-tele--row`.

**Markup.** `.sc-tele` > `.sc-tele__label` + `.sc-tele__value` (unit in `<small>`) + optional `.sc-meter` of `<i>` (add `.on` to lit segments). `.sc-tele--lg` uses `telemetry-lg` for a hero figure. `.sc-tele--row` (label · `.sc-meter--wide` · value) shows a setting read-only during a set, such as target intensity.

**Tones.**
- Default: value `scouter-green` — all live, read-only data, including power level and time under tension.
- `--gold`: only for a value the user is editing right now (e.g. beside an open stepper). Never on passive data.
- `--alert`: label, value and meter turn `kaioken-crimson` when the reading is out of range. Always add a `.sc-tele__alert` line under the grid — a crimson Badge that names the condition plus one line of advice — so the state isn't carried by colour alone.

**Rules.** Always show a unit; use tabular figures; pad times to `00:00`. Labels are 1–9 characters. **Don't** colour more than one cell crimson unless every one is out of range.
