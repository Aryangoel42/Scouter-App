# Stage 0.4 Decisions — Content Data File

Date: 2026-12-28
Sources: pasted Master Spec §4.1 and §4.2, plus `Scouter HUD — UX Spec.pdf` (pp. 7–9, 11–14, 18–21).

## Approved decisions (Q1–Q8)

1. **Run units (Q1):** Convert miles from §4.2 to kilometres, rounded to 0.1 km:
   - 1.5 mi → 2.4 km, 2 mi → 3.2 km, 3 mi → 4.8 km, 4 mi → 6.4 km, 5 mi → 8.0 km, 6 mi → 9.7 km, 8 mi → 12.9 km, 10 mi → 16.1 km, 10K → 10.0 km, half-marathon → 21.1 km.
2. **Per-side moves (Q2):** Moves marked `/s` get one checkbox per set, completed once both sides are done (`perSide: true`).
3. **2-for-2 primaries (Q3):** In each of `push1`, `pull`, and `legs`, the first rep-based exercise (not timed holds) has `primary: true`. Timed holds are never primary and never offer a limit break (e.g. LV 1 Pull primary is Inverted Rows, not Dead Hang).
4. **Tuesday rope boxes (Q4):** One exercise in column `rope`, 10 XP per box:
   - LV 1: 5 × 60 s (`Singles`, `unitLabel: "minute"`).
   - LV 2: 3 × 100 singles.
   - LV 3: 5 × 100 singles.
   - LV 4: 8 boxes of 100 singles with `lastSetReps: 50` (750 total).
   - LV 5: 10 × 100 singles.
   - LV 6: 5 × 60 s (`5 Singles / 1 Double Drill`, `unitLabel: "minute"`).
   - LV 7: 1 × 50 double unders.
   - LV 8: two toggle options — default 15 × 20 double unders (`3x(20x5)`), alternate 10 × 100 singles.
   - LV 9: 3 × 50 double unders.
   - LV 10–12 (unbroken DU): 3 × 50, 3 × 75, 3 × 100 (`unitLabel: "round"`).
   - LV 13: 5 × 100 heavy rope.
   - LV 14: 5 × 60 s (`Triple Under Drill`, `unitLabel: "minute"`).
   - LV 15: 3 rounds of 50 DU + 5 triples (`sets: 3, reps: 1, unitLabel: "round"`).
   - LV 16: 3 × 10 triple unders.
5. **Entries without explicit sets/distances (Q5):**
   - LV 16 Legs "Full Pistol Mastery" → Full Pistol Squats, 5 × 10/side, primary.
   - LV 10 run "5 mi + Sprints" → 8.0 km run plus 5 sprint boxes (`sprintsMode: "addOn"`, `default: "run"`).
   - LV 14 run "10x Hill Sprints" → 10 hill-sprint boxes by default, with a 13.0 km run alternate (`sprintsMode: "alternate"`, `default: "sprints"`).
6. **Name discrepancies (Q6):** UX Spec names win: LV 8 boss is `"Majin Buu (Fat)"` (not `"Fat Buu"`), and LV 2 backdrop is `"Gizard Wasteland"` (not `"Gizard Wasteland (Day)"`).
7. **Graduation benchmark (Q7):** Display-only string shown on the roadmap row and Victory screen; no gating or logging.
8. **Row list and notation (Q8):**
   - Each level shows exactly the moves listed in §4.2, in column order.
   - Combined `A/B` entries (e.g. `Diamond/Sphinx`) remain a single row.
   - Timed moves (`…s`) use `seconds` instead of `reps`.
   - Tuesday `halfVolume` references the first move in `push1`, `push2`, `pull`, and `legs` (computed as `ceil(sets / 2)` by the engine, not stored).
   - LV 8 uses `reps × sets` notation in the source table (`25x10` → `sets: 10, reps: 25`), whereas LV 1–7 and LV 9–16 use `sets × reps`.

## Deferred / unconfirmed

- **R8 (second-move calibration caps):** Unconfirmed because the pasted §4.1/§4.2 text does not include calibration rules. Default caps remain in `content/calibration.json`: dips `15` (range `0–30`), single-unders `100` (range `0–200`), double-unders `30` (range `0–60`).
