# HomeScreen

**Journey 1 — The Daily Grind.** Full LV 8 training dashboard with every Home state (`D4`, `D8 Home`, `U1`, `U3`, `U6`, `U7`) and day-mode variants (`0.12`).

## Persistent Chrome
- **StatusBar**: Shows `LOCAL CACHE · SYNC PENDING` in `ink-muted` on `syncPending`.
- **App bar**: `SCOUTER` lockup, `12D STREAK` badge, and up to 3 **Senzu Bean pips** (`U1`).
- **XP Bar + Limit Break Counter**: Displays `LIMIT BREAK 0/2 | 1/2 | 2/2` directly under the XP bar at all times (`U3`).
- **Scroll viewport**: Bottom padding ensures the `NavBar` never covers the last exercise row (`L-Sit`).

## LV 8 Main Matrix (`content/levels.json`)
1. Push-ups — `10×25` (`primary: true`)
2. Diamond/Sphinx Push-ups — `10×15`
3. Pull-ups — `10×10` (`primary: true`)
4. Squats — `10×20` (`primary: true`)
5. Calf Raises — `10×25`
6. Sit-ups — `10×15`
7. Plank — `3×60s` (opens `HomeIsometricModal`)
8. Hollow Hold — `3×45s` (opens `HomeIsometricModal`)
9. L-Sit — `3×30s` (opens `HomeIsometricModal`)

## Interactive Variants
- `main`: Mon/Wed/Fri with optional warm-up block (6 boxes, `+25 XP`) and all 9 LV 8 rows.
- `day1`: 0 XP + `DAY 1 INITIALIZED — TAP A SET BOX AFTER EACH UNBROKEN SET TO CHARGE KI`.
- `recovery`: Saturday Recovery Pod `RECOVERY POD ACTIVE — STREAK PROTECTED` + optional gold `LOG 10M MOBILITY (+25 XP)`.
- `syncPending`: StatusBar shows `LOCAL CACHE · SYNC PENDING`.
- `fatigueCleared`: Green banner `FATIGUE CLEARED — 100% KI RESTORED`.
- `xpFull`: XP bar at MAX, `LIMIT BREAK 1/2`, gold pill `XP FULL — HIT +2 REPS ON FINAL SETS (1/2) TO UNLOCK BOSS`.
- `threat`: `ThreatAlert` with `TO THE ARENA` + `LATER — KEEP TRAINING`.
- `tuesdayRope`: LV 8 Double Unders / Singles toggle + half-volume rows (5 sets each).
- `thursdayLadder`: `HomeStopwatchHeader` + 6 rungs × 3 boxes (stops on 3rd burpee box).
- `sundayRun`: `HomeRunCard` (km, 1 decimal, duration, `8.0 km · Steady`, LV 14 hill-sprints note).
