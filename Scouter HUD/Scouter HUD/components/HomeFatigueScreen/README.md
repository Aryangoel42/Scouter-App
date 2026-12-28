# HomeFatigueScreen

**Journey 4 — The Penalty.** Shown on the first open after an unexcused missed training day. The Backdrop adds the `--alert` crimson wash; HeroStage switches to `--fatigue` (the sprite pulses red, badge reads `Fatigued`); a crimson Banner names the penalty in numbers ("5% of banked XP drained (−210). XP is paused"); the banked XPBar shows `--drained`; and a crimson card offers the two ways out — **Log Tuesday cardio** (primary, today's scheduled session) or **Make up Monday**.

**Rules.** No checklist and no XP gain while fatigued; the screen is about one decision. Completing either option removes the overlay, restores the normal HomeScreen and resumes XP. The drain is stated once and not repeated as a notification.

**Data.** `fatigued: true` and `xpDrained` from the missed-day check; the drain percentage comes from the product rules (5% shown here as sample).
