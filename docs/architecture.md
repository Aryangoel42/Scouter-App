# Scouter — Architecture Record

Date: 2026-12-28 · Stage 0.5 (closes **T1, T2, T5, T6, T7, T9, T10**)

This document records the technical stack, module boundaries, native rendering primitives, feedback services, responsive layout rules, testing strategy, and telemetry model for **Scouter** before Phase 1 scaffold code begins.

> [!NOTE]
> The throwaway real-phone 60 fps scroll spike (10 glowing `ChamferBox` cards under `Scanlines`) is **deferred to Stage 1.3**, when the Expo scaffold and SVG primitives exist to profile on physical hardware. No frame-rate number is assumed or recorded here.

---

## 1. Stack & Platform Targets (T1)

| Area | Choice | Why | Rejected |
| --- | --- | --- | --- |
| Runtime & Framework | Expo (CNG / Prebuild with `expo-dev-client`, latest stable SDK 52+) + React Native + strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`, zero `any` / `@ts-ignore`) | Managed config plugins, fast iteration, and native module support for Firebase, SVG, audio, and haptics without hand-maintaining raw Xcode/Gradle projects. | Bare React Native CLI (higher native maintenance overhead); Flutter (abandons React Native terms and TypeScript engine alignment in the UX Spec); Expo Go-only (cannot load native Firebase offline persistence or Crashlytics). |
| Minimum OS | iOS 16+ and Android 10+ (API 29+) | Covers modern safe areas, haptics, and WebP decoding without legacy polyfills. | iOS 14 / Android 8 (extra compatibility burden for <2% device share). |
| Navigation | React Navigation (`@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs`) | Explicit control over hiding the tab bar during Arena combat, blocking Android hardware back on tab roots, and switching cleanly between first-run (`Consent → Calibration`) and main tabs (`Home`, `Arena`, `Scouter` + `Settings`). | Expo Router (file-based URL routing adds unnecessary abstraction for a fixed 3-tab + modal state machine). |
| State Management | Zustand (single `appStore` mediating between pure `engine/` functions and `data/` repository) | Minimal boilerplate, selector-based re-renders for 60 fps combat/checklist updates, and trivial unit testing with injected fake repository and fake clock. | Redux Toolkit (heavier ceremony for a single-player app); React Context (broad subtree re-renders on 1-second combat ticks). |
| Backend, Auth & Local Storage | Firebase (`@react-native-firebase/app`, `auth`, `firestore`) with native Firestore offline persistence, plus `@react-native-async-storage/async-storage` (or `expo-sqlite` key-value store) behind a `Repository` TypeScript interface | Native Firestore provides true offline persistence and `hasPendingWrites`; local storage ensures Day 1 calibration works in airplane mode before anonymous auth succeeds (R20), saves mid-fight snapshots on every strike (R13), and persists settings locally. | Firebase Web JS SDK in React Native (lacks native IndexedDB offline persistence); Supabase or custom backend (UX Spec and Stage 3.1 explicitly target Firestore + security rules). |

---

## 2. Module Architecture & One-Way Dependency Rules

Dependencies flow strictly downward. The rules engine contains zero UI, zero React, zero Firebase, and zero ambient clock or randomness calls.

```mermaid
flowchart TD
    screens["screens/ (Consent, Calibration, Home, Arena, Victory, Scouter, Settings)"]
    components["components/ (theme.ts, ChamferBox, Scanlines, HUD widgets)"]
    store["store/ (appStore.ts — Zustand)"]
    services["services/ (sound, haptics, motion, settings, telemetry, notifications)"]
    data["data/ (repository.ts, auth.ts, converters.ts)"]
    engine["engine/ (pure TS rules, combat reducer, XP, calendar)"]
    content["content/ (levels.json, calibration.json + schemas)"]
    platform["Platform SDKs (Firebase, AsyncStorage, Audio, Haptics, Notifications)"]

    screens --> components
    screens --> store
    screens --> services
    store --> engine
    store --> data
    store --> services
    components --> engine
    data --> engine
    data --> platform
    services --> platform
    engine --> content
