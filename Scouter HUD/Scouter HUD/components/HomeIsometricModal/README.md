# HomeIsometricModal

Core-hold countdown modal for timed isometric exercises (Plank `3×60s`, Hollow Hold `3×45s`, L-Sit `3×30s`).

## States & Flow
- **Ready**: Shows target hold duration in tabular numerals (`01:00`, `00:45`, `00:30`) and `START 3S PREP`.
- **3s Prep**: Counts down `3 → 2 → 1` in Saiyan Gold so the athlete can brace before the hold starts.
- **Running**: Wall-clock (`Date.now()`) countdown in Scouter Green with progress ring and tabular numerals.
- **Done (`00:00`)**: Marks the set complete (`+10 XP`), displays confirmation, and signals vibrate / chime cue.
- **Stop Early (Partial Hold)**: Logs elapsed seconds with proportional XP (`max(1, Math.round(10 * elapsed / target))`).
- **Cancel / Escape**: Resets and closes without logging a set.
