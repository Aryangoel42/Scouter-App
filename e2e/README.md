# Scouter — Maestro End-to-End Flows

Stage 7.2 declarative end-to-end flows covering all 5 UX Spec journeys (`Scouter HUD — UX Spec.pdf` pp. 2–3).

## Flows

| File | Journey | Coverage |
| --- | --- | --- |
| `journey-0-calibration.yaml` | 0 · The Scouter Calibration | Fresh-install Consent gate (analytics OFF by default) → LV 8 / `11,280` Calibration defaults → Lock → `← Edit values` → Re-lock → Enter Time Chamber → Home Day 1 banner. |
| `journey-1-daily-grind.yaml` | 1 · The Daily Grind | Main-day set tick (+10 XP), active-day untick (R14), accessible partial-set entry via `EDIT REPS` (U7), and Locked Arena check (no Engage button). |
| `journey-2-limit-break.yaml` | 2 · The Limit Break | Threat alert `LATER — KEEP TRAINING` deferral (R12), glowing Arena tab, Engage hiding NavBar, Quick Strike + 5-second `UNDO` pill, Pause/Resume, and Retreat → Stay. |
| `journey-3-scouter-check.yaml` | 3 · The Scouter Check | Scouter tab (`PowerReading`, `lifetime_stats` Push/Pull/Squat/Rope totals, `BossRadar`, 16-level `LevelRoadmap`), Settings gear navigation, and Delete account confirmation gate (R19). |
| `journey-4-fatigue-penalty.yaml` | 4 · The Penalty | Senzu Bean offer (`bean-offer-card`) / Fatigued crimson banner (`fatigue-banner`) → `LOG 20M CARDIO` → `FATIGUE CLEARED` confirmation banner → return to normal Home. |

## Running on iOS Simulator or Android Emulator

1. Install Maestro CLI:
   ```bash
   curl -Ls "https://get.maestro.mobile.dev" | bash
   ```
2. Build and launch the Expo dev client (`com.scouter.app`) on your target simulator/emulator:
   ```bash
   cd app
   npx expo run:ios      # iOS Simulator
   # or
   npx expo run:android  # Android Emulator
   ```
3. Run a single journey or the full suite from the repo root:
   ```bash
   maestro test e2e/journey-0-calibration.yaml
   maestro test e2e/
   ```

## Deterministic Time, Offline & Crash-Recovery Hardening

Deterministic clock-advancing, timezone-shift, two-device offline sync (`A→B === B→A`), and kill-mid-fight / kill-mid-ladder recovery tests run headlessly in Jest without flakiness:

```bash
cd app
npx jest store/__tests__/hardening.test.ts
```
