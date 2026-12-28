# HomeStopwatchHeader

Pinned master stopwatch header for Thursday's descending ladder time trial (`weekly.thursdayLadder` in `content/levels.json`).

## Rules Implemented (R16)
- Starts on explicit `START` tap and tracks wall-clock elapsed time (`Date.now()`).
- Renders all 6 rungs × 3 boxes using `SetChecklist` box styling (60 singles, 50 sit-ups, 40 leg raises, 30 mountain climbers, 20 double unders / Tier 1 60 singles, 10 burpees).
- Stops automatically when the **last (3rd) burpee box** is ticked.
- Displays PB in tabular numerals.
  - First run sets PB with **no bonus**.
  - Beating an existing PB shows the gold `+150 XP NEW PB` banner.
