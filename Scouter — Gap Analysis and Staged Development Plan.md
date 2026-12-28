# Scouter — Gap Analysis and Staged Development Plan

Nov 16, 2026 · @Aryan Goel

The design has 52 open gaps, and 21 of them are product rules or content that must be decided before any code is written. The build is split into 66 stages across 8 phases. Each stage has its own prompt, specification and a code check that must pass before the next stage starts.

## Basis and assumptions

This analysis covers the two artefacts that exist: the [Scouter HUD — UX Spec](https://claude.ai/artifact/TRd64NK4Y9rMzSaN9oy2tt) and the Scouter HUD design system (tokens, 32 previews, 7 of them full screens, sprites and backdrops for all 16 levels).

- **Not available to me:** the Master Spec. I only have the parts you pasted (boss roster, weekly plan benchmarks, damage table). Where the UX Spec says "see Master Spec §4.2", I count that as a gap, because an engineer reading the spec can't build from it.
- **No architecture diagrams exist.** The design system is HTML and CSS; nothing describes the app's code structure. Stage 0.5 produces that.
- **Assumed stack:** React Native with TypeScript, Firebase Auth and Firestore. Your specs use React Native terms (`AppState`, `pointerEvents`) and name Firestore. Stage 0.5 confirms or replaces this before any code depends on it.
- **Prompts are written for a coding agent.** Each one is self-contained and ends at its checkpoint.

## Gap register

Every gap has a recommended resolution so that Phase 0 is mostly approving or changing a default. Nothing in Phases 1–7 starts until all 52 are closed.

### Product rules and content (21)

| # | Gap | Recommended resolution | Closed in |
| --- | --- | --- | --- |
| R1 | The XP model is unclear. `dailyXP` fills over weeks, so it is not daily. `bankedXP` is in the power formula but never defined. Nothing says what happens to XP on a win or past the cap. | Two fields: `bossXP` (toward the level's cap, back to 0 on a win) and `lifetimeXP` (never resets, feeds power). XP earned past the cap goes to `lifetimeXP` only. | 0.1 |
| R2 | XP is undefined for the run, rope blocks, ladder boxes and core holds. Only warm-up, mobility and Speed Blitz have values. | 10 XP per box everywhere. Run: 10 XP per km up to the tier target. A limit break's 1.5× applies to that exercise's sets that day. | 0.1 |
| R3 | The 2-for-2 counter has no reset rule, no scope (one counter or one per exercise), no list of primary movements, and no rule for a retreat. | One counter per level. +1 when Push 1, Pull and Squat all hit +2 on their final set in one session. A Mon/Wed/Fri session without it resets to 0. A retreat keeps it; a win resets it. | 0.1 |
| R9 | Calibration can start a user at LV 8. The roadmap would show LV 1–7 as "Cleared" and the bosses-defeated count is ambiguous. | Skipped levels read SKIPPED. Bosses defeated counts only fights won. | 0.1 |
| R10 | Nothing is defined after the LV 16 boss falls. | The level stays 16. The boss re-arms at each cap with +10% HP per clear, and a clear counter shows on Scouter. | 0.1 |
| R11 | The power formula uses the vector levels from calibration. Nothing says whether they change after a level-up. | Each vector level rises by 1 per boss win, capped at 16. | 0.1 |
| R12 | "Later" on the threat alert has no expiry or re-prompt rule. | It never expires. The alert shows once per app open until the fight is won. | 0.1 |
| R15 | Recalibration is limited "once per saga or every 30 days", which is two rules. Its effect on XP, Zenkai and the 2-for-2 counter is undefined. | A 30-day cooldown only. It sets `bossXP` to 0 and clears Zenkai and the counter; `lifetimeXP` is kept. | 0.1 |
| R4 | There is no day boundary: no timezone, no midnight rule. | Device local time. A training day runs 04:00–03:59 so late sessions count. Each set stores its day key. | 0.2 |
| R5 | "Day complete" and "streak" are not defined, and it is unclear whether the warm-up is required. | Complete = every main box ticked or partly logged. Warm-up is an optional bonus. Streak = consecutive completed or excused days. | 0.2 |
| R6 | Fatigue lacks a trigger, a drain base, a stacking rule, a clear rule, and a rule for when a Senzu Bean is used. | One unexcused missed day triggers it. Drain 5% of `bossXP` per missed day, at most 3 days. Cleared by self-reported 20 min cardio or the missed workout. A bean is offered on open, before fatigue applies. | 0.2 |
| R7 | The rest day can move off Saturday, but nothing says what happens to that weekday's workout. | The chosen day swaps with Saturday: Saturday takes that weekday's workout. A change applies from the next week. | 0.2 |
| R16 | Tuesday and Thursday details are missing: how the Tier 2 rope choice is made, when the ladder stopwatch starts and pauses, and the scope of the personal best. | Rope choice is a toggle on the card. The stopwatch starts on a START button and runs on wall-clock time. One PB per tier; the first run sets it and earns no bonus. | 0.2 |
| R17 | The Sunday run does not say manual or GPS, what XP it earns, or what missing the target means. | Manual entry only in v1. XP per R2. No penalty for missing the target. Hill sprints at LV 14 are an alternate, logged as 10 boxes. | 0.2 |
| R18 | Notifications are not mentioned anywhere. | One optional local reminder at a time the user sets. Off by default. | 0.2 |
| R13 | Nothing says what happens if the app is killed mid-fight. | The fight state is saved locally. Reopening within 10 minutes resumes as Paused; later counts as Timed out. | 0.3 |
| R14 | Editing logged sets is undefined: unticking a box, or changing a partial set after sync. | Home sets are editable until the training day ends, and XP is recalculated. Arena sets change only through the 5 s undo. | 0.3 |
| R19 | Linking an account that already has data has no merge rule. Account deletion and export are missing. | On conflict the user picks one profile, shown with level and lifetime XP. Settings gets Delete account (both app stores require it). No export in v1. | 0.3 |
| R20 | Anonymous sign-in needs a connection, but the first launch may be offline. | A local-first profile. The account id is attached when sign-in first succeeds. | 0.3 |
| R8 | Two-move calibration tiers have no cap for the second move. | Dips 15, single-unders 100, double-unders 30. Confirm against the Master Spec. | 0.4 |
| R21 | The per-level exercise matrix is missing. The spec has 4 tier benchmarks and points to Master Spec §4.2 for the 16 levels. | Transcribe all 16 levels into one validated data file. | 0.4 |

### Missing from every screen (8)

| # | Gap | Recommended resolution | Closed in |
| --- | --- | --- | --- |
| U1 | The streak and the Senzu Bean count appear nowhere. | Home app bar: a streak badge and up to 3 bean pips. | 0.10 |
| U2 | The Zenkai buff is not shown in the arena. | A gold badge beside the boss HP: `ZENKAI +10%`. | 0.9 |
| U3 | Limit-break progress is hidden until XP is full. | `LIMIT BREAK 1/2` under the XP bar at all times. | 0.10 |
| U4 | `lifetime_stats` has no screen. | Scouter stats card: lifetime push, pull, squat and rope totals. | 0.14 |
| U5 | The locked Arena tab opens, but there is no design for what it shows. | The next boss silhouette, its HP, XP remaining and limit-break status. No Engage button. | 0.9 |
| U6 | Rope blocks and the warm-up have no component. | Reuse SetChecklist: one box per 100-rep block and per warm-up set. | 0.12 |
| U7 | A long-press is the only way to log a partial set, which fails keyboard and screen-reader users. | A visible "edit reps" control on each exercise row, opening a stepper. | 0.11 |
| U8 | Onboarding has no health disclaimer or privacy consent. | One screen before calibration. | 0.13 |

### Specified but not yet in the design system (11)

| # | Gap | Closed in |
| --- | --- | --- |
| D1 | SettingsScreen and the speaker (mute) icon | 0.8 |
| D2 | Arena Paused, Retreat and Timed out states | 0.9 |
| D3 | Quick Strike grid, 600 ms lockout and undo pill. The design system still shows one StrikeButton. | 0.9 |
| D4 | Home states: Day 1, Recovery Pod, sync badge, fatigue cleared, XP-full pill | 0.10 |
| D5 | Partial-set box, rep stepper and limit-break sheet | 0.11 |
| D6 | Core-hold timer, ladder stopwatch and run card | 0.12 |
| D7 | Calibration two-move steppers and the Edit values button | 0.13 |
| D8 | The Home preview shows 2 of 7 exercise rows, and the roadmap lists tier benchmarks, not each level's skills | 0.10, 0.14 |
| D9 | The logo is not approved; the emblem is a draft | 0.15 |
| D10 | Four arenas use stand-in backdrops (LV 2, 6, 8, 12), and the halo on the Super Kaioken sprite is unconfirmed | 0.15 |
| D11 | No token for the 20% gold tint, and the `FORM_NAMES` short names are not in the bundle | 0.7 |

### Technical and architecture (10)

| # | Gap | Recommended resolution | Closed in |
| --- | --- | --- | --- |
| T1 | The stack is not recorded: Expo or bare, navigation, state library, minimum OS. | Expo with strict TypeScript, React Navigation, Zustand, iOS 16+ and Android 10+. | 0.5 |
| T2 | The look depends on web-only CSS: chamfered clip-paths, glows, scanlines. No native equivalent is defined. | SVG primitives, proven by a one-day spike on a real phone. | 0.5, 1.3 |
| T3 | The Firestore schema, indexes and security rules are not written. | A schema document, then rules with emulator tests. | 0.6, 3.1 |
| T4 | Two devices editing offline have no merge rule. | The set log is append-only with client-made ids and merges by id. Derived fields are recomputed from the log. | 0.3 |
| T5 | Sound is specified as Web Audio calls, which do not exist natively. Silent-switch behaviour is undefined. | Pre-rendered WAV files generated from the cue table. Sound follows the silent switch. | 0.5, 4.1 |
| T6 | Haptic patterns are named but not mapped to platform APIs. | A mapping table to the iOS and Android haptic types. | 0.5, 4.2 |
| T7 | Only 390 × 844 is designed. Small phones, Android, safe areas, rotation and OS font scaling are undefined. | Portrait only. Layout flexes from 360 to 430 wide. Pixel type ignores OS scaling; body text scales to 130%. | 0.5 |
| T8 | All rules run on the device, so XP and level can be edited. | Accept for v1: single-player, no leaderboard. Rules enforce ownership and value ranges only. | 0.3 |
| T9 | There is no test strategy or CI. | Unit tests for every rule, component tests, end-to-end tests for the 5 journeys, CI on every stage. | 0.5 |
| T10 | There is no analytics or crash reporting. | Crash reporting on. A short list of analytics events, opt-in. | 0.5 |

### Release (2)

| # | Gap | Recommended resolution | Closed in |
| --- | --- | --- | --- |
| L1 | The app uses another company's characters, names and terms: the boss and form names, the sprites, "Scouter", "Senzu", "Zenkai". That is fine for a personal build. A public store release would likely be rejected or taken down. | Decide now: a personal build only, or rename and redraw before any public release. The data file in 0.4 keeps every name in one place so a rename is one edit. | 0.16 |
| L2 | There is no privacy policy, age rating or health-disclaimer text. | Write all three before the first build leaves your phone. | 0.16 |

## Plan at a glance

The order is fixed: decisions and design first, then rules with no interface, then storage, then the interface. A bug in a rule is then found by a unit test in Phase 2, not on a screen in Phase 6.

&#91;embedded content: Build order · 8 phases, 66 stages\]

The arrows show the safe single-track order. With more than one agent, Phases 2, 4 and 5 depend only on Phase 1 and can run side by side; Phase 3 needs Phase 2, and Phase 6 needs all of them.

## The standard checkpoint

Every stage ends with this gate, plus the stage's own checks. A stage that fails is fixed and re-checked; the next stage does not start.

1. **Scope.** The diff touches only what the stage's spec names. Anything else is reverted.
2. **Static checks.** `tsc --noEmit` in strict mode and the linter both pass with zero warnings. No new `any`, `@ts-ignore`, `TODO` or commented-out code.
3. **Tests.** The stage's new tests pass, and the full suite is still green.
4. **Spec match.** Each line of the stage's spec is ticked against the code or a test, one by one.
5. **Independent review.** A fresh reviewer (a second agent with no memory of the build, or you) reads the diff against the spec and lists defects. All defects are fixed.
6. **Record.** Commit, tag `stage-N.M`, and add one line to `PROGRESS.md`: what was built, what was checked, anything deferred.

Phase 0 stages produce decisions and design-system files, not app code. Their gate is steps 1, 4, 5 and 6, plus a rendered check of every design-system preview they touch.

Every prompt below ends with the same sentence, which is left out to save space: *"Do only this stage. Run the standard checkpoint and the stage checks, report the results, and stop."*

## Phase 0 · Close the design (16 stages)

This phase closes all 52 gaps. Stages 0.1–0.6 and 0.16 are decisions and documents. Stages 0.7–0.15 are design-system builds.

### 0.1 · Progression rules

**Objective.** Fix how XP, levels and power behave over time.

**Gaps closed.** R1, R2, R3, R9, R10, R11, R12, R15

**Prompt.**

> For gaps R1, R2, R3, R9, R10, R11, R12 and R15 in the gap register, show me each recommended resolution as a yes/change question. Write every approved rule into the UX Spec's Decisions table and Data model section, and rename `dailyXP` and `bankedXP` everywhere to match R1.

**Spec.**

- Each rule is one testable sentence with a worked number example.
- The power formula, the XP cap rule and the 2-for-2 gate each state their inputs by field name.
- The UX Spec holds no remaining use of `dailyXP` or `bankedXP`.

**Stage checks.** Walk one user from LV 8 calibration to an LV 9 win on paper; every number must follow from the written rules alone.

### 0.2 · Calendar and schedule rules

**Objective.** Fix what a day, a streak, fatigue and each weekday's workout mean.

**Gaps closed.** R4, R5, R6, R7, R16, R17, R18

**Prompt.**

> For gaps R4, R5, R6, R7, R16, R17 and R18, show me each recommended resolution as a yes/change question. Write the approved rules into the UX Spec under Weekly plan and Decisions, with one example week that includes a rest day, a missed day and a Senzu Bean.

**Spec.**

- The day key, day-complete rule and streak rule are stated as formulas.
- Fatigue has a state list: none, offered bean, fatigued, cleared.
- The example week shows the XP total after each day.

**Stage checks.** Test three edge cases on paper: a set at 01:30, a rest day moved to Wednesday, three missed days in a row.

### 0.3 · Account, sync and integrity rules

**Objective.** Fix how data survives offline use, crashes, two devices and account changes.

**Gaps closed.** R13, R14, R19, R20, T4, T8

**Prompt.**

> For gaps R13, R14, R19, R20, T4 and T8, show me each recommended resolution as a yes/change question. Write the approved rules into the UX Spec under Decisions and Data model.

**Spec.**

- One rule per event: first launch offline, app killed mid-fight, set edited, two devices merge, account linked, account deleted.
- Each rule names which fields are stored and which are recomputed.

**Stage checks.** Trace two phones logging offline on the same day and then syncing; the result must be the same in either sync order.

### 0.4 · Content data file

**Objective.** Put every level's content in one validated file so no screen hard-codes it.

**Gaps closed.** R8, R21

**Prompt.**

> Create `content/levels.json` with all 16 levels from the Master Spec §4.2 that I will paste: form (short and full name), boss, backdrop, max HP, regen, XP cap, the Mon/Wed/Fri matrix, Tuesday rope, Sunday run target and the four Quick Strike bundles. Create `content/calibration.json` with tiers, ranges and caps, including a cap per move for two-move tiers. Write a JSON Schema for each and a script that validates them.

**Spec.**

- Exactly 16 levels. HP, regen and caps equal the roster in the UX Spec.
- Every exercise has sets, reps or seconds, and a primary flag (used by the 2-for-2 rule).
- Every character, form and place name in the product lives in this file only.

**Stage checks.** The validation script passes. A second script prints the strikes-to-win per level so the fight lengths are visible before coding.

### 0.5 · Architecture record

**Objective.** Record the stack and the cross-cutting technical choices.

**Gaps closed.** T1, T2, T5, T6, T7, T9, T10

**Prompt.**

> Write `docs/architecture.md`: the stack (confirm or replace the recommended one), a module diagram (rules engine, data layer, feedback services, components, screens), how chamfers, glows and scanlines are drawn natively, the audio and haptic cue table with file names and platform haptic types, the layout rules for 360–430 wide phones, the test strategy and the analytics event list. Build a throwaway spike that renders one chamfered glowing card with a scanline overlay on a real phone, and record its frame rate.

**Spec.**

- Dependencies point one way: screens → components → engine; the engine imports nothing from React or Firebase.
- Each choice has one line on why and one on what was rejected.

**Stage checks.** The spike holds 60 fps while scrolling 10 cards. The spike code is deleted after the result is recorded.

### 0.6 · Data model document

**Objective.** Define the Firestore shape before any code reads or writes it.

**Gaps closed.** T3

**Prompt.**

> Write `docs/data-model.md` from the rules in 0.1–0.3: every collection and document, each field with type, range and owner (stored or derived), two example documents, the indexes needed, and the security rules in plain sentences.

**Spec.**

- `user_stats/{uid}` holds the profile; sets are an append-only subcollection with client-made ids.
- Every field in the UX Spec's Data model appears once, with a range.

**Stage checks.** Every screen in the UX Spec can be drawn from these documents alone; list any field a screen needs that is missing.

### 0.7 · Tokens and constants

**Objective.** Add the missing token and constants to the design system.

**Gaps closed.** D11

**Prompt.**

> In the Scouter HUD design system, add a primitive for gold at 20% and a semantic token `partial-fill` that points to it. Add `FORM_NAMES` (short and full) to `bundle.js` and `index.d.ts`, generated from `content/levels.json`.

**Spec.** Three-layer token rule kept: primitive → semantic → component. No preview changes its look.

**Stage checks.** Re-render every preview and compare with the previous render; only intended pixels differ.

### 0.8 · Settings and mute

**Objective.** Design the Settings screen and the quick-mute control.

**Gaps closed.** D1

**Prompt.**

> Build `SettingsScreen` in the design system with the seven rows from the UX Spec plus Delete account and the reminder time (R18, R19). Add a `speaker` and `speaker-off` icon to the icon set, and place the 44 px mute control in the Arena and Scouter app bars.

**Spec.** Rows are 56 px tall with label left and control right. Toggles show the words ON and OFF, not colour alone. Delete account is crimson and asks to confirm.

**Stage checks.** Render at 390 wide. Tap every control in a browser test; each changes state and is announced by its label.

### 0.9 · Arena states and strike grid

**Objective.** Design every arena state that the fight diagram names.

**Gaps closed.** D2, D3, U2, U5

**Prompt.**

> In the design system, replace the single StrikeButton on `ArenaScreen` with the 2 × 2 Quick Strike grid using the Tier 2 bundles. Add the 600 ms lockout, the 5 s undo pill, the Zenkai badge, and the Paused, Retreat and Timed out overlays with the copy from the UX Spec. Add the locked-arena view from U5.

**Spec.** One screen file with a state switch for: locked, ready, engaged, paused, retreat, timed out, won. Strike damage comes from `data-dmg` per button. The undo pill never shows at 0 HP.

**Stage checks.** Browser test: a double-tap inside 600 ms logs one strike; undo restores the exact HP; a win cannot be undone; each overlay traps focus.

### 0.10 · Home states

**Objective.** Design the Home states that are still missing.

**Gaps closed.** D4, D8 (Home part), U1, U3

**Prompt.**

> In the design system, extend `HomeScreen` with: all seven Wednesday exercise rows from `content/levels.json` at LV 8, the streak badge and bean pips, the limit-break counter under the XP bar, the Day 1 banner, the Recovery Pod card, the sync-pending badge, the fatigue-cleared banner, the XP-full pill and the "Later" link on the threat alert.

**Spec.** Each state is its own preview variant. The gold rule holds: one gold primary action per variant.

**Stage checks.** Render all variants. The checklist with seven rows scrolls without the nav bar covering the last row.

### 0.11 · Partial sets and limit break

**Objective.** Design partial logging and the final-set prompt.

**Gaps closed.** D5, U7

**Prompt.**

> In the design system, add the partial-set box (gold outline, `partial-fill`, rep count), a rep stepper opened by long-press or by a visible "edit reps" control on the row, and the limit-break bottom sheet with STANDARD SET and +2 REPS (LIMIT BREAK).

**Spec.** The stepper runs 1 to target reps. The sheet appears only on the final set of a primary movement. A partial set on an exercise hides the limit-break option for it.

**Stage checks.** Browser test: 7 of 10 shows +7 XP; 1 of 15 shows +1 XP; the sheet is reachable by keyboard only.

### 0.12 · Day modes

**Objective.** Design the Tuesday, Thursday, Sunday and core-hold interfaces.

**Gaps closed.** D6, U6

**Prompt.**

> In the design system, add `HomeIsometricModal` (3 s prep, countdown, done state), `HomeStopwatchHeader` (START, running, stopped, new PB), `HomeRunCard` (distance in km, duration, target, save), the warm-up block and the rope block logger, each as a preview and inside a Home variant for its day.

**Spec.** Timers show tabular numerals. The stopwatch follows R16. The run card accepts one decimal place of km.

**Stage checks.** Browser test: the countdown reaches 00:00 and marks the set; the stopwatch stops on the last burpee box; an empty run cannot be saved.

### 0.13 · Calibration and onboarding

**Objective.** Finish the first-run flow.

**Gaps closed.** D7, U8

**Prompt.**

> In the design system, add a consent screen before `CalibrationScreen` (health disclaimer, privacy line, one gold button). On calibration, show two steppers for two-move tiers using the caps in `content/calibration.json`, and add ← EDIT VALUES beside ENTER TIME CHAMBER in the locked state.

**Spec.** A two-move vector's level is the lower of its two scores. Edit unlocks every control and restores the `?`.

**Stage checks.** Browser test: push-ups 25 with dips 0 gives the dip-limited level; lock → edit → lock gives the same result as a direct lock.

### 0.14 · Scouter updates

**Objective.** Bring the Scouter screen in line with the decided rules.

**Gaps closed.** U4, D8 (roadmap part)

**Prompt.**

> In the design system, update `ScouterScreen`: lifetime totals in the stats card, each roadmap level's real skills from `content/levels.json`, a SKIPPED state for levels passed by calibration, and the clear counter for LV 16 (R9, R10).

**Spec.** The roadmap has four row states: cleared, skipped, current, locked. Each has a word, not only a colour.

**Stage checks.** Render with a user calibrated at LV 8 and with a user at LV 16 after two clears.

### 0.15 · Brand and assets

**Objective.** Approve the logo and finish the art.

**Gaps closed.** D9, D10

**Prompt.**

> Show me the emblem draft with my requested changes until I approve one. Then wire it into the design system as the logo, the app icon (with a simplified version below 48 px) and the app-bar lockup. Replace the four stand-in backdrops if I supply them, and confirm or replace the Super Kaioken sprite.

**Spec.** The app icon is supplied at 1024 px and reads at 29 px. Old mark files are removed, not left beside the new ones.

**Stage checks.** Render the icon at 1024, 180, 60 and 29 px. Search the design system for any remaining use of the old mark.

### 0.16 · Release decision

**Objective.** Decide how the app will be distributed and write the legal text.

**Gaps closed.** L1, L2

**Prompt.**

> Ask me whether this is a personal build or a public release. If public, list every third-party name and image in `content/levels.json` and the asset groups, and propose original replacements. Either way, draft the health disclaimer, the privacy policy and the age-rating answers.

**Spec.** The decision is written at the top of the UX Spec. If public, no stage in Phase 6 starts until the replacements are in `content/levels.json` and the asset groups.

**Stage checks.** A text search of the content file and asset names for the listed third-party terms matches the decision.

**Phase 0 gate.** All 52 gaps are ticked. The UX Spec contains no "proposed", "open" or "see Master Spec". The screen-flow renders are refreshed. You sign off the design.

## Phase 1 · Foundation (4 stages)

No features yet. This phase gives every later stage a project that compiles, tests and draws the system's basic shapes.

### 1.1 · Project scaffold

**Objective.** An empty app that builds, lints and tests on both platforms.

**Gaps closed.** None (implements T1, T9).

**Prompt.**

> Create the app per `docs/architecture.md`: the stack it names, strict TypeScript, the linter, the unit-test runner and a CI script that runs typecheck, lint and tests. Create the folders `engine/`, `data/`, `services/`, `components/`, `screens/` and `content/`, each with an index file. Add a lint rule that fails if `engine/` imports React, React Native or Firebase. Copy `content/*.json` and its schemas in.

**Spec.**

- The app launches to a blank obsidian screen on iOS and Android.
- One sample test passes. `PROGRESS.md` exists.

**Stage checks.** Add a forbidden import to `engine/` on purpose; CI must fail. Remove it; CI passes.

### 1.2 · Tokens and fonts

**Objective.** The design tokens and three fonts available in code.

**Gaps closed.** None.

**Prompt.**

> Import the design system's `tokens.resolved.json` into `components/theme.ts` as typed constants: colours, spacing, bevels, strokes, type styles. Load Press Start 2P, Space Mono and JetBrains Mono from the design system's font files. Export one text-style object per type class (`pixel-display` to `telemetry-sm`).

**Spec.**

- No hex colour or font name appears outside `theme.ts`; a lint rule enforces it.
- Pixel type ignores OS font scaling; body text allows up to 130% (T7).

**Stage checks.** A test compares every value in `theme.ts` with `tokens.resolved.json`. A sample screen shows each type style; compare it by eye with the design system's type preview.

### 1.3 · Drawing primitives

**Objective.** The chamfered box, the glow and the scanline overlay as native components.

**Gaps closed.** None (implements T2).

**Prompt.**

> Build `ChamferBox` (fill, edge colour, edge width, bevel size, optional glow), and `Scanlines` (full-screen overlay, 1 px lines at 4% green every 4 px, ignores touches), using the drawing method chosen in `docs/architecture.md`. Match the design system's `.sc-chamfer` variants: default, gold, crimson, dim, small.

**Spec.**

- The box sizes to its children. The chamfer is 8 px, or 4 px for the small variant.
- Glow is off by default and never clips at the box edge.

**Stage checks.** Screenshot each variant at 390 wide and overlay it on the design system's HudCard render; edges match within 1 px. Scrolling 10 boxes holds 60 fps on a real phone.

### 1.4 · Navigation shell

**Objective.** The app's skeleton: first-run gate, three tabs, empty screens.

**Gaps closed.** None (implements T7).

**Prompt.**

> Build the navigation: a first-run stack (Consent → Calibration) and a main area with Home, Arena and Scouter tabs plus a Settings screen pushed from Scouter. Each screen is a placeholder showing its name. Lock to portrait, respect safe areas, and add `Scanlines` above everything. A boolean in local storage decides which stack shows.

**Spec.**

- The tab bar is hidden on the first-run stack and can be hidden by a screen (the Arena will need it).
- Android back on a tab root does not exit to the first-run stack.

**Stage checks.** Flip the boolean; the right stack shows after restart. Rotate the phone; nothing rotates. Test on one small (360 wide) and one large (430 wide) screen.

## Phase 2 · Rules engine (8 stages)

Every product rule lives here as pure TypeScript functions with no UI, no clock and no network. Time and randomness are passed in. This is where most bugs would hide, so each stage is small and fully unit-tested before any screen exists. From here on no design gaps are closed, because Phase 0 closed them all; each prompt names the Phase 0 rules it builds.

### 2.1 · Types and content loader

**Objective.** Typed access to the content files and the shared types every rule uses.

**Prompt.**

> In `engine/`, define the types `Level`, `Exercise`, `StrikeBundle`, `UserStats`, `SetLog` and `DayKey` from `docs/data-model.md`. Write `getLevel(n)`, `getTier(n)` and `getFormName(n, 'short' | 'full')` that read `content/levels.json`, validated against its schema at build time.

**Spec.**

- `getLevel` throws for anything outside 1–16.
- Tier is `ceil(level / 4)`.
- No other file reads the JSON directly.

**Stage checks.** Tests cover all 16 levels, both name forms, and levels 0 and 17.

### 2.2 · Calibration and power

**Objective.** Turn calibration inputs into a starting level and a power number.

**Prompt.**

> Write `vectorLevel(tier, value, cap)`, `twoMoveVectorLevel(tier, a, capA, b, capB)`, `startingLevel(vectors)` and `power(level, vectorLevels, lifetimeXP)` exactly as the UX Spec's Data model and Decisions define them.

**Spec.**

- `vectorLevel = (tier − 1) × 4 + clamp(1, 4, ceil(value / cap × 4))`.
- A two-move vector takes the lower of its two scores. The starting level is the lowest vector.
- `power = level × 1,150 + sum(vectorLevels) × 65 + lifetimeXP`.

**Stage checks.** Tests include the spec's own example: all Tier 2 with push 24, pull 12, legs 32, core 50 gives LV 8 and 11,280. Also value 0, value above the slider maximum, and push-ups 25 with dips 0.

### 2.3 · XP rules

**Objective.** Every way XP is earned, capped and held.

**Prompt.**

> Write `setXP(loggedReps, targetReps)`, `limitBreakXP(baseXP)`, `activityXP(kind, amount, tier)` and `applyXP(stats, xp)` per rules R1 and R2 as approved in the UX Spec.

**Spec.**

- `setXP = max(1, round(10 × logged / target))`; a full set is 10; 0 reps is 0.
- `applyXP` adds to `bossXP` up to the level's cap and always to `lifetimeXP`.
- All results are whole numbers.

**Stage checks.** Tests include 7 of 10 → 7, 10 of 15 → 7, 5 of 8 → 6, 1 of 15 → 1, and XP landing exactly on, one below and one above the cap.

### 2.4 · Calendar and workout of the day

**Objective.** Decide which day it is and what today's workout contains.

**Prompt.**

> Write `dayKey(timestamp, utcOffsetMinutes)` using the 04:00 boundary, and `workoutFor(dayKey, level, restDay)` that returns today's mode (main, rope, ladder, rest, run) and its list of boxes from `content/levels.json`, applying the Tuesday half-sets rule and the rest-day swap (R4, R7).

**Spec.**

- Tuesday sets are `ceil(sets / 2)`.
- The warm-up is included Monday to Friday and flagged optional.
- The function is pure: the same inputs always give the same workout.

**Stage checks.** Tests cover 03:59 and 04:00, a UTC offset change mid-week, each weekday at LV 1, 8 and 16, and a rest day moved to Wednesday.

### 2.5 · Streak, Senzu Beans and fatigue

**Objective.** The state machine for missed days.

**Prompt.**

> Write `evaluateDays(stats, completedDayKeys, todayKey)` that returns the new streak, bean count, fatigue state and XP drained, per R5 and R6. Write `useBean(stats)` and `clearFatigue(stats, method)`.

**Spec.**

- States: none → bean offered → fatigued → cleared → none.
- +1 bean per 14-day streak, held maximum 3.
- Drain is 5% of `bossXP` per missed day, at most 3 days, rounded to a whole number.

**Stage checks.** Tests cover: a rest day does not break a streak; a bean excuses one day; three missed days drain three times; a fourth does not; clearing restores XP earning but not drained XP.

### 2.6 · Limit break and boss gate

**Objective.** The 2-for-2 counter and the rule that unlocks the boss.

**Prompt.**

> Write `recordSession(stats, sessionResult)` that updates `consecutiveLimitBreaks` per R3, and `bossUnlocked(stats)` that is true only when `bossXP` equals the cap and the counter is 2.

**Spec.**

- A partial set on a primary movement means no limit break for that movement that day.
- The counter never exceeds 2 and resets on a win.

**Stage checks.** Tests cover: two qualifying sessions in a row unlock; qualifying, non-qualifying, qualifying does not; XP full with counter 1 stays locked; a retreat keeps the counter.

### 2.7 · Combat reducer

**Objective.** The whole fight as one state machine.

**Prompt.**

> Write `combatReducer(state, event)` with states ready, engaged, paused, retreatConfirm, timedOut and won, and events engage, strike(button), undo, tick(now), background, resume, retreat, stay and leave. Damage is the button's bundle from `content/levels.json` times `1 + min(25, zenkai) / 100`, rounded. Follow the fight diagram and timing table in the UX Spec.

**Spec.**

- A strike within 600 ms of the last one is ignored.
- Undo works for 5 s, restores the exact HP, and is refused at 0 HP.
- Regen adds the level's value every 60 s of engaged time, never above max HP; paused time does not count.
- 180 s with no strike gives timedOut. Retreat or timeout with 5 or more strikes adds 5 to Zenkai, up to 25, sets `bossXP` to 80% of the cap and resets boss HP.

**Stage checks.** Tests replay scripted event lists with a fake clock: a double-tap, a kill landing in the same tick as regen, undo at 4.9 s and 5.1 s, background for 10 minutes, retreat at 4 and at 5 strikes, and a full win at LV 1 and LV 16.

### 2.8 · Progression

**Objective.** What a win, a recalibration and the endgame change.

**Prompt.**

> Write `applyVictory(stats)`, `applyRecalibration(stats, newLevel, now)` and `canRecalibrate(stats, now)` per R10, R11 and R15.

**Spec.**

- A win adds 1 to the level (up to 16) and to each vector level, zeroes `bossXP`, Zenkai and the counter, and adds 1 to bosses defeated.
- At LV 16 a win adds 1 to the clear counter and raises the next boss HP by 10%.
- Recalibration only accepts a level at or below the current one, once per 30 days.

**Stage checks.** Tests cover a win at LV 8, LV 15 and LV 16, recalibration on day 29 and day 30, and a refused upward recalibration. Finish with one long test that plays a user from calibration at LV 1 to an LV 2 win using only engine functions.

## Phase 3 · Data layer (4 stages)

Storage, sign-in and sync. The engine stays unaware of all of it.

### 3.1 · Schema, converters and security rules

**Objective.** Firestore documents that match `docs/data-model.md`, protected by rules.

**Prompt.**

> Implement `docs/data-model.md`: typed converters between Firestore documents and the engine's `UserStats` and `SetLog`, the indexes file, and `firestore.rules` enforcing that a user reads and writes only their own documents and that numeric fields stay in range (T3, T8). Write emulator tests for the rules.

**Spec.**

- A document that fails conversion is reported, never silently defaulted.
- Rules reject: another user's document, level outside 1–16, negative XP, a set log without a day key.

**Stage checks.** Emulator tests cover one allowed and one denied case per rule. A round-trip test converts every example document from the data-model document and back without change.

### 3.2 · Sign-in and profile bootstrap

**Objective.** A usable profile on first launch, online or offline.

**Prompt.**

> Build `data/auth.ts`: create a local profile immediately on first launch, sign in anonymously when a connection exists, and attach the local profile to the account id (R20). Add link-account for Google and Apple with the conflict choice from R19, and delete-account that removes the remote documents and the local profile.

**Spec.**

- Calibration can finish with no connection at all.
- Linking never merges two profiles; the user picks one.
- Delete asks for confirmation and ends on the first-run stack.

**Stage checks.** Emulator tests: first launch in airplane mode then going online; link with and without existing remote data; delete then relaunch.

### 3.3 · Repository and offline sync

**Objective.** One place that reads and writes user data, with offline support.

**Prompt.**

> Build `data/repository.ts` with `loadStats()`, `saveStats()`, `appendSet()`, `removeSet(id)`, `subscribe()` and a `hasPendingWrites` flag. Enable offline persistence. Set ids are made on the device. On reconnect, merge set logs by id and recompute derived fields with the engine (T4).

**Spec.**

- Every write succeeds locally first and is queued when offline.
- `hasPendingWrites` is true from a queued write until the server confirms it.
- The mid-fight state is saved locally on every strike (R13).

**Stage checks.** Emulator tests: two clients log offline and sync in both orders with the same result; a write during a dropped connection is not lost or doubled; killing the app mid-fight restores the fight state.

### 3.4 · App store and day rollover

**Objective.** Connect the engine and the repository behind one interface the screens will use.

**Prompt.**

> Build the app state store per `docs/architecture.md`. It holds `UserStats`, today's workout and the fight state; exposes actions (`logSet`, `editSet`, `strike`, `undoStrike`, `retreat`, `useBean`, `clearFatigue`, `recalibrate`); calls the engine for every rule and the repository for every write. On app open and at the 04:00 boundary it runs `evaluateDays` and reloads today's workout.

**Spec.**

- The store contains no rule logic of its own: every number comes from an engine function.
- Screens never import `data/` or Firebase.

**Stage checks.** Store tests with a fake repository and fake clock: logging a set updates XP once; crossing 04:00 with the app open swaps the workout; opening after two missed days produces the fatigue state. The lint rule for imports passes.

## Phase 4 · Feedback services (2 stages)

### 4.1 · Sound

**Objective.** Every cue in the Feedback table, playable by name.

**Prompt.**

> Write a script that renders each cue in the UX Spec's Feedback table to a short square-wave WAV file, including the two-note cues. Build `services/sound.ts` with `play(cueName)`, a priority per cue, a limit of 3 simultaneous sounds where a priority-1 cue cuts lower ones, `setMuted()`, and suspend on background (T5).

**Spec.**

- Sound follows the phone's silent switch and the Settings toggle.
- No sound plays before the first user tap.
- Unknown cue names fail the type check.

**Stage checks.** Unit tests for priority and the voice limit with a fake player. On a real phone: 12 rapid strikes do not stack into noise; muting is instant; returning from background does not replay queued sounds.

### 4.2 · Haptics, motion and settings

**Objective.** Haptics, the reduced-motion flag and saved settings.

**Prompt.**

> Build `services/haptics.ts` mapping each cue to the platform haptic type in `docs/architecture.md` (T6), `services/motion.ts` exposing `reducedMotion` from the OS setting combined with the Settings override (auto, on, off), and `services/settings.ts` that persists sound, haptics, motion, combat assist, rest day and reminder time.

**Spec.**

- One function, `feedback(cueName)`, triggers the sound and the haptic together.
- With reduced motion on, sound and haptics still fire.
- Settings survive a restart and sync with the profile.

**Stage checks.** Unit tests for the motion override table (3 settings × 2 OS states). On a real phone, each cue gives the listed haptic.

## Phase 5 · Components (10 stages)

Native versions of the design-system components. Four rules apply to every stage here, so the specs below list only what is extra:

- A component takes props only. It never reads the store, the repository or the clock.
- It is added to a developer-only gallery screen in every state.
- A screenshot at 390 wide matches its design-system preview within 2 px.
- It has an accessibility role and label, 44 px touch targets, and honours `reducedMotion`.

### 5.1 · Text, Badge and Button

**Objective.** The three most-used pieces.

**Prompt.**

> Build `Txt` (one variant per type style), `Badge` (green, gold, crimson outline, muted) and `Button` (primary, ghost, danger, text; block width; disabled) from the design system's Badge and Button previews, on top of `ChamferBox`.

**Spec.** Button labels are uppercase pixel type. Press shows within 80 ms. A disabled button is announced as disabled.

**Stage checks.** Component tests for press, disabled press and label. Gallery screenshot compared with the previews.

### 5.2 · Cards, banners and overlays

**Objective.** The surfaces everything else sits on.

**Prompt.**

> Build `HudCard` (default, gold active, crimson alert), `Banner` (gold, crimson, green), `Plate` (the dark scrim behind text on a backdrop), `Overlay` (modal that traps focus), `BottomSheet` and `Pill` (a timed toast with one action).

**Spec.** Overlay and BottomSheet return focus to the opener on close and close on Android back. Pill removes itself after its duration and announces its text.

**Stage checks.** Component tests for focus trap, back button and timed removal with a fake timer.

### 5.3 · Icons, app bar and nav bar

**Objective.** Navigation chrome.

**Prompt.**

> Port the design system's icon set, including the Scouter tab icon and the speaker icons, to one `Icon` component. Build `AppBar` (lockup, right slot, optional mute control, sync-pending badge, streak badge and bean pips) and `NavBar` with three tabs and the Arena states locked, ready and active. Replace the placeholder tab bar from stage 1.4.

**Spec.** The ready state is the only animated element and stops under reduced motion. Each tab announces its state, for example "Arena, locked".

**Stage checks.** Component tests for each Arena state's label. Navigate between tabs on a phone with a screen reader on.

### 5.4 · XP bar and boss HP

**Objective.** The two progress meters.

**Prompt.**

> Build `XPBar` (value, max, label, states normal, full and drained, a "+10 XP" nudge, the limit-break counter line and the XP-full pill) and `BossHP` (name, HP, max, regen readout, timer, Zenkai badge, white lag bar on damage).

**Spec.** Fills move in stepped blocks, not smooth tweens. Both expose value, min and max to assistive tech. Numbers use tabular numerals with thousands separators.

**Stage checks.** Component tests at 0%, 1 block, full, and a value above max (clamped). Screenshot compare for all three XP states.

### 5.5 · Set checklist

**Objective.** The control used most often in the app.

**Prompt.**

> Build `SetChecklist`: an exercise row (name, done/total, target reps, "edit reps" control) and its grid of set boxes with states empty, full and partial (outline, `partial-fill`, rep count). Build `RepStepper` (1 to target). A tap calls `onFull`; a long-press or the edit control opens the stepper and calls `onPartial(reps)`.

**Spec.** Boxes are 40 px with 44 px hit areas. Each box announces "Push-ups set 3 of 25, done". The grid wraps at any width from 360 to 430.

**Stage checks.** Component tests for tap, long-press, the edit control path, and a 25-box exercise at 360 wide.

### 5.6 · Slider, stepper and vector card

**Objective.** The calibration inputs.

**Prompt.**

> Build `Slider` (label, value, unit, min, mid, max ticks), `NumberStepper` (minus, value, plus, hold to repeat), `TierRadio` (four options, arrow-key and swipe navigation) and `VectorCard` that composes them, switching to two steppers for two-move tiers.

**Spec.** The slider row is 44 px tall and adjustable by assistive tech in steps of 1. The selected tier is gold; the card edge is gold while any control in it has focus.

**Stage checks.** Component tests for min, max, hold-to-repeat with a fake timer, and tier switching between one-move and two-move layouts.

### 5.7 · Scouter visor

**Objective.** The calibration visor.

**Prompt.**

> Build `ScouterVisor` from the design-system preview: tinted lens, glyph row, status line, power number, four vector nodes on the outer margins, the silhouette image with its glitch layer, three gold arrows, the centre `?` or level, and the bottom bar. Props drive the states calibrating, scanning and locked.

**Spec.** Nothing but the silhouette and its centre label sits in the 200 px lock zone. The glitch and arrow motion stop under reduced motion. Status and form changes are announced.

**Stage checks.** Screenshot compare for calibrating and locked. Contrast check of green, gold and muted text on the lens at its centre and edge.

### 5.8 · Sprites, backdrops and hero stage

**Objective.** One lookup from level to art.

**Prompt.**

> Bundle the hero sprites, boss sprites and backdrops. Build `assetsFor(level)` returning the hero sprite, boss sprite and arena backdrop named in `content/levels.json`. Build `Backdrop` (screen, panel, splash and alert variants) and `HeroStage` (sprite, level badge, fatigue variant with a red pulse).

**Spec.** A missing asset fails the build, not the screen. Images are sized for 3× screens and load without a visible flash. Sprites have alt text from the form or boss name.

**Stage checks.** A test asserts all 16 levels resolve three existing files. The gallery shows all 16 hero and boss sprites on their backdrops.

### 5.9 · Strike grid and timers

**Objective.** The arena's input and the app's time displays.

**Prompt.**

> Build `StrikeGrid` (four buttons from a tier's bundles, each with reps and damage, a shared locked state dimmed to 40%, an Engage state) and `TimeDisplay` (mm:ss, a warning style for the last 10 s, a large variant for the hold timer and stopwatch).

**Spec.** The grid is presentational: lockout timing comes from props. While locked, buttons are announced as unavailable. Each button is at least 64 px tall.

**Stage checks.** Component tests: a locked grid fires no callbacks; all four tiers' labels fit at 360 wide without truncation.

### 5.10 · Scouter pieces

**Objective.** The read-only progress displays.

**Prompt.**

> Build `PowerReading` (count-up then lock, with the eyepiece image), `LevelRoadmap` (16 expandable rows in states cleared, skipped, current and locked) and `BossRadar` (scope, next boss, XP to trigger).

**Spec.** The count-up is skipped under reduced motion. Roadmap rows are 48 px, open and close with one tap, and state their status in words.

**Stage checks.** Component tests for all four row states and expand/collapse. Screenshot compare with the Scouter previews.

## Phase 6 · Screens (17 stages)

Each stage wires one screen or one mode to the store. Three rules apply to every stage here:

- A screen composes components and calls store actions. It contains no rule logic and no numbers of its own.
- It matches its design-system screen preview at 390 wide and stays usable at 360 and 430.
- It adds one end-to-end script for its flow, which joins the suite every later stage must keep green.

### 6.1 · Consent

**Objective.** The first screen a new user sees.

**Prompt.**

> Build the Consent screen from the design system: the health disclaimer and privacy line from stage 0.16 and one gold button that continues to Calibration and records consent with a timestamp.

**Spec.** Calibration cannot be reached without consent. The text scrolls on small screens with the button always visible.

**Stage checks.** End-to-end: fresh install → consent → calibration. Relaunch before consenting returns to Consent.

### 6.2 · Calibration inputs

**Objective.** The four vectors drive the visor live.

**Prompt.**

> Build the Calibration screen: `ScouterVisor` on top, four `VectorCard`s in a scrolling deck, a sticky footer button. Every input change calls the engine's calibration functions and updates the vector nodes, power and form. Trigger the scan state and the level-change cue.

**Spec.** Starting values come from `content/calibration.json`. The visor stays fixed while the deck scrolls. No nav bar.

**Stage checks.** End-to-end: the default inputs show LV 8 and 11,280; dropping pull to Tier 1 shows LV 4; a two-move tier with one move at 0 limits the level.

### 6.3 · Calibration lock and entry

**Objective.** Commit the starting level.

**Prompt.**

> Add the locked state: LOCK TARGET & ASSIGN LEVEL freezes inputs, shows the level in the visor and offers ← EDIT VALUES and ENTER TIME CHAMBER. Enter creates the profile through the store (works offline) and switches to the main tabs.

**Spec.** Nothing is saved until Enter. Edit restores every control. After Enter, the first-run stack never shows again unless the account is deleted.

**Stage checks.** End-to-end in airplane mode: lock → edit → lock → enter lands on Home at Day 1 with 0 XP and the saved level.

### 6.4 · Home: main day

**Objective.** Journey 1 on Monday, Wednesday and Friday.

**Prompt.**

> Build Home for the main mode: `AppBar`, location line, `HeroStage` on the Time Chamber backdrop, `XPBar`, and a gold card with one `SetChecklist` row per exercise from today's workout. A tap logs a full set through the store, plays the cue and nudges the XP bar. Show the Day 1 banner when there is no XP yet, and the Workout complete banner when every main box is done.

**Spec.** The list scrolls under a fixed app bar and above the nav bar. Unticking a box removes its set and XP (R14).

**Stage checks.** End-to-end: tick one box → +10 XP; untick → −10; finish all boxes → banner. Kill and reopen: the ticks persist.

### 6.5 · Home: partial sets, warm-up and limit break

**Objective.** The rest of main-day logging.

**Prompt.**

> On Home, add the optional warm-up block (+25 XP when all six boxes are done), partial-set logging through `RepStepper`, the limit-break bottom sheet on the final set of each primary movement, the limit-break counter line, and the XP-full pill when the cap is reached with the counter below 2.

**Spec.** A limit-break set shows a distinct mark and earns 1.5×. A partial set on a movement removes its limit-break option for the day.

**Stage checks.** End-to-end: 7 of 10 gives +7; a limit break on all primary movements moves the counter to 1/2; reaching the cap at 1/2 shows the pill and no threat.

### 6.6 · Home: core-hold timer

**Objective.** Timed holds.

**Prompt.**

> For exercises measured in seconds, tapping a set box opens `HomeIsometricModal`: a 3 s prep count, the countdown, a vibration and cue at 00:00, then the set is logged. Cancelling logs nothing; stopping early offers to log a partial hold.

**Spec.** The timer uses wall-clock time, so backgrounding does not stretch it. The screen stays awake while it runs.

**Stage checks.** End-to-end with a fake clock: a full 60 s hold logs +10; stopping at 30 s offers +5; backgrounding for 20 s mid-hold ends on time.

### 6.7 · Home: Tuesday rope

**Objective.** Rope day.

**Prompt.**

> Build the rope mode: the rope block logger for the level's rope skill, with the Tier 2 toggle between double unders and singles, followed by the half-volume strength rows.

**Spec.** Switching the toggle after logging blocks asks before clearing them. Half-volume rows use `ceil(sets / 2)` from the engine.

**Stage checks.** End-to-end at LV 2, LV 8 and LV 14: the right rope blocks and set counts appear; the toggle only shows at Tier 2.

### 6.8 · Home: Thursday ladder

**Objective.** The time trial.

**Prompt.**

> Build the ladder mode: `HomeStopwatchHeader` pinned above six rungs of three boxes each. START begins the clock; ticking the last burpee box stops it, saves the time, and awards +150 XP with a NEW PB banner if it beats the tier's best.

**Spec.** The clock uses wall-clock time and survives backgrounding and a restart. Boxes cannot be ticked before START. Tier 1 swaps double unders for 60 singles.

**Stage checks.** End-to-end with a fake clock: a first run sets the PB and earns no bonus; a faster run awards +150; a slower run does not.

### 6.9 · Home: Sunday run

**Objective.** The run logger.

**Prompt.**

> Build the run mode with `HomeRunCard`: distance in km (one decimal), duration in minutes, the tier's target, and Save. Saving logs the run, awards XP per R2 and completes the day. At LV 14 offer the hill-sprints alternate as 10 boxes.

**Spec.** Save is disabled until distance and duration are both above 0. A saved run can be edited until the day ends.

**Stage checks.** End-to-end: 5.0 km in 30 min saves and awards the right XP; 0 km cannot be saved; editing to 6.0 km adjusts XP by the difference.

### 6.10 · Home: rest day and status

**Objective.** The non-training states.

**Prompt.**

> Build the Recovery Pod card for the rest day and for a day excused by a Senzu Bean, with the optional mobility action (+25 XP). Wire the streak badge, bean pips and sync-pending badge in the app bar to the store.

**Spec.** A rest day never triggers fatigue and keeps the streak. The sync badge shows only while `hasPendingWrites` is true.

**Stage checks.** End-to-end: Saturday shows the pod; logging mobility adds 25 once; airplane mode plus one set shows the badge, and reconnecting clears it.

### 6.11 · Threat and locked arena

**Objective.** The hand-off from Home to the Arena.

**Prompt.**

> When `bossUnlocked` becomes true, show `ThreatAlert` over Home with the level's boss, TO THE ARENA and LATER — KEEP TRAINING, play the threat cue and set the Arena tab to ready. Build the locked-arena view for when the boss is not unlocked: boss silhouette, HP, XP remaining and limit-break status.

**Spec.** The alert shows once per app open until the fight is won (R12). The tab stays ready after Later.

**Stage checks.** End-to-end: reaching the cap with the counter at 2/2 opens the alert; Later closes it and the tab still glows; reopening the app shows it again.

### 6.12 · Arena: the fight

**Objective.** Journey 2 from Engage to zero HP.

**Prompt.**

> Build the Arena screen on the level's backdrop: `BossHP`, the boss and hero sprites, the combat log line, and `StrikeGrid`. Wire Engage, strikes, the 600 ms lockout, damage numbers, screen shake, the undo `Pill` and the regen tick to `combatReducer` through the store. Hide the nav bar while engaged. Each strike is saved as an arena set.

**Spec.** A one-second ticker dispatches `tick`. Every HP change is announced. The last 10 s before regen use the warning style and cue.

**Stage checks.** End-to-end with a fake clock at LV 1: a double-tap counts once; undo restores HP and removes the set; regen fires at 60 s; the last strike reaches 0 HP and hands off to Victory.

### 6.13 · Arena: pause, retreat and timeout

**Objective.** Every other way a fight ends or stops.

**Prompt.**

> Add the Paused overlay (on background and on back), the Retreat confirmation, the Timed out banner, the Zenkai badge, and resume-after-kill per R13. On retreat or timeout, apply the engine's result and return to Home.

**Spec.** The clock is frozen while paused. Combat assist from Settings halves regen. The Zenkai stack is awarded only at 5 or more strikes.

**Stage checks.** End-to-end: background for 30 s then resume leaves the clock unchanged; retreat at 5 strikes shows +5% on the next fight; 180 s idle times out; killing the app mid-fight reopens as Paused.

### 6.14 · Victory

**Objective.** The level-up moment.

**Prompt.**

> Build the Victory screen: the white flash, LIMIT BREAK, the new form's sprite and badge, the new matrix summary from `content/levels.json`, and Return to chamber. Call `applyVictory` exactly once and write it before the screen shows.

**Spec.** Reopening the app on this screen does not level up twice. At LV 16 the copy reflects a clear, not a new form. Reduced motion skips the flash and still announces the win.

**Stage checks.** End-to-end: winning at LV 1 shows LV 2, Home then shows the LV 2 sprite and workout, and the roadmap marks LV 1 cleared. Kill the app on the Victory screen and reopen: the level is still 2.

### 6.15 · Fatigue

**Objective.** Journey 4.

**Prompt.**

> Build the fatigue flow on Home: the Senzu Bean offer on open when a day was missed and a bean is held, the fatigued state (red pulse, crimson banner with the XP drained, the two clearing actions) and the fatigue-cleared banner.

**Spec.** While fatigued, sets can be logged but earn no XP until cleared. "Make up" loads the missed day's workout.

**Stage checks.** End-to-end with a fake clock: skip a day with a bean → the offer; accept → no fatigue. Skip without a bean → fatigued with the right drain; log cardio → cleared banner and XP earning resumes.

### 6.16 · Scouter

**Objective.** Journey 3.

**Prompt.**

> Build the Scouter screen on its backdrop: `PowerReading` using the engine's `power`, the stats card with lifetime totals, `LevelRoadmap` from `content/levels.json` with the user's row states, and `BossRadar` with XP to the cap. Add the gear and mute controls to the app bar.

**Spec.** Read-only. The power number equals the one calibration showed, plus lifetime XP and level gains.

**Stage checks.** End-to-end: right after calibration at LV 8 the reading is 11,280; after one set it is 11,290; a user calibrated at LV 8 sees LV 1–7 as skipped.

### 6.17 · Settings

**Objective.** Every control the user can change.

**Prompt.**

> Build the Settings screen: sound, haptics, reduced motion, combat assist, rest day, reminder time, recalibrate, cloud backup (link account) and delete account, each wired to the services and store. Recalibrate reopens Calibration capped at the current level.

**Spec.** Each change applies at once and survives a restart. A rest-day change states that it applies from next week. Recalibrate is disabled with the days remaining when on cooldown.

**Stage checks.** End-to-end: mute silences the next strike; moving the rest day changes next week's schedule only; recalibrating to a lower level resets boss XP and starts the cooldown; delete account returns to Consent.

## Phase 7 · Hardening and release (5 stages)

### 7.1 · Accessibility pass

**Objective.** Meet WCAG 2.2 AA across the finished app.

**Prompt.**

> Audit every screen against the UX Spec's Accessibility section with VoiceOver and TalkBack: reading order, labels, live announcements, 44 px targets, contrast on every backdrop, reduced motion, and body text at 130%. Fix what fails. Add an automated accessibility check to the component tests.

**Spec.** Every journey can be completed with a screen reader and without any long-press. No information is carried by colour alone.

**Stage checks.** A written audit table with one row per screen and criterion, all passing. The five journeys completed by screen reader on both platforms.

### 7.2 · Time, offline and failure hardening

**Objective.** Prove the rules hold under bad conditions.

**Prompt.**

> Add end-to-end scripts for: a full week with the clock advanced day by day; a timezone change mid-week; a day spent fully offline; two devices on one linked account; the app killed during a fight, a hold timer, the ladder and a save. Fix what fails. Add error states from the design system wherever a load or save can fail.

**Spec.** No scenario loses or doubles a set. Every failure shows what was kept and what to do next.

**Stage checks.** All scripts pass three times in a row. The full week's final XP equals the figure worked by hand in stage 0.2.

### 7.3 · Analytics and crash reporting

**Objective.** See how the app behaves after it ships.

**Prompt.**

> Add crash reporting and the analytics events listed in `docs/architecture.md`, behind one `services/telemetry.ts` wrapper, with analytics off until the user opts in on the Consent screen.

**Spec.** No personal data and no free text in any event. Screens call the wrapper, never the vendor library.

**Stage checks.** A test asserts each listed event fires once per action with a fake backend, and that nothing fires without opt-in. A forced crash appears in the dashboard.

### 7.4 · Reminder notification

**Objective.** The one optional daily reminder (R18).

**Prompt.**

> Add a local daily notification at the time chosen in Settings. Ask for permission only when the user turns it on. Skip it on rest days and once the day is complete.

**Spec.** Off by default. Copy follows the UX Spec's voice. Denying permission turns the toggle back off with a one-line explanation.

**Stage checks.** On both platforms: enable → fires at the set time; complete the day first → does not fire; rest day → does not fire.

### 7.5 · Performance and release

**Objective.** A build that can leave your phone.

**Prompt.**

> Profile cold start, Home scrolling with 60 boxes and the Arena during rapid strikes; fix anything below 60 fps or above a 2 s cold start on a mid-range Android phone. Add the app icon and splash from stage 0.15. Apply the release decision from stage 0.16, then produce signed builds and the store listing text if the release is public.

**Spec.** The bundle contains no unused art. Version and build numbers are set. The privacy policy link works from Settings.

**Stage checks.** Recorded performance numbers for each of the three cases. A clean install on one iPhone and one Android phone completes all five journeys. If public, the checks from stage 0.16 are re-run on the final build.
