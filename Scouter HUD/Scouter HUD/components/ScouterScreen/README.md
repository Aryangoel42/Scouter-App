# ScouterScreen

Power reading, lifetime totals, 16-level roadmap, and boss radar (Stage 0.14 · gaps **U4, D8**).

- App bar includes 44 × 44 px **`speaker` / `speaker-off`** quick-mute control and 44 × 44 px **`gear`** Settings button from `bundle.js`.
- Stats card includes **`LIFETIME TOTALS`** (Push, Pull, Squat, Rope) per **U4**.
- All 16 roadmap rows pull real primary skills, bosses, backdrops, HP, and graduation benchmarks from `content/levels.json` with 4 explicit text states: `CLEARED`, `SKIPPED`, `CURRENT`, `LOCKED`.
- Interactive preset switcher previews:
  - **LV 8 Calibrated** — Power `11,280`, LV 1–7 `SKIPPED`, LV 8 `CURRENT`, LV 9–16 `LOCKED`, `0` bosses defeated, `0` lifetime totals.
  - **LV 16 · 2 Clears** — Power `116,800`, `CLEARS: 2`, Planet-Eater Moro HP `30,000 (+20%)`, LV 1–15 `CLEARED`, LV 16 `CURRENT`, `17` bosses defeated, `94,240` lifetime XP.
