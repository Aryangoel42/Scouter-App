# CalibrationScreen

First-run 4-vector calibration screen (Stage 0.13 · gap **D7**).

- Matches `content/calibration.json` caps and ranges exactly:
  - **Push & Dips** (T2 `Floor + Dip`): Floor push-ups cap 30 (range 1–40), Dips cap 15 (range 0–30).
  - **Legs & Rope** (T1 `Squat + SU`): Squats cap 40 (range 5–60), Single-unders cap 100 (range 0–200).
  - **Legs & Rope** (T2 `Vol + DU`): Squats cap 40 (range 5–60), Double-unders cap 30 (range 0–60).
  - All single-move tiers use an accessible range slider with min/mid/max ticks.
- Two-move tiers render two `−` / value / `+` number steppers (44 × 44 px buttons) and score `min(scoreA, scoreB)` (e.g., Push 25 + Dips 0 at T2 yields **LV 5**).
- Locked state shows **`← EDIT VALUES`** beside **`ENTER TIME CHAMBER →`**. Clicking `← EDIT VALUES` unlocks every control and restores `?` in the visor; re-locking produces the exact same level and power.
- Defaults produce **LV 8 · SSJ 3** and Power **11,280**.
