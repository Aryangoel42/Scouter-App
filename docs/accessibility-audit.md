# Scouter — Accessibility Audit (WCAG 2.2 AA)

Date: 2026-12-29 · Stage 7.1

This document audits all 7 Scouter screens (and shared interactive components) against **WCAG 2.2 AA** criteria and the UX Spec accessibility rules (pp. 9–10). Automated assertions live in [accessibility.test.tsx](file:///c:/Users/aryan/OneDrive/Desktop/goku%20app/app/components/__tests__/accessibility.test.tsx).

> [!IMPORTANT]
> **Manual hardware QA remaining:** Physical-device walkthroughs with **iOS VoiceOver** and **Android TalkBack** (focus traversal order, modal focus return, swipe gestures on sliders, and live-region verbosity) remain flagged for release-candidate hardware testing before any build leaves the developer's phone.

---

## 1. Color Contrast Audit (Token Pairs)

Computed using WCAG 2.x relative luminance formula. Semi-transparent visor surfaces (`visor-deep`, `visor-tint`) are alpha-composited over `obsidian` (`#0b0e14`). Target: **≥ 4.5:1** for normal text (AA).

| Foreground Token | Background Surface | Composited Bg | Ratio | Status |
| --- | --- | --- | --- | --- |
| `scouter-green` (`#00ff66`) | `obsidian` (`#0b0e14`) | `#0b0e14` | **14.25:1** | PASS (AAA) |
| `saiyan-gold` (`#f3c304`) | `obsidian` (`#0b0e14`) | `#0b0e14` | **11.61:1** | PASS (AAA) |
| `ink` (`#e6ffef`) | `obsidian` (`#0b0e14`) | `#0b0e14` | **18.32:1** | PASS (AAA) |
| `ink-muted` (`#8fa3b3`) | `obsidian` (`#0b0e14`) | `#0b0e14` | **7.41:1** | PASS (AAA) |
| `kaioken-crimson` (`#ff2a54`) | `obsidian` (`#0b0e14`) | `#0b0e14` | **5.25:1** | PASS (AA) |
| `scouter-green` (`#00ff66`) | `slate` (`#141a24`) | `#141a24` | **12.88:1** | PASS (AAA) |
| `saiyan-gold` (`#f3c304`) | `slate` (`#141a24`) | `#141a24` | **10.49:1** | PASS (AAA) |
| `ink` (`#e6ffef`) | `slate` (`#141a24`) | `#141a24` | **16.55:1** | PASS (AAA) |
| `ink-muted` (`#8fa3b3`) | `slate` (`#141a24`) | `#141a24` | **6.70:1** | PASS (AA) |
| `kaioken-crimson` (`#ff2a54`) | `slate` (`#141a24`) | `#141a24` | **4.75:1** | PASS (AA) |
| `scouter-green` (`#00ff66`) | `visor-deep` (`rgba(58,10,24,0.84)`) | `#320a15` | **12.96:1** | PASS (AAA) |
| `saiyan-gold` (`#f3c304`) | `visor-deep` (`rgba(58,10,24,0.84)`) | `#320a15` | **10.55:1** | PASS (AAA) |
| `ink` (`#e6ffef`) | `visor-deep` (`rgba(58,10,24,0.84)`) | `#320a15` | **16.65:1** | PASS (AAA) |
| `ink-muted` (`#8fa3b3`) | `visor-deep` (`rgba(58,10,24,0.84)`) | `#320a15` | **6.74:1** | PASS (AA) |
| `scouter-green` (`#00ff66`) | `visor-tint` (`rgba(255,42,84,0.22)`) | `#411422` | **11.50:1** | PASS (AAA) |
| `saiyan-gold` (`#f3c304`) | `visor-tint` (`rgba(255,42,84,0.22)`) | `#411422` | **9.36:1** | PASS (AAA) |
| `ink` (`#e6ffef`) | `visor-tint` (`rgba(255,42,84,0.22)`) | `#411422` | **14.77:1** | PASS (AAA) |
| `ink-muted` (`#8fa3b3`) | `visor-tint` (`rgba(255,42,84,0.22)`) | `#411422` | **5.98:1** | PASS (AA) |
| `on-accent` (`#0b0e14`) | `saiyan-gold` (`#f3c304`) | `#f3c304` | **11.61:1** | PASS (AAA) |
| `on-accent` (`#0b0e14`) | `kaioken-crimson` (`#ff2a54`) | `#ff2a54` | **5.25:1** | PASS (AA) |
| `obsidian` (`#0b0e14`) | `scouter-green` (`#00ff66`) | `#00ff66` | **14.25:1** | PASS (AAA) |

---

## 2. Screen-by-Screen WCAG 2.2 AA Audit

| Screen / State | Reading Order | Roles & Labels | Live Regions | Touch Targets (≥44×44) | Motion (`reducedMotion`) | Font Scaling (T7) | No Colour-Only / No Long-Press-Only |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **ConsentScreen** | Lockup → heading → disclaimer card → privacy summary → analytics switch → sticky CTA | `switch` (`checked`) with explicit `Usage analytics` label; `button` CTA | Static copy | Switch `68×44`, CTA `minHeight: 48` | Static layout | Pixel `false`; body/body-sm `≤ 1.3×` | Switch shows explicit `ON` / `OFF` text |
| **CalibrationScreen** (`initial` & `recalibrate`) | `ScouterVisor` → intro → 4 `VectorCard`s → sticky lock/edit/enter footer | `radiogroup`/`radio` tiers; vector-named sliders/steppers; `silhouette` has alt text; decorative SVGs hidden | `visor-status`, `visor-power`, `visor-form` use `accessibilityLiveRegion="polite"` | Tier buttons, stepper `−`/`+`, lock/edit/enter buttons all `≥ 44×44` | Reads store `settings.reducedMotion` via `resolveReducedMotion`; skips scan animation & arrow shift | Pixel `false`; telemetry/body `≤ 1.3×` | Selected tier has border + text weight + `checked` state; vector caps shown as numbers |
| **HomeScreen · Main** (Mon/Wed/Fri) | `AppBar` → `HeroStage` → `XPBar` → banners → Warm-up → Exercises → `NavBar` | `SetChecklist` boxes announce `"<Exercise> set X of Y, done/empty/partial"`; `XPBar` is `progressbar` with `min`/`max`/`now` | XP updates / banners readable | Boxes are `40×40` visual inside `44×44` touch target; `EDIT REPS` is `≥ 44×44` | Hero fatigue pulse disabled when `reducedMotion` | Pixel `false`; telemetry/body `≤ 1.3×` | **No long-press-only path:** visible `EDIT REPS` button opens `RepStepper`; partial boxes display rep number |
| **HomeScreen · Rope** (Tue) | `AppBar` → `XPBar` → DU/Singles toggle → rope `SetChecklist` → half-volume rows | Toggle + confirmation sheet buttons labeled | XP bar updates | Toggle buttons & boxes `≥ 44×44` | Honors `reducedMotion` | Pixel `false`; telemetry/body `≤ 1.3×` | Selected rope mode shows active border + text |
| **HomeScreen · Ladder** (Thu) | `AppBar` → `XPBar` → warm-up → `HomeStopwatchHeader` → 6 rungs × 3 boxes | `START` button & disabled pre-start boxes announced | Timer & PB banner readable | `START` & boxes `≥ 44×44` | Tabular static numerals | Pixel `false`; telemetry/body `≤ 1.3×` | PB bonus uses explicit `+150 XP NEW PB` text |
| **HomeScreen · Run** (Sun) | `AppBar` → `XPBar` → `HomeRunCard` (LV 14 sprint toggle) | Labeled distance/duration inputs; `SAVE RUN` disabled state announced | Saved-run status | Toggle & Save `≥ 44×44` | Static layout | Pixel `false`; telemetry/body `≤ 1.3×` | Disabled Save uses text + `disabled` state |
| **HomeScreen · Rest / Recovery Pod** (Sat) | `AppBar` → `HeroStage` → `XPBar` → Recovery Pod card → mobility CTA | Button role on `LOG 10M MOBILITY (+25 XP)` | Completion banner | CTA `minHeight: 48` | Static layout | Pixel `false`; telemetry/body `≤ 1.3×` | Explicit `RECOVERY POD ACTIVE — STREAK PROTECTED` copy |
| **HomeScreen · Fatigue & ThreatAlert** | `HeroStage` (fatigued) → bean offer / crimson fatigue / green cleared banner → `ThreatAlertModal` | `Overlay` modal sets `accessibilityViewIsModal` and closes on `onRequestClose` | Banner copy readable | `USE SENZU BEAN`, `LOG 20M CARDIO`, `TO THE ARENA`, `LATER` all `≥ 44×44` | Fatigue red pulse stops under `reducedMotion` | Pixel `false`; telemetry/body `≤ 1.3×` | Explicit text banners (`FATIGUE CLEARED`, drained XP amount) |
| **ArenaScreen** (`locked`) | `AppBar` (mute) → Boss silhouette → HP / XP remaining / Limit Break status → `NavBar` | Mute button labeled; `NavBar` announces `"Arena, locked"` | Status text static | Mute button `44×44`, `NavBar` height `62` | Static | Pixel `false`; telemetry/body `≤ 1.3×` | Lock icon + word `LOCKED` + XP remaining |
| **ArenaScreen** (`engaged` / overlays) | `AppBar` (mute) → `BossHP` → Hero/Boss sprites → combat log → `StrikeGrid` → undo `Pill` | `BossHP` is `progressbar` with `min`/`max`/`now`; `StrikeGrid` buttons announce move, reps, damage & `disabled`; overlays use `Overlay` modal | Combat log & `Pill` use `accessibilityLiveRegion="polite"` | Quick Strike buttons `minHeight: 68`; undo `Pill` button `≥ 44×44` | Hit shake & white victory flash skipped under `reducedMotion`; sound/haptics stay on | Pixel `false`; telemetry/body `≤ 1.3×` | `ZENKAI +N%` text badge; 600 ms lockout uses `disabled` + opacity; Combat Assist halves regen |
| **VictoryScreen** | `Backdrop` → `LIMIT BREAK` / clear counter banner → `HeroStage` → matrix summary → `RETURN TO CHAMBER` | Primary button labeled | Clear counter / new form text | CTA `minHeight: 48` | Skips flash/celebration animation when `reducedMotion` | Pixel `false`; telemetry/body `≤ 1.3×` | Explicit `CLEAR #N` and new level benchmark text |
| **ScouterScreen** | `AppBar` (mute + `gear`) → `PowerReading` → Stats card → `BossRadar` → 16-level `LevelRoadmap` | `gear` & mute buttons labeled; each roadmap row is `button` with `expanded` state and `"Level N, <Form>, <State>"` label | `PowerReading` updates live | Mute & `gear` `44×44`; roadmap rows `minHeight: 48` | `PowerReading` skips count-up straight to final value under `reducedMotion` | Pixel `false`; telemetry/body `≤ 1.3×` | Every roadmap row carries explicit word: `CLEARED`, `SKIPPED`, `CURRENT`, or `LOCKED` |
| **SettingsScreen** | `AppBar` (back + mute) → 9 rows → Delete / Conflict `Overlay` modals | Switches expose `switch` + `checked`; motion options expose `radio`; modals trap focus | Cooldown & permission-denied text visible | Every row `minHeight: 56`; all controls `≥ 44×44` | Controls motion override (`AUTO`/`ON`/`OFF`) | Pixel `false`; telemetry/body `≤ 1.3×` | Every toggle shows explicit word `ON` or `OFF`, never color alone |

---

## 3. Shared Component Spot-Checks & Deferred Hardware QA

- **Scanlines overlay (`app/components/Scanlines.tsx`):** Mounted with `pointerEvents="none"`, `accessibilityElementsHidden`, and `importantForAccessibility="no-hide-descendants"` so screen readers never stop on it.
- **No accidental `TODO` / missing labels in audited components:** Zero critical automated defects found in contrast, touch targets, `EDIT REPS` reachability, non-colour state labels, or `reducedMotion` props.
- **Manual VoiceOver / TalkBack checklist (hardware QA):**
  1. Walk **Consent → Calibration → Home → Arena → Victory → Scouter → Settings** with iOS VoiceOver enabled; confirm logical focus order and that closing `Overlay`/`BottomSheet` returns focus to the opener.
  2. Repeat on a physical Android device with TalkBack; confirm `NavBar` tab states announce correctly, `Slider` adjusts in steps of 1, and Android hardware back closes overlays cleanly.
  3. Test with OS **Larger Text** at 130% and **Reduce Motion** ON.
