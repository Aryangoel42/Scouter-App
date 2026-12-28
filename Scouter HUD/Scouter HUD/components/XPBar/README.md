# XPBar

A chamfered segmented bar for XP: the day's progress toward the daily cap, or banked XP. Segments are 8px green blocks; the fill moves in four frame-steps (`--ease-step`) so each logged set visibly "nudges" it.

**Markup.** `<div class="sc-xp" data-sc-xp data-value="2420" data-max="2500">` > `.sc-xp__head` (`.sc-xp__label`, `.sc-xp__value` with a `[data-xp-out]` number) > `.sc-chamfer.sc-xp__track[role=progressbar]` holding `.sc-xp__fill` and `.sc-xp__gain`. Inside a `[data-sc-day]` checklist, `bundle.js` adds each set's `data-xp`, floats a gold `+20 XP`, and keeps `aria-valuenow` in sync. Set it directly with `Scouter.setXP(bar, value)`.

**States.** Default green. `--full` turns the blocks gold at 100% — the trigger for a boss fight. `--drained` turns them crimson while Battle Fatigue is active.

**Data.** Bind `data-value` to today's earned XP and `data-max` to the daily cap from the level's matrix; banked XP uses the user's total.
