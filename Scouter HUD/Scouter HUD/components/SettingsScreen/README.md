# SettingsScreen

**Stage 0.8 (closing D1).** Dedicated 390 × 844 Settings screen reached from the Scouter app bar gear icon.

All 9 rows are at least 56 px tall with label on the left, control on the right, and 44 px+ touch targets. Toggle switches render explicit `ON` / `OFF` words (never colour alone) with `role="switch"` and `aria-checked`.

1. **Sound effects** — `ON` / `OFF`, notes "Follows silent switch", synced with the 44 × 44 px app-bar speaker mute button (`speaker` / `speaker-off` icons from `bundle.js`).
2. **Haptic feedback** — `ON` / `OFF`.
3. **Reduced motion** — `AUTO` / `ON` / `OFF` segmented radio group.
4. **Combat assist** — `OFF` / `ON` (`0.5× boss regen rate`).
5. **Rest day** — `MON`–`SUN` selector (default `SAT`) with note "Applies next week".
6. **Daily reminder** — `OFF` / `ON` toggle paired with a time picker (`07:00`, enabled when ON; R18).
7. **Recalibrate scouter** — shows the 30-day cooldown state (`18D LEFT`).
8. **Cloud backup** — shows `SYNCED` or `LINK ACCOUNT` (click to toggle preview state).
9. **Delete account** — crimson button opening a focus-trapped `alertdialog` confirmation overlay (`Escape` closes, R19).
