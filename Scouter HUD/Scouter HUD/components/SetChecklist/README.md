# SetChecklist

Interactive workout logging checklist with full sets, partial sets, accessible `EDIT REPS`, and the final-set Limit Break bottom sheet (`D5`, `U7`).

## Box States
- **Empty**: `slate-raised` fill with `scouter-green-dim` edge.
- **Full**: Solid `saiyan-gold` fill with obsidian check (`+10 XP`).
- **Partial**: `1.5px solid var(--saiyan-gold)` outline, `var(--partial-fill)` background (gold 20%), solid gold tabular rep count.
- **Limit Break (+2)**: Full set with `+2` badge on the final set of a primary movement (`1.5×` XP across that exercise's sets that day per R2: `+10` final set + `round(0.5 × sets × 10)` bonus).

## Partial-Set Logging (U7)
- Every row includes a visible, keyboard-reachable `EDIT REPS` button (44px hit target).
- Long-pressing any set box (450 ms) also opens the same `RepStepper`.
- Range is `1` to target reps. Proportional XP: `max(1, Math.round(10 * logged / target))` (e.g. `7/10 → +7 XP`, `1/15 → +1 XP`).

## Limit-Break Bottom Sheet
- Offers `STANDARD SET` vs `+2 REPS (LIMIT BREAK)`.
- Triggers **only** on the final set of a primary movement (`primary: true`).
- Hidden automatically if any partial set has been logged on that exercise.
- Fully keyboard accessible (`Escape` closes, focus returns to the opener).

## Reuse for Warm-up & Rope Blocks (U6)
- The same checklist box model is reused for Mon–Fri warm-up blocks (6 boxes, `+25 XP` bonus) and Tuesday rope blocks (100-rep singles or 20-rep double-under sets).