```

- **Why:** Isolates every product rule in pure functions testable in milliseconds with deterministic fake clocks, keeps screens thin, and lets storage or feedback backends swap via interfaces.
- **Rejected:** Putting XP/combat calculations inside React hooks or screen components (hard to test, easy to duplicate or drift between Home, Scouter, and Arena).

### Allowed Imports by Layer

| Layer | May import | Must NOT import |
| --- | --- | --- |
| `engine/` | `content/*.json` (via `engine/content.ts` loader only) | `react`, `react-native`, `expo-*`, `firebase`, `@react-native-firebase/*`, `zustand`, `store/`, `data/`, `components/`, `screens/`, `services/`, or ambient `Date.now()` / `Math.random()` |
| `data/` | `engine/` (types + recomputation), Firebase, local storage | `react`, `react-native` UI, `components/`, `screens/`, `store/` |
| `services/` | Platform audio/haptics/motion/notification/telemetry SDKs | `screens/`, `components/`, `data/` |
| `components/` | `components/theme.ts`, `engine/` (types/constants only) | `store/`, `data/`, Firebase, `screens/`, wall-clock `Date.now()` |
| `store/` | `engine/`, `data/`, `services/` | `screens/`, `components/` |
| `screens/` | `components/`, `store/`, `services/` | `data/repository`, `data/auth`, Firebase SDKs directly |

### CI Lint Enforcement

ESLint (`no-restricted-imports` + custom rule/regex check) runs in CI and fails the build if:
1. Any file under `engine/**` imports React, React Native, Expo, Firebase, Zustand, or upper layers.
2. Any file under `screens/**` imports `data/repository`, `data/auth`, or `@react-native-firebase/*` directly.
3. Any file under `components/**` imports `store/` or `data/`.
4. Any hex colour literal (`#[0-9a-fA-F]{3,8}`) or font family name string appears outside `components/theme.ts`.

---

## 3. Native Drawing Strategy: Chamfers, Glows & Scanlines (T2)

- **Why:** `react-native-svg` renders exact 45° top-left / bottom-right chamfers (`8px` `bevel-md`, `4px` `bevel-sm`), crisp `1.5px` strokes (`stroke-hud`), and deterministic geometry across 360–430 pt screens with a small bundle footprint.
- **Rejected:** Pure React Native `View` borders (cannot cut 45° corners cleanly); CSS `clip-path` and `filter: drop-shadow` (web-only); `@shopify/react-native-skia` as default (heavier binary size — kept only as a fallback if Stage 1.3 fails 60 fps on a real phone).

### `ChamferBox` Primitive

- Measures its bounding box (`width = W`, `height = H`) via `onLayout` (or explicit prop dimensions).
- Draws an absolute-positioned `<Svg pointerEvents="none">` layer behind `children`.
- Chamfer polygon vertices for bevel `b` (`8` for `bevel-md`, `4` for `bevel-sm`):
  `(b, 0) → (W, 0) → (W, H - b) → (W - b, H) → (0, H) → (0, b)`.
- Variants mirror `.sc-chamfer`:
  - `default`: `card-fill` (`slate-glass`), `card-edge` (`scouter-green`), `1.5px` stroke, no glow.
  - `gold`: `card-fill`, `card-edge-active` (`saiyan-gold`), optional glow.
  - `crimson`: `card-fill`, `card-edge-alert` (`kaioken-crimson`), optional glow.
  - `dim`: `card-fill`, `scouter-green-dim` (`50%` green), no glow.
  - `small`: uses `bevel-sm = 4px` (badges, pips, thumbs).
  - `solid`: uses solid `slate` fill (sheets, modals).

### Glow (Non-Clipping, Cross-Platform)

- Off by default; enabled only on the active gold card, primary/danger buttons, alert cards, and explicit `.sc-chamfer--glow`.
- Expands the SVG canvas with a negative inset margin of `12px` around the box so glow never clips at the layout edge.
- Renders 3 concentric outer chamfer polygons with stepped stroke widths (`3px`, `6px`, `10px`) and decreasing opacity (`0.35`, `0.18`, `0.08`) in the variant's glow colour (`gold-500`, `crimson-500`, or `green-500`), avoiding Android `FeDropShadow` inconsistencies.

### `Scanlines` Overlay

- Full-screen `React.memo` overlay mounted above the root navigator.
- Uses `pointerEvents="none"`, `accessibilityElementsHidden={true}`, and `importantForAccessibility="no-hide-descendants"`.
- Renders a `react-native-svg` `<Pattern id="scanlines" width="4" height="4" patternUnits="userSpaceOnUse">` containing `<Rect x="0" y="0" width="4" height="1" fill="rgba(0, 255, 102, 0.04)" />` tiled across a `100% × 100%` `<Rect>`.
- **Fallback if profiling shows GPU overhead:** 1×4 tiled PNG via `<Image resizeMode="repeat" />`.

### Real-Phone 60 fps Spike (Deferred to Stage 1.3)

Because no Expo project or physical device is connected in Phase 0, the throwaway benchmark (scrolling 10 glowing `ChamferBox` cards beneath `Scanlines` on a physical phone) is deferred to **Stage 1.3**. Stage 1.3 must record the measured FPS before Stage 1.4 or Phase 5 begins, switching to Skia or tiled PNG if frame rate drops below 60 fps.

---

## 4. Audio & Haptic Cue Table (T5, T6)

### Sound Engine (`services/sound.ts`)

- **Library:** `expo-audio` (Expo SDK 52+, with `expo-av` Audio API as documented fallback).
- **Format:** Pre-rendered 16-bit PCM mono 44.1 kHz square-wave WAV files (~3–15 KB each), generated deterministically from a Node script (`tools/audio/generate-cues.mjs`).
- **Why:** Web Audio API (`AudioContext`) does not exist in React Native; pre-rendered WAVs preload once into memory for <15 ms latency, work offline, and obey the hardware silent switch (`playsInSilentMode: false` in `expo-audio`, `playsInSilentModeIOS: false` in `expo-av`).
- **Rejected:** WebView Web Audio bridge (latency and battery drain); native C++ synth module (overkill for 16 tiny retro cues).
- **Voice & lifecycle rules:**
  - Maximum **3** concurrent voices.
  - Priority-1 cues preempt the lowest-priority active voice so rapid strikes never stack into noise.
  - No audio plays before the first user gesture.
  - Respects both the phone's hardware silent switch and the Settings mute toggle (plus quick-mute icon in Arena and Scouter app bars).
  - Stops/suspends active voices on `AppState` background; never replays queued cues on resume.

### Haptics Engine (`services/haptics.ts`)

- **Library:** `expo-haptics`, called together with sound through a single `feedback(cueName)` helper.
- **Why:** Built into Expo, maps cleanly to iOS Taptic Engine and Android `HapticFeedbackConstants`.
- **Rejected:** `react-native-haptic-feedback` (extra native config for no benefit); raw `Vibration.vibrate` only (coarse feel on iOS).
- Under `reducedMotion`, visual shakes/flashes/glitches/count-ups stop, while sound and haptics **still fire** unless muted/disabled in Settings.

### Complete Cue Table

Freq/duration values match `Scouter HUD — UX Spec.pdf` (pp. 6–7, 15–16) and `Scouter HUD/components/bundle.js`.

| Cue ID | Event | Waveform / Freq (Hz · ms) | WAV Filename | Priority | iOS Haptic (`expo-haptics`) | Android Haptic (`expo-haptics`) | Visual Twin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `set_ticked` | Home / rope / ladder box ticked | `988 Hz · 70 ms` | `set-ticked.wav` | 3 | `ImpactFeedbackStyle.Light` | `ImpactFeedbackStyle.Light` | Gold fill, `+10 XP` nudge |
| `set_unticked` | Home box unticked | `440 Hz · 50 ms` | `set-unticked.wav` | 4 | `selectionAsync` | `selectionAsync` | Box clears, XP subtracts |
| `workout_complete` | All main boxes completed | `1319 Hz · 160 ms` | `workout-complete.wav` | 2 | `NotificationFeedbackType.Success` | `NotificationFeedbackType.Success` | Gold "Workout complete" banner |
| `calibration_tick` | Calibration vector level changed | `440 + level×40 Hz · 40 ms` | `cal-tick-01.wav` … `cal-tick-16.wav` | 4 | `selectionAsync` | `selectionAsync` | Arrows step inward, readout updates |
| `calibration_lock` | Calibration target locked | `1175 Hz · 160 ms` | `calibration-lock.wav` | 2 | `NotificationFeedbackType.Success` | `NotificationFeedbackType.Success` | Visor locks, `? → L{level}` |
| `engage` | Arena fight engaged | `523 Hz · 120 ms` | `engage.wav` | 2 | `ImpactFeedbackStyle.Medium` | `ImpactFeedbackStyle.Medium` | Timer starts at `00:60`, strike grid unlocks |
| `strike_contact` | Arena strike lands | `196 Hz · 90 ms` | `strike-contact.wav` | 1 | `ImpactFeedbackStyle.Heavy` | `ImpactFeedbackStyle.Heavy` | Damage number, sprite hit, shake |
| `strike_undo` | Strike undone within 5 s | `260 → 196 Hz · 80 ms` | `strike-undo.wav` | 2 | `ImpactFeedbackStyle.Light` | `ImpactFeedbackStyle.Light` | HP restored, "Set removed" pill |
| `boss_regen_tick` | Boss regenerates HP (60 s) | `165 → 131 Hz · 80 ms` | `boss-regen-tick.wav` | 3 | `none` | `none` | HP bar refills, crimson tick |
| `regen_warning_10s` | Last 10 s before regen (each s) | `880 Hz · 40 ms` | `regen-warning-10s.wav` | 2 | `none` | `none` | Timer turns crimson |
| `boss_timeout` | Fight idle for 180 s | `300 → 150 Hz · 250 ms` | `boss-timeout.wav` | 1 | `NotificationFeedbackType.Warning` | `NotificationFeedbackType.Warning` | Crimson "BOSS ESCAPED" banner |
| `victory` | Boss HP reaches 0 | `1568 Hz · 300 ms` | `victory.wav` | 1 | `NotificationFeedbackType.Success` | `NotificationFeedbackType.Success` | White flash, `VictoryScreen` |
| `threat_appears` | Boss gate unlocks (`bossUnlocked`) | `784 / 587 Hz alternating · 400 ms` | `threat-appears.wav` | 1 | `NotificationFeedbackType.Warning` | `NotificationFeedbackType.Warning` | `ThreatAlert` opens, Arena tab glows |
| `fatigue_alert` | Unexcused missed day triggers fatigue | `330 → 220 Hz · 200 ms` | `fatigue-alert.wav` | 2 | `NotificationFeedbackType.Warning` | `NotificationFeedbackType.Warning` | Red pulse, crimson banner |
| `fatigue_cleared` | Fatigue cleared (cardio / make-up) | `1175 Hz · 160 ms` | `fatigue-cleared.wav` | 2 | `NotificationFeedbackType.Success` | `NotificationFeedbackType.Success` | Green "FATIGUE CLEARED" banner |
| `hold_complete` | Core-hold timer reaches `00:00` | `1175 Hz · 160 ms` | `hold-complete.wav` | 2 | `NotificationFeedbackType.Success` | `NotificationFeedbackType.Success` | Timer done state, set marked |

---

## 5. Layout, Viewport & Typography Rules (T7)

- **Orientation:** Portrait only (`orientation: "portrait"` in `app.json` + runtime lock via `expo-screen-orientation`).
  - *Why:* Matches the vertical HUD/checklist/arena layout and avoids duplicating layouts across landscape aspect ratios.
  - *Rejected:* Landscape support (would split the visor, checklist, and strike grid awkwardly on phones).
- **Width range:** Fluid flex layout from **360 pt to 430 pt** wide with `16px` (`space-4`) horizontal screen gutters; never hardcode a `390px` container width.
- **Safe areas:** Wrapped in `react-native-safe-area-context` (`SafeAreaProvider` + `useSafeAreaInsets`). App bar clears the top inset; `NavBar` clears the home indicator; scroll views add bottom padding so the final exercise row is never hidden beneath `NavBar`.
- **Touch targets:** Minimum `44 × 44 pt` everywhere (`SetChecklist` boxes are `40 × 40` visual inside a `44 × 44` touch target / `hitSlop`; buttons `48 pt`; nav tabs `62 pt`; Quick Strike buttons `≥ 64 pt`).
- **OS font scaling:**
  - `pixel-*` styles (`Press Start 2P`): `allowFontScaling={false}` (prevents clipping in tight badges, tabs, and headers; `10px` floor).
  - `body`, `body-sm`, and `telemetry-*` (`Space Mono`, `JetBrains Mono`): `allowFontScaling={true}`, `maxFontSizeMultiplier={1.3}`, tabular numerals (`fontVariant: ['tabular-nums']`).
- **Contrast & reduced motion:** WCAG 2.2 AA contrast on every surface (including pink visor); `services/motion.ts` combines `AccessibilityInfo.isReduceMotionEnabled()` with the Settings override (`auto` / `on` / `off`).

---

## 6. Test Strategy & CI Pipeline (T9)

| Layer | Tooling | Scope |
| --- | --- | --- |
| 1. Content & Schema | `tools/content` (`ajv`, `validate.mjs`) | Draft 2020-12 schema checks, UX Spec roster parity, exercise/primary/rope/strike invariants, calibration defaults. |
| 2. Pure Unit Tests | Jest + `ts-jest` | Every `engine/` function with fake clocks and boundary cases (04:00 rollover, partial sets, 2-for-2 gate, combat reducer, fatigue, LV 16+ endgame), plus `store/` and `services/` with injected fakes. |
| 3. Firestore Rules & Sync | Firebase Local Emulator Suite + `@firebase/rules-unit-testing` | Every allow/deny security rule, range validation, converter round-trips, and two-client offline merge symmetry (Stages 3.1–3.3). |
| 4. Component & A11y | `@testing-library/react-native` + `jest-expo` | Props, visual states, focus trap/restore, Android back handling, touch target sizes, and screen-reader labels (Phase 5 & 7.1). |
| 5. End-to-End (E2E) | Maestro YAML flows | All 5 UX Spec journeys plus offline, timezone change, and kill-mid-fight recovery scripts (Phase 6 & 7.2). |

- **Why Maestro:** Declarative YAML flows run cleanly on Expo iOS Simulator and Android Emulator without fragile native Detox instrumentation hooks.
- **Rejected:** Detox (heavy native maintenance burden across Expo SDK upgrades).
- **CI (GitHub Actions on every push/PR):** runs `tsc --noEmit` (strict), ESLint (import boundary + theme rules), content validation (`npm run validate` in `tools/content`), Jest unit + component suites, and Firestore rules emulator tests. Zero warnings, zero `any`, zero `@ts-ignore`, zero `TODO`.

---

## 7. Crash Reporting & Privacy-Safe Analytics (T10)

- **Single wrapper:** `services/telemetry.ts`. Screens and store call the wrapper; nothing else imports vendor telemetry SDKs.
- **Crash reporting:** Firebase Crashlytics (`@react-native-firebase/crashlytics`), enabled by default; strips PII and free-text notes.
  - *Why:* Same Firebase SDK family already bundled; zero extra vendor setup.
  - *Rejected:* Sentry (adds a second SDK and billing surface for a personal v1 build).
- **Analytics:** Firebase Analytics (`@react-native-firebase/analytics`), **off by default** (`setAnalyticsCollectionEnabled(false)`) until explicit opt-in on the Consent screen, and toggleable afterward.
  - *Why:* Privacy-first default with zero extra SDK overhead.
  - *Rejected:* Always-on third-party analytics (violates opt-in requirement T10).

### Allowed Event Allowlist

No emails, names, UIDs, or free-text fields may ever be attached.

| Event Name | Allowed Parameters (numeric / enum only) |
| --- | --- |
| `consent_accepted` | `analytics_opt_in` (`0 \| 1`) |
| `calibration_completed` | `starting_level` (`1–16`), `tier` (`1–4`) |
| `workout_started` | `day_mode` (`main \| rope \| ladder \| run`), `level` (`1–16`) |
| `set_logged` | `source` (`home \| arena \| makeup`), `is_partial` (`0 \| 1`), `xp_awarded` (int) |
| `day_completed` | `day_mode`, `streak` (int) |
| `limit_break_achieved` | `level` (`1–16`), `counter` (`1 \| 2`) |
| `boss_engaged` | `level` (`1–16`), `zenkai_pct` (`0–25`), `assist_on` (`0 \| 1`) |
| `boss_victory` | `level` (`1–16`), `clear_count` (int), `strikes` (int) |
| `boss_retreat` | `level` (`1–16`), `strikes` (int), `zenkai_gained` (`0 \| 1`) |
| `boss_timeout` | `level` (`1–16`), `strikes` (int), `zenkai_gained` (`0 \| 1`) |
| `fatigue_triggered` | `missed_days` (`1–3`) |
| `fatigue_cleared` | `method` (`cardio \| makeup`) |
| `senzu_bean_used` | `beans_remaining` (`0–2`) |
| `recalibration_completed` | `prev_level` (`1–16`), `new_level` (`1–16`) |
| `account_linked` | `provider` (`google \| apple`), `had_conflict` (`0 \| 1`) |
| `account_deleted` | none |
