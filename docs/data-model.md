# Scouter — Data Model & Firestore Schema

Date: 2026-12-28 · Stage 0.6 (closes **T3**; codifies **R1–R20, T4, T8**)

This document is the single source of truth for Firestore collections, document shapes, TypeScript/Firestore field definitions, T4 multi-device offline merge semantics, local-only persistence keys, composite indexes, security rules, and screen-to-data coverage. Phases 2 (`engine/` types) and 3 (`data/converters.ts`, `firestore.rules`, `firestore.indexes.json`, `data/repository.ts`) implement this document directly.

> [!NOTE]
> Static level, exercise, boss, backdrop, form-name, and strike-bundle definitions live exclusively in `content/levels.json` and `content/calibration.json` (Stage 0.4) and are never duplicated in Firestore beyond the derived summary fields cached for rules/queries (`dailyCap`, `bossHP`, `bossRegen`). Live `power` (`powerLevel × 1,150 + sum(vectorLevels) × 65 + lifetimeXP`) is computed in memory by `engine/` and never stored in Firestore.

---

## 1. Collections, Documents & Local Persistence

### 1.1 Firestore Collection Hierarchy

| Path | Document ID | Purpose | Write Pattern |
| --- | --- | --- | --- |
| `user_stats/{uid}` | Firebase Auth UID (`uid`) | Single user profile: calibration state, progression counters, fatigue/rest/Senzu state, derived totals cached for fast render & security rules, consent record, and synced user settings. | Created once when Calibration completes (or attached on first online sign-in per **R20**). Updated on progression events and after every T4 recomputation. |
| `user_stats/{uid}/sets/{setId}` | Client-generated UUIDv4 (`setId`) | Append-only log of every workout set, warm-up box, rope block, ladder rung, mobility session, Sunday run/sprint, fatigue make-up, and Arena strike. | Append-only by client-made UUIDv4 (**T4**). Edits/unticks during the active training day (**R14**) or 5-second Arena undo (**D3**) mutate the same `setId` doc (`updatedAt`, updated `reps`/`seconds`/`xpAwarded`, or `deleted: true` tombstone) and trigger derived-field recomputation. |

### 1.2 Shared Type Aliases

| Type Alias | Wire Representation | Format / Constraints |
| --- | --- | --- |
| `DayKey` | `string` | Local training-day calendar key `YYYY-MM-DD`, rolled over at **04:00 local time** (`04:00–03:59` belongs to the same `DayKey`, **R4**). |
| `Weekday` | `'MON' \| 'TUE' \| 'WED' \| 'THU' \| 'FRI' \| 'SAT' \| 'SUN'` | 3-letter uppercase weekday code matching `content/levels.json`. |
| `Timestamp` | Firestore `Timestamp` (JSON examples use ISO-8601 UTC strings) | Serialised as native Firestore `Timestamp` in Firestore and epoch ms / ISO string in local JSON storage. |
| `SetSource` | `'home' \| 'arena' \| 'makeup'` | Origin pool of a logged set (**R14**, UX Spec Decisions). |
| `SetColumn` | `'push1' \| 'push2' \| 'pull' \| 'legs' \| 'core' \| 'rope' \| 'warmup' \| 'ladder' \| 'run' \| 'mobility' \| 'cardio'` | Matches `content/schema/levels.schema.json` columns plus non-matrix activities (`run`, `mobility`, `cardio`). |
| `FatigueState` | `'none' \| 'bean_offered' \| 'fatigued' \| 'cleared'` | Four-state fatigue machine (**R6**, Stage 0.2 / 2.5). |

### 1.3 Local-Only Persistence Keys (`AsyncStorage` / `expo-sqlite`)

Stored strictly on-device behind the `Repository` interface (`docs/architecture.md` §1); never synced directly as standalone Firestore collections.

