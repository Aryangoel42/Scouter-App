# VectorCard

One axis of the calibration matrix: a HudCard with the vector name and its live level (`LV 08`, gold), a 4-up tier radio group (T1–T4 with the variation name) and a Slider for max unbroken reps or hold seconds.

**Tiers.** `button.sc-chamfer.sc-tier[role=radio]` in `.sc-tiers[role=radiogroup]`. Selected = gold fill (`btn-primary-fill`) with dark label; others are obsidian with a dim green edge. Arrow keys move the selection. 44px minimum height.

**Slider.** The standard `.sc-slider` (setup screens only) with the value in green. Range and unit per vector: push 1–40 reps, pull 1–25, legs 5–60, core 10–90 s.

**Level.** `Scouter.vectorLevel(tier, value, cap)` → 1–16, using `data-cap` on the card (push 30, pull 15, legs 40, core 60). While any control in the card has focus the edge turns gold.

Used only inside CalibrationScreen (`[data-sc-calibrate]` wires it).