| Storage Key | Purpose & Rule | Payload Shape | Lifecycle |
| --- | --- | --- | --- |
| `scouter:consent` | Pre-auth onboarding gate (**U8**, **T10**, Stage 6.1). Prevents reaching Calibration before acceptance even in airplane mode. | `{ acceptedAt: string (ISO), analyticsOptIn: boolean, consentVersion: 1 }` | Written on Consent confirm. Mirrored into `user_stats/{uid}` when the profile is created. Cleared only on Delete account (**R19**). |
| `scouter:local_profile` | Local-first profile before Firebase Anonymous Auth succeeds (**R20**, Stage 3.2). Enables full Day 1 Calibration and logging with zero network. | Full `UserStats` JSON object plus `{ localOnly: boolean, attachedUid: string \| null }`. | Created when Calibration finishes offline. On first online anonymous sign-in, uploaded to `user_stats/{uid}` and `attachedUid` set. Updated as a local cache thereafter; cleared on Delete account. |
| `scouter:pending_local_sets` | Pre-auth set queue (**R20**). Holds `SetLog[]` created before `uid` exists (once `uid` exists, Firestore's native offline persistence queues writes directly and exposes `hasPendingWrites`). | `SetLog[]` (each with client-generated UUIDv4 `id`). | Flushed into `user_stats/{uid}/sets/{setId}` on first auth attach, then emptied. |
| `scouter:active_fight` | Mid-fight crash-recovery snapshot (**R13**, Stage 3.3 / 6.13). Saved synchronously on Engage, every Strike, Undo, Pause, and background transition. | `{ fightId: string (UUIDv4), level: number, maxBossHP: number, currentBossHP: number, bossRegenPerMin: number, assistEnabled: boolean, zenkaiPct: number, status: 'engaged' \| 'paused' \| 'won', strikesLogged: number, regenElapsedMs: number, idleElapsedMs: number, lastStrikeAtMs: number \| null, lastUndoStrikeId: string \| null, lastUndoDamage: number \| null, lastUndoExpiresAtMs: number \| null, savedAtMs: number }` | On app relaunch: if `status === 'won'`, prevents duplicate `applyVictory` (**Stage 6.14**); if `Date.now() - savedAtMs <= 600_000` (10 min), resumes in `Paused` with clock frozen; if `> 600_000`, resolves as `Timed out` (**R13**). Cleared on Victory acknowledgment, Retreat, or Timeout resolution. |
| `scouter:ladder_stopwatch` | Thursday ladder wall-clock survival (**R16**, Stage 6.8 / 7.2). Survives backgrounding and process kill. | `{ dayKey: DayKey, tier: 1 \| 2 \| 3 \| 4, startedAtMs: number, stoppedAtMs: number \| null }` | Written on `START`; stopped when the 3rd burpee box is ticked; cleared on day rollover or completion commit. |
| `scouter:settings_cache` | Instant cold-start mirror of `user_stats/{uid}.settings` (`services/settings.ts`, Stage 4.2). Ensures audio mute, haptics, reduced motion, and local notification schedule work before Firestore hydrates. | Same object shape as `user_stats/{uid}.settings`. | Written on every Settings toggle and synced to `user_stats/{uid}.settings`. Cleared on Delete account. |

> [!NOTE]
> Two runtime UI flags are **ephemeral in-memory only** and deliberately never persisted:
> 1. `hasPendingWrites: boolean` — read live from Firestore snapshot metadata (`snapshot.metadata.hasPendingWrites`) for the `LOCAL CACHE · SYNC PENDING` badge (Gap #7).
> 2. `threatDeferredThisSession: boolean` — set when tapping `LATER — KEEP TRAINING`; resets to `false` on every cold app open so the Threat Alert re-appears once per app open until the boss is defeated (**R12**).

---

## 2. Field Tables

Every field appears **once** below with its exact Firestore/TypeScript type, valid range, and ownership (`stored` vs `derived`).

### 2.1 `user_stats/{uid}` — Profile Document

| Field | TypeScript / Firestore Type | Valid Range / Format | Owner | Notes & Derivation / Mutation Rule |
| --- | --- | --- | --- | --- |
| `schemaVersion` | `1` (integer) | `1` | `stored` | Converter schema guard (Stage 3.1); documents with unknown versions fail conversion explicitly rather than defaulting. |
| `powerLevel` | `number` (integer) | `1..16` | `stored` | Single source of truth for form, sprite, backdrop, boss, and matrix. Set by Calibration; `+1` (capped at `16`) on `applyVictory`; lowered (`<= current`) on `applyRecalibration` (**R10**, **R15**). |
| `vectorLevels` | `{ push: number; pull: number; legs: number; core: number }` (map of 4 integers) | Each integer `1..16` | `stored` | Set by Calibration (`min` of the four equals `calibratedStartingLevel`). Each vector rises by `+1` (capped at `16`) on every boss win (**R11**); updated on recalibration. |
| `calibratedStartingLevel` | `number` (integer) | `1..16` | `stored` | Immutable after initial Calibration. Levels `< calibratedStartingLevel` display as `SKIPPED` on the Scouter roadmap unless later won (**R9**). |
| `clearedLevels` | `number[]` (array of unique integers) | Elements `1..16`, sorted ascending | `stored` | Records each level whose boss has been defeated at least once. Guarantees roadmap row states (`cleared`, `skipped`, `current`, `locked`) remain exact even after a downward recalibration (**R9**, **R15**). |
| `bossXP` | `number` (integer) | `0..dailyCap` | `derived` | Cached in Firestore; recomputed on **T4** merge as `clamp(0, dailyCap, bossEpochBaseXP + epochEarnedXP - fatigueXpDrained)` where `epochEarnedXP` sums non-deleted `home` set XP plus daily bonuses earned at or after `bossEpochStartedAt` (**R1**, **R2**). |
| `dailyCap` | `number` (integer) | `500..15000` (exact value from `levels.json` for `powerLevel`) | `derived` | Derived from `content/levels.json` `levels[powerLevel - 1].xpCap`. Cached on the document so `firestore.rules` can bound `bossXP <= dailyCap`. |
| `lifetimeXP` | `number` (integer) | `>= 0` | `derived` | Cached in Firestore; recomputed on **T4** merge as total XP across all non-deleted `home` sets and daily bonuses ever earned (never resets on Victory or Recalibration, takes overflow past `dailyCap`, feeds `power`, **R1**, **R15**). |
| `bossEpochStartedAt` | `Timestamp` | Valid UTC timestamp | `stored` | Anchor timestamp for deterministic **T4** `bossXP` recomputation. Reset to `now` on Calibration, Victory, Recalibration, and Arena Retreat/Timeout. |
| `bossEpochBaseXP` | `number` (integer) | `0..dailyCap` | `stored` | Starting `bossXP` at `bossEpochStartedAt`: `0` on Calibration, Victory, or Recalibration; `round(0.8 × dailyCap)` (exact integer for all 16 caps) on Retreat or Timeout. |
| `limitBreakEpochStartedAt` | `Timestamp` | Valid UTC timestamp | `stored` | Anchor timestamp for deterministic **T4** `consecutive_limit_breaks` recomputation. Reset to `now` on Calibration, Victory, and Recalibration — **not** reset on Arena Retreat or Timeout (**R3**). |
| `streak` | `number` (integer) | `>= 0` | `derived` | Cached in Firestore; recomputed on **T4** merge by `engine/evaluateDays` as consecutive completed (`sets`) or excused (`restDays` / `excusedDayKeys`) training days up to the current or previous day (**R5**). |
| `lastLoggedDate` | `DayKey \| null` | `YYYY-MM-DD` or `null` | `derived` | Cached in Firestore; recomputed on **T4** merge as `max(dayKey)` across all non-deleted `sets/{setId}` docs (`null` on Day 1 with 0 sets). |
| `fatigueState` | `FatigueState` (`'none' \| 'bean_offered' \| 'fatigued' \| 'cleared'`) | Exact enum | `stored` | Updated by `evaluateDays` (missed day → `'bean_offered'` if `senzuBeans > 0`, else `'fatigued'`), `useBean` (`'none'`), and `clearFatigue` (`'cleared'` → `'none'` after banner acknowledgment, **R6**). |
| `fatigueXpDrained` | `number` (integer) | `>= 0` | `stored` | Total `bossXP` drained during the current boss epoch (`round(0.05 × bossXP)` per unexcused missed day, up to 3 missed days per fatigue episode, **R6**). Clearing fatigue restores XP earning without refunding drained XP (Stage 2.5); resets to `0` on new boss epoch. |
| `missedDayKeys` | `DayKey[]` (array of strings) | Each `YYYY-MM-DD`; deduplicated, sorted ascending | `derived` | Cached in Firestore; recomputed by `evaluateDays` as unexcused non-rest training days without completion since `lastLoggedDate` (capped at 3 days for drain calculation, **R6**). Cleared when excused via Senzu Bean or cleared via cardio/make-up. |
| `excusedDayKeys` | `DayKey[]` (array of strings) | Each `YYYY-MM-DD`; deduplicated, sorted ascending | `stored` | Training days excused by spending a Senzu Bean (**R5**, **R6**). Stored explicitly because excused days contain no workout sets. |
| `restDays` | `Weekday[]` (array of strings) | Length `1`; element in `MON..SUN`; default `['SAT']` | `stored` | Active weekly rest day. Swaps schedules with Saturday when changed (**R7**). |
| `pendingRestDay` | `{ day: Weekday; effectiveFromDayKey: DayKey } \| null` | Valid `Weekday` + Monday `YYYY-MM-DD`, or `null` | `stored` | Scheduled rest-day change queued from Settings; promoted into `restDays` once `todayKey >= effectiveFromDayKey` (next week, **R7**). |
| `senzuBeans` | `number` (integer) | `0..3` | `stored` | Earned at `+1` per 14-day streak milestone (max `3` held); `-1` when spent to excuse an unplanned missed day (**R6**). |
| `lastBeanStreakMilestone` | `number` (integer) | `>= 0`, multiple of `14` | `stored` | Highest 14-day streak multiple already awarded on the current streak (`0`, `14`, `28`, ...); resets to `0` when the streak breaks so beans are never double-awarded on **T4** merge. |
| `zenkai_damage_buff_percent` | `number` (integer) | `0..25`, multiple of `5` | `stored` | `+5` per Arena Retreat or Timeout with `>= 5` strikes logged, capped at `25`. Resets to `0` on Victory or Recalibration (**R15**, Decisions). |
| `consecutive_limit_breaks` | `number` (integer) | `0..2` | `derived` | Cached in Firestore; recomputed on **T4** merge from Mon/Wed/Fri main sessions at or after `limitBreakEpochStartedAt`. `+1` (capped at `2`) when all three primary movements (`push1`, `pull`, `legs`) hit `+2` reps on their final set with zero partial sets; resets to `0` on any Mon/Wed/Fri main session that fails to qualify (**R3**). Kept across Retreat/Timeout; resets on Victory/Recalibration. |
| `bossesDefeated` | `number` (integer) | `>= 0` | `stored` | Total boss fights won across all levels, including repeat LV 16 clears. Never includes levels skipped during Calibration (**R9**). |
| `lv16Clears` | `number` (integer) | `>= 0`, `<= bossesDefeated` | `stored` | Number of LV 16 Planet-Eater Moro victories. Each clear increases Moro's max HP by `+10%` of base `25,000` and displays on Scouter (**R10**). |
| `bossHP` | `number` (integer) | `>= 1000` (LV 1 `1000` .. LV 16 `25000 × (1 + 0.10 × lv16Clears)`) | `derived` | Derived from `content/levels.json` `boss.maxHP` (scaled by `round(25000 × (1 + 0.10 × lv16Clears))` when `powerLevel === 16`). Cached on the document. |
| `bossRegen` | `number` (integer) | `15..300` (exact value from `levels.json` for `powerLevel`) | `derived` | Derived from `content/levels.json` `boss.regenPerMin` (HP regenerated per 60 s engaged; halved at runtime when `settings.combatAssist === true`). Cached on the document. |
| `thursday_ladder_pb_seconds` | `{ '1': number \| null; '2': number \| null; '3': number \| null; '4': number \| null }` (map) | Each value `null` or integer `>= 1` | `derived` | Cached in Firestore; recomputed on **T4** merge as the minimum `ladderElapsedSeconds` among completed Thursday ladder sessions per saga tier `1..4`. First run sets PB with no bonus; beating an existing PB awards `+150` Speed Blitz XP (**R16**). |
| `lifetime_stats` | `{ push: number; pull: number; squat: number; rope: number }` (map of 4 integers) | Each integer `>= 0` | `derived` | Cached in Firestore; recomputed on **T4** merge by summing `reps` across all non-deleted `sets/{setId}` docs (`home`, `arena`, and `makeup`) using exact column mapping: `push1` + `push2` → `push`; `pull` → `pull`; `legs` → `squat`; `rope` + ladder rope rungs (`ladder-jump-rope`, `ladder-double-unders`) → `rope` (**U4**). Timed holds (`seconds`) and runs (`distanceKm`) do not add to rep totals. |
| `lastRecalibratedAt` | `Timestamp \| null` | Valid UTC timestamp or `null` | `stored` | Timestamp of last Settings → Recalibrate action; enforces the 30-day cooldown (`canRecalibrate`, **R15**). `null` if never recalibrated after initial onboarding. |
| `consentAcceptedAt` | `Timestamp` | Valid UTC timestamp | `stored` | Immutable timestamp when the user accepted the health disclaimer and privacy notice on the Consent screen (**U8**, Stage 6.1). |
| `analyticsOptIn` | `boolean` | `true \| false` (default `false`) | `stored` | Opt-in flag for privacy-safe analytics allowlist (**T10**). Defaults to `false` until explicitly opted in on Consent or Settings. |
| `settings` | `{ soundEnabled: boolean; hapticsEnabled: boolean; reducedMotion: 'auto' \| 'on' \| 'off'; combatAssist: boolean; reminderEnabled: boolean; reminderTime: string \| null }` (map) | Booleans; `reducedMotion` enum; `reminderTime` `null` or `HH:mm` (`00:00..23:59`) | `stored` | Synced user preferences mirrored to `scouter:settings_cache` (**D1**, **R18**, Stage 4.2). Defaults: `soundEnabled: true`, `hapticsEnabled: true`, `reducedMotion: 'auto'`, `combatAssist: false`, `reminderEnabled: false`, `reminderTime: null`. |
| `createdAt` | `Timestamp` | Valid UTC timestamp | `stored` | Immutable profile creation timestamp (initial Calibration completion). |
| `updatedAt` | `Timestamp` | Valid UTC timestamp (`>= createdAt`) | `stored` | Updated on every profile write or T4 recomputation commit. |

---

### 2.2 `user_stats/{uid}/sets/{setId}` — Append-Only Set Log

| Field | TypeScript / Firestore Type | Valid Range / Format | Owner | Notes & Mutation Rule |
| --- | --- | --- | --- | --- |
| `id` | `string` (UUIDv4) | Must equal document ID `setId`; lowercase UUIDv4 | `stored` | Client-generated on-device before write so offline sets from two devices never collide (**T4**). Immutable after creation. |
| `dayKey` | `DayKey` (`string`) | `YYYY-MM-DD` (04:00–03:59 local time) | `stored` | Local training day when the set was logged (**R4**). Immutable after creation; governs whether the set is still editable (**R14**). |
| `exerciseId` | `string` | Kebab-case `^[a-z0-9]+(?:-[a-z0-9]+)*$` | `stored` | Exercise `id` from `content/levels.json` (e.g. `lv8-push-ups`, `warmup-high-knees`, `ladder-burpees`), Arena strike ID (`arena-push`, `arena-dip`, `arena-pull`, `arena-rope`), or non-matrix activity ID (`recovery-mobility`, `sunday-run`, `sunday-sprints`, `fatigue-cardio`). |
| `column` | `SetColumn` (`string`) | `'push1' \| 'push2' \| 'pull' \| 'legs' \| 'core' \| 'rope' \| 'warmup' \| 'ladder' \| 'run' \| 'mobility' \| 'cardio'` | `stored` | Categorises the set for 2-for-2 primary checking, day completion, and `lifetime_stats` aggregation. |
| `setIndex` | `number \| null` (integer) | `0..99` or `null` | `stored` | Zero-based box index within the exercise on `dayKey` for `SetChecklist` rendering and active-day box edits (`null` for `arena` strikes, `sunday-run`, `recovery-mobility`, and `fatigue-cardio`). |
| `reps` | `number \| null` (integer) | `>= 1` or `null` | `stored` | Reps actually logged. Non-null for rep-based exercises, Arena strikes, and sprint boxes; mutually exclusive with `seconds` and `distanceKm`. |
| `seconds` | `number \| null` (integer) | `>= 1` or `null` | `stored` | Duration actually held/performed in seconds. Non-null for timed core holds, timed rope drills (LV 1, 6, 14), `recovery-mobility` (`600`), and `fatigue-cardio` (`1200`); mutually exclusive with `reps` and `distanceKm`. |
| `targetReps` | `number \| null` (integer) | `>= 1` or `null` | `stored` | Prescribed reps for this set from `content/levels.json` (including `lastSetReps` where defined, e.g. LV 4 rope box 8 = `50`, or strike bundle reps for Arena). Non-null iff `reps !== null`. |
| `targetSeconds` | `number \| null` (integer) | `>= 1` or `null` | `stored` | Prescribed duration in seconds from `content/levels.json` (or `600` for mobility, `1200` for cardio). Non-null iff `seconds !== null`. |
| `isPartial` | `boolean` | `true \| false` | `stored` | `true` when `reps < targetReps` or `seconds < targetSeconds`. Rules the exercise out of a limit break for that session (**R3**). Must be `false` whenever `isLimitBreak === true`. |
| `isLimitBreak` | `boolean` | `true \| false` | `stored` | `true` only on the final set of a `primary: true` Mon/Wed/Fri exercise when the user hits `+2 REPS (LIMIT BREAK)` with zero partial sets on that exercise that day (**R2**, **R3**). |
| `xpAwarded` | `number` (integer) | `>= 0` | `stored` | XP granted by this set entry: `10` for full box, `max(1, round(10 × logged / target))` for partial, `10 × km` (capped at tier `runKm`) for `sunday-run`, `25` for `recovery-mobility`, `0` for `arena` strikes, `makeup` sets, and individual `warmup` boxes (warm-up `+25`, limit-break `0.5×` exercise multiplier, and ladder PB `+150` bonuses are deterministically applied during T4 recomputation). Recalculated on active-day edit (**R14**). |
| `source` | `SetSource` (`'home' \| 'arena' \| 'makeup'`) | Exact enum | `stored` | Immutable after creation. `'home'` feeds `bossXP`, `lifetimeXP`, `lifetime_stats`, and Home checklists; `'arena'` feeds boss damage and `lifetime_stats` only; `'makeup'` clears fatigue and feeds `lifetime_stats` with `0` XP. |
| `distanceKm` | `number \| null` (number) | `> 0` (1 decimal place) or `null` | `stored` | Kilometres logged for `sunday-run` only (km only, no miles toggle, **R17**); `null` for all other exercises. |
| `durationMinutes` | `number \| null` (number) | `> 0` or `null` | `stored` | Elapsed run duration in minutes for `sunday-run` only (**R17**); `null` for all other exercises. |
| `ladderElapsedSeconds` | `number \| null` (integer) | `>= 1` or `null` | `stored` | Wall-clock completion time in seconds recorded on the 3rd `ladder-burpees` box (`setIndex: 2`) to compute `thursday_ladder_pb_seconds` (**R16**); `null` on all other sets. |
| `makeupForDayKey` | `DayKey \| null` | `YYYY-MM-DD` or `null` | `stored` | The missed `DayKey` being cleared when `source === 'makeup'` (**R6**); `null` otherwise. |
| `fightId` | `string \| null` (UUIDv4) | Lowercase UUIDv4 or `null` | `stored` | Groups Arena strikes belonging to one fight attempt when `source === 'arena'` (supports `>= 5` strikes Zenkai check and 5 s undo audit); `null` otherwise. |
| `damageDealt` | `number \| null` (integer) | `>= 1` or `null` | `stored` | Exact damage dealt by an `arena` strike (`round(baseDamage × (1 + min(25, zenkai) / 100))`), enabling exact HP restoration on 5 s undo (**D3**); `null` otherwise. |
| `createdAt` | `Timestamp` | Valid UTC timestamp | `stored` | Immutable device creation timestamp. Used to bucket sets relative to `bossEpochStartedAt` and `limitBreakEpochStartedAt`. |
| `updatedAt` | `Timestamp` | Valid UTC timestamp (`>= createdAt`) | `stored` | Updated on active-day edit/untick (**R14**) or 5 s Arena undo (**D3**). Resolves per-`setId` conflicts via last-writer-wins on **T4** merge. |
| `deleted` | `boolean` | `true \| false` (default `false`) | `stored` | Soft-delete tombstone set to `true` when a Home box is unticked (**R14**), a Tier 2 rope toggle clears blocks (Stage 6.7), or an Arena strike is undone within 5 s (**D3**). Prevents deleted sets from resurrecting during offline multi-device sync (**T4**). |

---

### 2.3 T4 Multi-Device Offline Merge & Recomputation Rules

When two devices modify the same linked account offline and reconnect (**T4**, Stage 0.3 / 3.3):

1. **Set-log union by `id`:** Because every set has a client-generated UUIDv4 `setId`, independent sets logged on Phone A and Phone B never overwrite each other. If the same `setId` was edited or tombstoned (`deleted: true`), the document with the newer `updatedAt` wins (a `deleted: true` tombstone excludes the set from all totals without hard-deleting the doc, preventing resurrection).
2. **Deterministic derived recomputation:** Filtering to `deleted === false`, `data/repository.ts` passes the merged set log plus stored anchors (`powerLevel`, `bossEpochStartedAt`, `bossEpochBaseXP`, `limitBreakEpochStartedAt`, `fatigueXpDrained`, `excusedDayKeys`, `restDays`, `lv16Clears`) into pure `engine/` functions to recompute **every derived field** identically regardless of sync order:
   - `lifetimeXP`: sum of `xpAwarded` across all active `source === 'home'` sets + per-day deterministic bonuses (`+25` for any `dayKey` with all 6 warm-up boxes completed; `+round(0.5 × exerciseBaseXP)` for each primary exercise with `isLimitBreak === true` and zero partials on that `dayKey`; `+150` Speed Blitz for each Thursday ladder completion strictly faster than all prior completions in the same tier).
   - `bossXP`: `clamp(0, dailyCap, bossEpochBaseXP + epochEarnedXP - fatigueXpDrained)` using only sets and day bonuses whose `createdAt >= bossEpochStartedAt`.
   - `lifetime_stats`: sum of `reps` across all active sets (`home`, `arena`, `makeup`) grouped into `{ push, pull, squat, rope }` by `column`.
   - `consecutive_limit_breaks`: walk Mon/Wed/Fri main sessions chronologically from `limitBreakEpochStartedAt`; increment `+1` (max `2`) when all three primary exercises (`push1`, `pull`, `legs`) have `isLimitBreak === true` and zero partials, else reset to `0`.
   - `thursday_ladder_pb_seconds`: minimum `ladderElapsedSeconds` per saga tier (`1..4`) across active completed ladder sessions.
   - `lastLoggedDate`, `streak`, `missedDayKeys`: recomputed by `engine/evaluateDays` from active `dayKey`s, `excusedDayKeys`, and `restDays`.
   - `dailyCap`, `bossHP`, `bossRegen`: looked up from `content/levels.json` using `powerLevel` (and `lv16Clears` for LV 16 `bossHP`).
3. **Stored anchors & profile conflict (R19):** For two devices already sharing the same `uid`, stored progression anchors (`powerLevel`, `bossesDefeated`, `lv16Clears`, `clearedLevels`, `bossEpochStartedAt`, `settings`) merge monotonically on progression counters (`max(powerLevel)`, `max(bossesDefeated)`, union of `clearedLevels` and `excusedDayKeys`) and newest `updatedAt` for `settings`. When linking an anonymous profile to a Google/Apple account that already owns a different `uid` profile, **no merge occurs** — the user explicitly picks one profile shown with its `powerLevel` and `lifetimeXP` (**R19**).

---

## 3. Complete Example Documents

### 3.1 Example A — Freshly Calibrated LV 8 Day 1 User

- **Scenario:** First launch completed using default Tier 2 calibration values (`push: 24/12`, `pull: 12`, `legs: 32/24`, `core: 50` → all vectors LV 8), skipped LV 1–7, 0 XP, default Saturday rest day, 0 sets in subcollection.
- **Derived in-memory `power` check:** `8 × 1,150 + (8 + 8 + 8 + 8) × 65 + 0 = 9,200 + 2,080 + 0 = 11,280`.
- **Document path:** `user_stats/uid_lv8_day1_a1b2c3`

```json
{
  "schemaVersion": 1,
  "powerLevel": 8,
  "vectorLevels": {
    "push": 8,
    "pull": 8,
    "legs": 8,
    "core": 8
  },
  "calibratedStartingLevel": 8,
  "clearedLevels": [],
  "bossXP": 0,
  "dailyCap": 2500,
  "lifetimeXP": 0,
  "bossEpochStartedAt": "2026-12-28T17:00:00.000Z",
  "bossEpochBaseXP": 0,
  "limitBreakEpochStartedAt": "2026-12-28T17:00:00.000Z",
  "streak": 0,
  "lastLoggedDate": null,
  "fatigueState": "none",
  "fatigueXpDrained": 0,
  "missedDayKeys": [],
  "excusedDayKeys": [],
  "restDays": ["SAT"],
  "pendingRestDay": null,
  "senzuBeans": 0,
  "lastBeanStreakMilestone": 0,
  "zenkai_damage_buff_percent": 0,
  "consecutive_limit_breaks": 0,
  "bossesDefeated": 0,
  "lv16Clears": 0,
  "bossHP": 6500,
  "bossRegen": 75,
  "thursday_ladder_pb_seconds": {
    "1": null,
    "2": null,
    "3": null,
    "4": null
  },
  "lifetime_stats": {
    "push": 0,
    "pull": 0,
    "squat": 0,
    "rope": 0
  },
  "lastRecalibratedAt": null,
  "consentAcceptedAt": "2026-12-28T16:58:12.000Z",
  "analyticsOptIn": false,
  "settings": {
    "soundEnabled": true,
    "hapticsEnabled": true,
    "reducedMotion": "auto",
    "combatAssist": false,
    "reminderEnabled": false,
    "reminderTime": null
  },
  "createdAt": "2026-12-28T17:00:00.000Z",
  "updatedAt": "2026-12-28T17:00:00.000Z"
}
```

---

### 3.2 Example B — LV 16 Veteran (2 Clears, +20% Moro HP = 30,000, Zenkai +10%, 2 Senzu Beans)

- **Scenario:** Originally calibrated at LV 8, defeated LV 8–15 (`8` wins) plus `2` LV 16 Planet-Eater Moro clears (`bossesDefeated: 10`, `lv16Clears: 2`, Moro HP `25,000 × 1.20 = 30,000`). On the 3rd Moro attempt, retreated twice with `>= 5` strikes each (`zenkai_damage_buff_percent: 10`), most recently at `2026-12-27T19:40:00.000Z`, dropping `bossXP` to `80%` of `15,000` (`bossEpochBaseXP: 12000`) while preserving `consecutive_limit_breaks: 2` (**R3**). Logged the two sample `home` sets below (`+10` XP and `+7` XP) on Monday `2026-12-28`, bringing `bossXP` to `12,017`. Holds `2` Senzu Beans from a 31-day streak (`lastBeanStreakMilestone: 28`), and has a rest-day move to Wednesday queued for next week (`pendingRestDay`).
- **Derived in-memory `power` check:** `16 × 1,150 + (16 + 16 + 16 + 16) × 65 + 94,240 = 18,400 + 4,160 + 94,240 = 116,800`.
- **Document path:** `user_stats/uid_lv16_vet_9z8y7x`

```json
{
  "schemaVersion": 1,
  "powerLevel": 16,
  "vectorLevels": {
    "push": 16,
    "pull": 16,
    "legs": 16,
    "core": 16
  },
  "calibratedStartingLevel": 8,
  "clearedLevels": [8, 9, 10, 11, 12, 13, 14, 15, 16],
  "bossXP": 12017,
  "dailyCap": 15000,
  "lifetimeXP": 94240,
  "bossEpochStartedAt": "2026-12-27T19:40:00.000Z",
  "bossEpochBaseXP": 12000,
  "limitBreakEpochStartedAt": "2026-11-18T18:15:00.000Z",
  "streak": 31,
  "lastLoggedDate": "2026-12-28",
  "fatigueState": "none",
  "fatigueXpDrained": 0,
  "missedDayKeys": [],
  "excusedDayKeys": ["2026-10-14"],
  "restDays": ["SAT"],
  "pendingRestDay": {
    "day": "WED",
    "effectiveFromDayKey": "2027-01-04"
  },
  "senzuBeans": 2,
  "lastBeanStreakMilestone": 28,
  "zenkai_damage_buff_percent": 10,
  "consecutive_limit_breaks": 2,
  "bossesDefeated": 10,
  "lv16Clears": 2,
  "bossHP": 30000,
  "bossRegen": 300,
  "thursday_ladder_pb_seconds": {
    "1": null,
    "2": 712,
    "3": 598,
    "4": 524
  },
  "lifetime_stats": {
    "push": 18420,
    "pull": 6315,
    "squat": 14980,
    "rope": 42600
  },
  "lastRecalibratedAt": null,
  "consentAcceptedAt": "2026-04-02T11:20:00.000Z",
  "analyticsOptIn": true,
  "settings": {
    "soundEnabled": true,
    "hapticsEnabled": true,
    "reducedMotion": "auto",
    "combatAssist": false,
    "reminderEnabled": true,
    "reminderTime": "18:30"
  },
  "createdAt": "2026-04-02T11:24:30.000Z",
  "updatedAt": "2026-12-28T07:28:41.000Z"
}
```

#### Sample Set Log Documents for Example B (`user_stats/uid_lv16_vet_9z8y7x/sets/{setId}`)

**Sample 1 — `home` full set** (`sets/f47ac10b-58cc-4372-a567-0e02b2c3d479`): LV 16 Planche Push-ups set 1 of 3 (`3/3` reps → `+10 XP`).

```json
{
  "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "dayKey": "2026-12-28",
  "exerciseId": "lv16-planche-push-ups",
  "column": "push1",
  "setIndex": 0,
  "reps": 3,
  "seconds": null,
  "targetReps": 3,
  "targetSeconds": null,
  "isPartial": false,
  "isLimitBreak": false,
  "xpAwarded": 10,
  "source": "home",
  "distanceKm": null,
  "durationMinutes": null,
  "ladderElapsedSeconds": null,
  "makeupForDayKey": null,
  "fightId": null,
  "damageDealt": null,
  "createdAt": "2026-12-28T07:12:04.000Z",
  "updatedAt": "2026-12-28T07:12:04.000Z",
  "deleted": false
}
```

**Sample 2 — `home` partial set** (`sets/9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d`): LV 16 Full Pistol Squats set 3 of 5 (`7/10` reps/side → `max(1, round(10 × 7 / 10)) = +7 XP`; disqualifies this exercise from a limit break today).

```json
{
  "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "dayKey": "2026-12-28",
  "exerciseId": "lv16-full-pistol-squats",
  "column": "legs",
  "setIndex": 2,
  "reps": 7,
  "seconds": null,
  "targetReps": 10,
  "targetSeconds": null,
  "isPartial": true,
  "isLimitBreak": false,
  "xpAwarded": 7,
  "source": "home",
  "distanceKm": null,
  "durationMinutes": null,
  "ladderElapsedSeconds": null,
  "makeupForDayKey": null,
  "fightId": null,
  "damageDealt": null,
  "createdAt": "2026-12-28T07:28:41.000Z",
  "updatedAt": "2026-12-28T07:28:41.000Z",
  "deleted": false
}
```

**Sample 3 — `arena` strike** (`sets/3f2504e0-4f89-41d3-9a0c-0305e82c3301`): Tier 4 `PULL` Quick Strike (`3` muscle-ups / OAP, base `300` DMG × `1.05` Zenkai active during yesterday's 2nd attempt = `315` DMG; `0 XP`, adds `3` reps to `lifetime_stats.pull`, never ticks Home boxes).

```json
{
  "id": "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  "dayKey": "2026-12-27",
  "exerciseId": "arena-pull",
  "column": "pull",
  "setIndex": null,
  "reps": 3,
  "seconds": null,
  "targetReps": 3,
  "targetSeconds": null,
  "isPartial": false,
  "isLimitBreak": false,
  "xpAwarded": 0,
  "source": "arena",
  "distanceKm": null,
  "durationMinutes": null,
  "ladderElapsedSeconds": null,
  "makeupForDayKey": null,
  "fightId": "c1a9f2d4-8e3b-4a71-b502-7d94e1f86c20",
  "damageDealt": 315,
  "createdAt": "2026-12-27T19:34:18.000Z",
  "updatedAt": "2026-12-27T19:34:18.000Z",
  "deleted": false
}
```

---

## 4. Required Firestore Composite Indexes

`user_stats/{uid}` is read and written exclusively by document ID (`doc('user_stats', uid)`), requiring **no** composite indexes. All composite indexes live on the `sets` subcollection (`collectionGroup: "sets"`, `queryScope: "COLLECTION"`):

| # | Collection / Subcollection | Fields & Sort Order | Query Purpose |
| --- | --- | --- | --- |
| 1 | `user_stats/{uid}/sets` | `deleted` ASC, `dayKey` ASC, `createdAt` ASC | Active-day Home checklist subscription (`where('deleted', '==', false)`, `where('dayKey', '==', todayKey)`, `orderBy('createdAt', 'asc')`) and multi-day streak window scans (`dayKey >= windowStart`). |
| 2 | `user_stats/{uid}/sets` | `deleted` ASC, `source` ASC, `createdAt` ASC | Fast `bossXP` epoch recomputation (`where('deleted', '==', false)`, `where('source', '==', 'home')`, `where('createdAt', '>=', bossEpochStartedAt)`, `orderBy('createdAt', 'asc')`) and `limitBreakEpochStartedAt` scans. |
| 3 | `user_stats/{uid}/sets` | `deleted` ASC, `dayKey` DESC, `createdAt` ASC | Full active log fetch for **T4** multi-device merge recomputation (`lifetimeXP`, `lifetime_stats`, `lastLoggedDate`, `streak`) ordered newest day first. |
| 4 | `user_stats/{uid}/sets` | `deleted` ASC, `column` ASC, `createdAt` DESC | Thursday ladder personal-best history (`where('deleted', '==', false)`, `where('column', '==', 'ladder')`, `orderBy('createdAt', 'desc')`). |
| 5 | `user_stats/{uid}/sets` | `deleted` ASC, `source` ASC, `fightId` ASC, `createdAt` ASC | Arena fight strike lookup and 5-second undo / Zenkai `>= 5` strikes audit (`where('deleted', '==', false)`, `where('source', '==', 'arena')`, `where('fightId', '==', fightId)`, `orderBy('createdAt', 'asc')`). |
| 6 | `user_stats/{uid}/sets` | `deleted` ASC, `source` ASC, `makeupForDayKey` ASC, `createdAt` ASC | Fatigue make-up workout progress for a specific missed day (`where('deleted', '==', false)`, `where('source', '==', 'makeup')`, `where('makeupForDayKey', '==', missedDayKey)`, `orderBy('createdAt', 'asc')`). |

---

## 5. Security Rules (Plain Sentences)

Matches **T3**, **T8** (client-side trust accepted for single-player v1; rules enforce strict ownership, shape, and numeric/enum ranges only), and **Stage 3.1** emulator test requirements:

1. **Default deny:** Every collection and path not explicitly matched below is denied for all reads and writes.
2. **Owner-only access (`user_stats/{uid}` and `user_stats/{uid}/sets/{setId}`):** A client must be signed in (`request.auth != null`) and `request.auth.uid` must equal `{uid}` to read, create, update, or delete any document under `user_stats/{uid}`. Reading or writing another user's profile or sets is always denied.
3. **Account deletion (R19):** The authenticated owner may delete their `user_stats/{uid}` document and their `user_stats/{uid}/sets/{setId}` documents when executing Delete account.
4. **Profile schema & level bounds (`user_stats/{uid}` create and update):**
   - `schemaVersion` must be the integer `1`.
   - `powerLevel` and `calibratedStartingLevel` must each be integers between `1` and `16` inclusive; on update, `calibratedStartingLevel` cannot change.
   - `vectorLevels` must be a map containing exact keys `push`, `pull`, `legs`, and `core`, each an integer between `1` and `16` inclusive.
   - `clearedLevels` must be a list (length `0..16`).
5. **Profile XP, streak, and combat bounds (`user_stats/{uid}` create and update):**
   - `dailyCap` must be an integer between `500` and `15000` inclusive.
   - `bossXP` and `bossEpochBaseXP` must each be integers `>= 0` and `<= dailyCap`.
   - `lifetimeXP`, `streak`, `fatigueXpDrained`, `bossesDefeated`, `lv16Clears`, and `lastBeanStreakMilestone` must each be integers `>= 0`, with `lv16Clears <= bossesDefeated` and `lastBeanStreakMilestone % 14 == 0`.
   - `senzuBeans` must be an integer between `0` and `3` inclusive.
   - `zenkai_damage_buff_percent` must be an integer between `0` and `25` inclusive and divisible by `5`.
   - `consecutive_limit_breaks` must be an integer between `0` and `2` inclusive.
   - `bossHP` must be an integer `>= 1000`; `bossRegen` must be an integer between `15` and `300` inclusive.
6. **Profile schedule, fatigue, stats, consent, and settings validation (`user_stats/{uid}`):**
   - `lastLoggedDate` must be `null` or a string matching `YYYY-MM-DD` (`^\d{4}-\d{2}-\d{2}$`).
   - `fatigueState` must be one of `'none'`, `'bean_offered'`, `'fatigued'`, or `'cleared'`.
   - `missedDayKeys` and `excusedDayKeys` must be lists of `YYYY-MM-DD` strings.
   - `restDays` must be a list of length `1` whose sole element is one of `'MON'`, `'TUE'`, `'WED'`, `'THU'`, `'FRI'`, `'SAT'`, `'SUN'`.
   - `pendingRestDay` must be `null` or a map containing a valid weekday `day` and a `YYYY-MM-DD` `effectiveFromDayKey`.
   - `thursday_ladder_pb_seconds` must be a map with keys `'1'`, `'2'`, `'3'`, `'4'`, each `null` or an integer `>= 1`.
   - `lifetime_stats` must be a map with keys `push`, `pull`, `squat`, `rope`, each an integer `>= 0`.
   - `consentAcceptedAt` and `createdAt` must be timestamps and are immutable on update; `updatedAt` must be a timestamp `>= createdAt`; `lastRecalibratedAt` must be `null` or a timestamp; `analyticsOptIn` must be a boolean.
   - `settings` must be a map with booleans `soundEnabled`, `hapticsEnabled`, `combatAssist`, `reminderEnabled`; `reducedMotion` in `['auto', 'on', 'off']`; and `reminderTime` either `null` or matching `^([01]\d|2[0-3]):[0-5]\d$`.
7. **Set log validation (`user_stats/{uid}/sets/{setId}` create and update):**
   - `id` must be a non-empty string equal to `{setId}`.
   - `dayKey` must be a required string matching `^\d{4}-\d{2}-\d{2}$` (a set without a valid `dayKey` is always rejected).
   - `exerciseId` must be a non-empty kebab-case string matching `^[a-z0-9]+(?:-[a-z0-9]+)*$`.
   - `column` must be one of `'push1'`, `'push2'`, `'pull'`, `'legs'`, `'core'`, `'rope'`, `'warmup'`, `'ladder'`, `'run'`, `'mobility'`, `'cardio'`.
   - `source` must be one of `'home'`, `'arena'`, `'makeup'`.
   - `xpAwarded` must be an integer `>= 0`.
   - `isPartial`, `isLimitBreak`, and `deleted` must be booleans; `isPartial` and `isLimitBreak` cannot both be `true`.
   - If `reps != null`, both `reps` and `targetReps` must be integers `>= 1` and `seconds` must be `null`. If `seconds != null`, both `seconds` and `targetSeconds` must be integers `>= 1` and `reps` must be `null`. If `exerciseId == 'sunday-run'`, `distanceKm` and `durationMinutes` must be numbers `> 0`.
   - If `damageDealt != null`, it must be an integer `>= 1`; if `ladderElapsedSeconds != null`, it must be an integer `>= 1`; if `makeupForDayKey != null`, it must match `^\d{4}-\d{2}-\d{2}$`.
   - `createdAt` and `updatedAt` must be timestamps with `updatedAt >= createdAt`. On update, `id`, `dayKey`, `source`, and `createdAt` are immutable.

---

## 6. Screen-Coverage Verification Table

Every screen and state in `Scouter HUD — UX Spec.pdf` and `Scouter — Gap Analysis and Staged Development Plan.md` renders solely from `user_stats/{uid}`, `user_stats/{uid}/sets/{setId}`, local persistence keys (§1.3), `content/levels.json` & `content/calibration.json`, and runtime SDK state (Firebase Auth / Firestore `hasPendingWrites`), with **zero missing fields**.

| Screen & States | `user_stats/{uid}` Fields | `sets/{setId}` / Local / Content Inputs | Missing Fields |
| --- | --- | --- | --- |
| **Consent** (U8, Stage 6.1) | `consentAcceptedAt`, `analyticsOptIn` (written once profile attaches) | Local `scouter:consent` (gates entry pre-auth); static disclaimer & privacy copy (Stage 0.16) | None |
| **Calibration** (`calibrating`, `scanning`, `locked`, `recalibrate`) | `powerLevel`, `lastRecalibratedAt` (for Settings → Recalibrate ceiling & 30-day cooldown); writes `powerLevel`, `vectorLevels`, `calibratedStartingLevel`, `bossEpochStartedAt`, `limitBreakEpochStartedAt` | `content/calibration.json` (tiers, ranges, caps, two-move caps, defaults); `content/levels.json` (`form`, sprites); local `scouter:local_profile` for offline first launch (**R20**) | None |
| **Home — Mon/Wed/Fri Main** (Day 1 banner, in progress, partial sets, 2-for-2 limit break, warm-up, core-hold timer, XP-full pill, day complete, sync badge) | `powerLevel`, `bossXP`, `dailyCap`, `lifetimeXP`, `streak`, `senzuBeans`, `consecutive_limit_breaks`, `restDays`, `pendingRestDay` | Active `sets` for `todayKey` (`exerciseId`, `setIndex`, `reps`/`seconds`, `isPartial`, `isLimitBreak`, `xpAwarded`, `deleted`); `content/levels.json` (`main`, `weekly.warmup`, `weekly.warmupBonusXP`, `form`); Firestore `hasPendingWrites` | None |
| **Home — Tue Rope + Half Volume** | `powerLevel`, `bossXP`, `dailyCap`, `streak`, `senzuBeans`, `consecutive_limit_breaks`, `restDays` | Active `sets` for `todayKey` (`column: 'rope'` infers active Tier 2 LV 8 toggle choice); `content/levels.json` (`tuesday.rope`, `tuesday.halfVolume`, `main` sets → `ceil(sets/2)`, `weekly.warmup`) | None |
| **Home — Thu Ladder Time Trial** | `powerLevel`, `thursday_ladder_pb_seconds`, `bossXP`, `dailyCap`, `streak`, `senzuBeans`, `restDays` | Active `sets` for `todayKey` (`column: 'ladder'`, `ladderElapsedSeconds`); local `scouter:ladder_stopwatch`; `content/levels.json` (`weekly.thursdayLadder`, `weekly.ladderPbBonusXP`, `weekly.warmup`) | None |
| **Home — Sat Recovery Pod** (Rest day or Senzu-excused day) | `restDays`, `excusedDayKeys`, `streak`, `senzuBeans`, `powerLevel`, `bossXP`, `dailyCap` | Active `sets` for `todayKey` (`exerciseId: 'recovery-mobility'`); `content/levels.json` (`weekly.mobilityXP`, `form`) | None |
| **Home — Sun Endurance Run** (Run card, LV 10 add-on sprints, LV 14 hill sprints) | `powerLevel`, `bossXP`, `dailyCap`, `streak`, `senzuBeans`, `restDays` | Active `sets` for `todayKey` (`exerciseId: 'sunday-run'` with `distanceKm`, `durationMinutes`, `xpAwarded`; or `exerciseId: 'sunday-sprints'`); `content/levels.json` (`sunday.*`) | None |
| **Home — Threat Alert** (`HomeThreatScreen`, open / deferred "Later") | `powerLevel`, `bossXP`, `dailyCap`, `consecutive_limit_breaks`, `bossHP`, `lv16Clears` | `content/levels.json` (`boss.name`, `backdrop`); in-memory `threatDeferredThisSession` (**R12**) | None |
| **Home — Fatigue** (`HomeFatigueScreen`: bean offer, fatigued, make-up, cleared confirmation) | `fatigueState`, `fatigueXpDrained`, `missedDayKeys`, `excusedDayKeys`, `senzuBeans`, `powerLevel`, `restDays`, `bossXP`, `dailyCap` | Active `sets` with `source: 'makeup'` & `makeupForDayKey` (or `exerciseId: 'fatigue-cardio'`); `content/levels.json` (missed weekday's workout) | None |
| **Arena — Locked** (U5) | `powerLevel`, `bossXP`, `dailyCap`, `consecutive_limit_breaks`, `bossHP`, `lv16Clears` | `content/levels.json` (`boss.name`, `backdrop`, `form`) | None |
| **Arena — Combat** (`ready`, `engaged`, `paused`, `retreatConfirm`, `timedOut`) | `powerLevel`, `bossHP`, `bossRegen`, `zenkai_damage_buff_percent`, `lv16Clears`, `bossXP`, `dailyCap`, `settings.combatAssist`, `settings.soundEnabled` | `sets` (`source: 'arena'`, `fightId`, `damageDealt`, `deleted` for 5 s undo); local `scouter:active_fight` (**R13**); `content/levels.json` (`boss.name`, `backdrop`, `strikeBundles[tier]`, `form`) | None |
| **Victory** (`VictoryScreen`: evolution reveal, new matrix, LV 16 clear) | `powerLevel`, `vectorLevels`, `bossesDefeated`, `lv16Clears`, `clearedLevels` | Local `scouter:active_fight` (`status: 'won'` idempotency guard, Stage 6.14); `content/levels.json` (`form`, `graduationBenchmark`, `main`, `backdrop`, `boss.name`) | None |
| **Scouter** (`PowerReading`, stats card, `LevelRoadmap`, `BossRadar`, mute & gear) | `powerLevel`, `vectorLevels`, `lifetimeXP` (computes live `power`), `lifetime_stats`, `streak`, `bossesDefeated`, `lv16Clears`, `calibratedStartingLevel`, `clearedLevels`, `bossXP`, `dailyCap`, `consecutive_limit_breaks`, `thursday_ladder_pb_seconds`, `settings.soundEnabled` | `content/levels.json` (all 16 levels: `form`, `boss`, `xpCap`, `graduationBenchmark`, `main`) | None |
| **Settings** (`SettingsScreen`, quick mute, link conflict, delete account) | `settings`, `restDays`, `pendingRestDay`, `lastRecalibratedAt`, `powerLevel`, `analyticsOptIn` | Local `scouter:settings_cache`; Firebase Auth state (`isAnonymous`, linked providers); conflict picker reads `powerLevel` & `lifetimeXP` of both candidate `user_stats/{uid}` docs (**R19**) | None |
