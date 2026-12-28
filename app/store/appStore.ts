import { create } from 'zustand';
import {
  acknowledgeFatigueCleared,
  activityXP,
  applyCombatOutcome,
  applyRecalibration,
  applyVictory,
  applyXP,
  BACKGROUND_TIMEOUT_MS,
  bossUnlocked,
  calculateStrikeDamage,
  canRecalibrate,
  clearFatigue as clearFatigueRule,
  combatReducer,
  createCombatState,
  dayKey,
  declineBean,
  evaluateCalibration,
  evaluateDays,
  getLevel,
  getTier,
  limitBreakBonusXP,
  power,
  recordSession,
  runXPForLevel,
  setXP,
  useBean,
  workoutFor,
  type CalibrationInput,
  type CombatState,
  type DayKey,
  type FatigueClearMethod,
  type LifetimeStats,
  type RecalibrationEligibility,
  type SessionResult,
  type SetColumn,
  type SetLog,
  type StrikeMove,
  type UserSettings,
  type UserStats,
  type Weekday,
  type WorkoutPlan,
} from '../engine';
import {
  ALL_LOCAL_STORAGE_KEYS,
  defaultKeyValueStorage,
  LocalFirstRepository,
  STORAGE_KEYS,
  type ActiveFightSnapshot,
  type AuthService,
  type KeyValueStorage,
  type Repository,
} from '../data';
import {
  defaultHapticsService,
  defaultReminderNotificationService,
  defaultSoundService,
  defaultTelemetryService,
  feedback as defaultFeedback,
  type CueName,
  type FeedbackOptions,
  type FeedbackResult,
  type HapticsService,
  type ReminderNotificationService,
  type SoundService,
  type TelemetryService,
} from '../services';

export interface AppStoreDeps {
  readonly repository?: Repository;
  readonly auth?: AuthService | null;
  readonly storage?: KeyValueStorage;
  readonly sound?: SoundService;
  readonly haptics?: HapticsService;
  readonly feedback?: (cueName: CueName, options?: FeedbackOptions) => FeedbackResult;
  readonly telemetry?: TelemetryService;
  readonly notifications?: ReminderNotificationService;
  readonly now?: () => number;
  readonly utcOffsetMinutes?: () => number;
}

export interface LogSetParams {
  readonly exerciseId: string;
  readonly column: SetColumn;
  readonly setIndex: number | null;
  readonly logged: number;
  readonly target: number;
  readonly unit?: 'reps' | 'seconds';
  readonly isLimitBreak?: boolean;
  readonly source?: 'home' | 'makeup';
  readonly makeupForDayKey?: DayKey | null;
}

export interface AppStoreState {
  readonly initialized: boolean;
  readonly hasCompletedOnboarding: boolean;
  readonly consentAcceptedAt: string | null;
  readonly analyticsOptIn: boolean;
  readonly stats: UserStats | null;
  readonly todayKey: DayKey;
  readonly todayWorkout: WorkoutPlan | null;
  readonly todaySets: readonly SetLog[];
  readonly recordedMainSessionDayKey: DayKey | null;
  readonly combat: CombatState | null;
  readonly activeFightId: string | null;
  readonly lastClaimedVictoryFightId: string | null;
  readonly lastArenaStrikeSetId: string | null;
  readonly hasPendingWrites: boolean;
  readonly threatDeferredThisSession: boolean;
  readonly settings: UserSettings;
  readonly error: string | null;

  bootstrap(): Promise<void>;
  acceptConsent(analyticsOptIn: boolean): Promise<void>;
  completeCalibration(input: CalibrationInput): Promise<UserStats>;
  checkDayRollover(): Promise<void>;
  logSet(params: LogSetParams): Promise<SetLog | null>;
  editSet(setId: string, newLogged: number): Promise<SetLog | null>;
  untickSet(setId: string): Promise<void>;
  logWarmup(): Promise<void>;
  logMobility(): Promise<void>;
  logRun(km: number, durationMin: number): Promise<SetLog | null>;
  completeLadder(elapsedSeconds: number): Promise<{ readonly isNewPb: boolean }>;
  engageBoss(): Promise<void>;
  strike(move: StrikeMove): Promise<void>;
  undoStrike(): Promise<void>;
  tickCombat(): Promise<void>;
  pauseCombat(): Promise<void>;
  resumeCombat(): Promise<void>;
  requestRetreat(): Promise<void>;
  stayInFight(): Promise<void>;
  confirmRetreat(): Promise<void>;
  claimVictory(): Promise<UserStats | null>;
  deferThreat(): void;
  acceptSenzuBean(): Promise<void>;
  declineSenzuBean(): Promise<void>;
  clearFatigue(method: FatigueClearMethod): Promise<void>;
  acknowledgeFatigueCleared(): Promise<void>;
  getRecalibrationEligibility(): RecalibrationEligibility;
  recalibrate(input: CalibrationInput): Promise<UserStats>;
  updateSettings(patch: Partial<UserSettings> & { readonly restDay?: Weekday }): Promise<void>;
  deleteAccount(): Promise<void>;
  getLivePower(): number;
  isBossUnlocked(): boolean;
}

const DEFAULT_SETTINGS: UserSettings = {
  soundEnabled: true,
  hapticsEnabled: true,
  reducedMotion: 'auto',
  combatAssist: false,
  reminderEnabled: false,
  reminderTime: null,
};

let fightCounter = 0;

function nextFightId(nowMs: number): string {
  fightCounter += 1;
  return `fight-${nowMs}-${fightCounter}`;
}

function strikeMoveToColumn(move: StrikeMove): SetColumn {
  switch (move) {
    case 'push':
      return 'push1';
    case 'dip':
      return 'push2';
    case 'pull':
      return 'pull';
    case 'rope':
      return 'rope';
  }
}

function applyLifetimeStatsDelta(
  current: LifetimeStats,
  entry: Pick<SetLog, 'column' | 'exerciseId' | 'reps'>,
  deltaMultiplier: 1 | -1
): LifetimeStats {
  if (entry.reps === null || entry.reps <= 0) {
    return current;
  }
  const delta = entry.reps * deltaMultiplier;
  if (entry.column === 'push1' || entry.column === 'push2') {
    return { ...current, push: Math.max(0, current.push + delta) };
  }
  if (entry.column === 'pull') {
    return { ...current, pull: Math.max(0, current.pull + delta) };
  }
  if (entry.column === 'legs') {
    return { ...current, squat: Math.max(0, current.squat + delta) };
  }
  if (
    entry.column === 'rope' ||
    (entry.column === 'ladder' &&
      (entry.exerciseId === 'ladder-jump-rope' ||
        entry.exerciseId === 'ladder-double-unders'))
  ) {
    return { ...current, rope: Math.max(0, current.rope + delta) };
  }
  return current;
}

function exerciseLimitBreakBonus(
  sets: readonly SetLog[],
  exerciseId: string,
  earnsXp: boolean
): number {
  if (!earnsXp) {
    return 0;
  }
  const exSets = sets.filter(
    (s) => !s.deleted && s.source === 'home' && s.exerciseId === exerciseId
  );
  const hasLimitBreak = exSets.some((s) => s.isLimitBreak);
  const hasPartial = exSets.some((s) => s.isPartial);
  return hasLimitBreak && !hasPartial ? limitBreakBonusXP(exSets.length) : 0;
}

function activeRestDayForStats(stats: UserStats, key: DayKey): Weekday {
  if (stats.pendingRestDay && key >= stats.pendingRestDay.effectiveFromDayKey) {
    return stats.pendingRestDay.day;
  }
  return stats.restDays[0] ?? 'SAT';
}

function isWorkoutCompleteForDay(
  workout: WorkoutPlan | null,
  daySets: readonly SetLog[]
): boolean {
  if (!workout) return false;
  const active = daySets.filter((s) => !s.deleted && s.source === 'home');
  if (workout.mode === 'rest') {
    return true;
  }
  if (workout.mode === 'run') {
    if (active.some((s) => s.exerciseId === 'sunday-run')) {
      return true;
    }
    if (workout.sunday?.sprints) {
      const sprintCount = active.filter((s) => s.exerciseId === 'sunday-sprints').length;
      return sprintCount >= workout.sunday.sprints.sets;
    }
    return false;
  }
  if (workout.exercises.length === 0) {
    return false;
  }
  return workout.exercises.every((ex) => {
    const loggedCount = active.filter((s) => s.exerciseId === ex.id).length;
    return loggedCount >= ex.sets;
  });
}

function collectCompletedDayKeys(
  allSets: readonly SetLog[],
  stats: UserStats
): DayKey[] {
  const byDay = new Map<DayKey, SetLog[]>();
  for (const s of allSets) {
    if (s.deleted || s.source !== 'home') continue;
    const list = byDay.get(s.dayKey);
    if (list) {
      list.push(s);
    } else {
      byDay.set(s.dayKey, [s]);
    }
  }
  const completed: DayKey[] = [];
  for (const [key, daySets] of byDay.entries()) {
    const plan = workoutFor(key, stats.powerLevel, activeRestDayForStats(stats, key));
    if (isWorkoutCompleteForDay(plan, daySets)) {
      completed.push(key);
    }
  }
  return completed.sort();
}

function buildMainSessionResult(
  workout: WorkoutPlan,
  daySets: readonly SetLog[]
): SessionResult | null {
  if (workout.mode !== 'main') return null;
  const active = daySets.filter((s) => !s.deleted && s.source === 'home');

  const primaries = {
    push1: workout.exercises.find((e) => e.primary && e.column === 'push1'),
    pull: workout.exercises.find((e) => e.primary && e.column === 'pull'),
    legs: workout.exercises.find((e) => e.primary && e.column === 'legs'),
  };
  if (!primaries.push1 || !primaries.pull || !primaries.legs) {
    return null;
  }

  const checkPrimary = (exId: string, requiredSets: number) => {
    const sets = active.filter((s) => s.exerciseId === exId);
    return {
      done: sets.length >= requiredSets,
      hadPartial: sets.some((s) => s.isPartial),
      hadLimitBreak: sets.some((s) => s.isLimitBreak),
    };
  };

  const p1 = checkPrimary(primaries.push1.id, primaries.push1.sets);
  const pl = checkPrimary(primaries.pull.id, primaries.pull.sets);
  const lg = checkPrimary(primaries.legs.id, primaries.legs.sets);

  if (!p1.done || !pl.done || !lg.done) {
    return null;
  }

  return {
    dayKey: workout.dayKey,
    dayMode: 'main',
    primaryLimitBreaks: {
      push1: p1.hadLimitBreak,
      pull: pl.hadLimitBreak,
      legs: lg.hadLimitBreak,
    },
    primaryHadPartial: {
      push1: p1.hadPartial,
      pull: pl.hadPartial,
      legs: lg.hadPartial,
    },
  };
}

function toActiveFightSnapshot(
  fightId: string,
  combat: CombatState,
  lastStrikeSetId: string | null,
  savedAtMs: number
): ActiveFightSnapshot {
  return {
    fightId,
    level: combat.level,
    maxBossHP: combat.maxHP,
    currentBossHP: combat.currentHP,
    bossRegenPerMin: combat.regenPerMin,
    assistEnabled: combat.assistEnabled,
    zenkaiPct: combat.zenkaiPercent,
    status: combat.status === 'won' ? 'won' : combat.status === 'paused' ? 'paused' : 'engaged',
    strikesLogged: combat.strikesLogged,
    regenElapsedMs: combat.regenElapsedMs,
    idleElapsedMs: combat.idleElapsedMs,
    lastStrikeAtMs: combat.lastStrikeAtMs,
    lastUndoStrikeId: lastStrikeSetId,
    lastUndoDamage: combat.undoableStrike?.damage ?? null,
    lastUndoExpiresAtMs: combat.undoableStrike?.expiresAtMs ?? null,
    savedAtMs,
  };
}

function nextMondayDayKey(fromKey: DayKey): DayKey {
  const parts = fromKey.split('-');
  const baseMs = Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const dow = new Date(baseMs).getUTCDay();
  const daysUntilMonday = dow === 0 ? 1 : 8 - dow;
  const target = new Date(baseMs + daysUntilMonday * 86_400_000);
  const y = String(target.getUTCFullYear()).padStart(4, '0');
  const m = String(target.getUTCMonth() + 1).padStart(2, '0');
  const d = String(target.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createAppStore(deps: AppStoreDeps = {}) {
  const repository = deps.repository ?? new LocalFirstRepository();
  const auth = deps.auth ?? null;
  const storage = deps.storage ?? defaultKeyValueStorage;
  const soundService = deps.sound ?? defaultSoundService;
  const hapticsService = deps.haptics ?? defaultHapticsService;
  const emitFeedback = deps.feedback ?? defaultFeedback;
  const telemetry = deps.telemetry ?? defaultTelemetryService;
  const notifications = deps.notifications ?? defaultReminderNotificationService;
  const now = deps.now ?? (() => Date.now());
  const utcOffsetMinutes = deps.utcOffsetMinutes ?? (() => -new Date().getTimezoneOffset());

  const initialKey = dayKey(now(), utcOffsetMinutes());

  function syncFeedbackServices(settings: UserSettings): void {
    soundService.setMuted(!settings.soundEnabled);
    hapticsService.setEnabled(settings.hapticsEnabled);
  }

  return create<AppStoreState>((set, get) => {
    repository.subscribe((snapshot) => {
      set({ hasPendingWrites: snapshot.hasPendingWrites });
    });

    async function refreshReminder(
      stats: UserStats | null,
      workout: WorkoutPlan | null,
      daySets: readonly SetLog[]
    ): Promise<void> {
      if (!stats) return;
      const time = stats.settings.reminderTime ?? '18:00';
      await notifications.scheduleForDay({
        enabled: stats.settings.reminderEnabled,
        timeHHMM: time,
        isRestDay: workout?.mode === 'rest',
        isDayComplete: isWorkoutCompleteForDay(workout, daySets),
      });
    }

    return {
      initialized: false,
      hasCompletedOnboarding: false,
      consentAcceptedAt: null,
      analyticsOptIn: false,
      stats: null,
      todayKey: initialKey,
      todayWorkout: null,
      todaySets: [],
      recordedMainSessionDayKey: null,
      combat: null,
      activeFightId: null,
      lastClaimedVictoryFightId: null,
      lastArenaStrikeSetId: null,
      hasPendingWrites: repository.hasPendingWrites(),
      threatDeferredThisSession: false,
      settings: { ...DEFAULT_SETTINGS },
      error: null,

      async bootstrap() {
        try {
          const nowMs = now();
          const currentKey = dayKey(nowMs, utcOffsetMinutes());

          const rawConsent = await storage.getItem(STORAGE_KEYS.consent);
          let consentAcceptedAt: string | null = null;
          let analyticsOptIn = false;
          if (rawConsent) {
            const parsed = JSON.parse(rawConsent) as {
              acceptedAt?: string;
              analyticsOptIn?: boolean;
            };
            consentAcceptedAt = parsed.acceptedAt ?? null;
            analyticsOptIn = Boolean(parsed.analyticsOptIn);
          }
          telemetry.setAnalyticsOptIn(analyticsOptIn);

          const onboardingRaw = await storage.getItem(STORAGE_KEYS.onboardingComplete);
          const loadedStats = await repository.loadStats();
          const hasCompletedOnboarding = onboardingRaw === 'true' || loadedStats !== null;

          if (!loadedStats) {
            syncFeedbackServices(DEFAULT_SETTINGS);
            set({
              initialized: true,
              hasCompletedOnboarding,
              consentAcceptedAt,
              analyticsOptIn,
              stats: null,
              todayKey: currentKey,
              todayWorkout: null,
              todaySets: [],
              recordedMainSessionDayKey: null,
              combat: null,
              hasPendingWrites: repository.hasPendingWrites(),
              threatDeferredThisSession: false,
              settings: { ...DEFAULT_SETTINGS },
              error: null,
            });
            return;
          }

          syncFeedbackServices(loadedStats.settings);

          const allSets = await repository.listSets();
          const completedDays = collectCompletedDayKeys(allSets, loadedStats);
          let evaluated = evaluateDays(loadedStats, completedDays, currentKey);

          if (
            evaluated.fatigueState === 'fatigued' &&
            loadedStats.fatigueState !== 'fatigued'
          ) {
            emitFeedback('fatigue_alert');
            const clampedMissed = Math.min(3, Math.max(1, evaluated.missedDayKeys.length)) as
              | 1
              | 2
              | 3;
            telemetry.logEvent('fatigue_triggered', { missed_days: clampedMissed });
          }

          let restoredCombat: CombatState | null = null;
          let restoredFightId: string | null = null;
          let restoredStrikeSetId: string | null = null;

          const savedFight = await repository.loadActiveFight();
          if (savedFight) {
            const elapsedSinceSave = nowMs - savedFight.savedAtMs;
            if (savedFight.status === 'won') {
              restoredCombat = {
                status: 'won',
                level: savedFight.level,
                maxHP: savedFight.maxBossHP,
                currentHP: 0,
                regenPerMin: savedFight.bossRegenPerMin,
                assistEnabled: savedFight.assistEnabled,
                zenkaiPercent: savedFight.zenkaiPct,
                strikesLogged: savedFight.strikesLogged,
                lastStrikeAtMs: savedFight.lastStrikeAtMs,
                lockoutUntilMs: null,
                lastTickAtMs: savedFight.savedAtMs,
                pausedAtMs: null,
                regenElapsedMs: savedFight.regenElapsedMs,
                idleElapsedMs: savedFight.idleElapsedMs,
                undoableStrike: null,
                zenkaiEarned: false,
                retreated: false,
              };
              restoredFightId = savedFight.fightId;
            } else {
              const pausedBase: CombatState = {
                status: 'paused',
                level: savedFight.level,
                maxHP: savedFight.maxBossHP,
                currentHP: savedFight.currentBossHP,
                regenPerMin: savedFight.bossRegenPerMin,
                assistEnabled: savedFight.assistEnabled,
                zenkaiPercent: savedFight.zenkaiPct,
                strikesLogged: savedFight.strikesLogged,
                lastStrikeAtMs: savedFight.lastStrikeAtMs,
                lockoutUntilMs: null,
                lastTickAtMs: savedFight.savedAtMs,
                pausedAtMs: savedFight.savedAtMs,
                regenElapsedMs: savedFight.regenElapsedMs,
                idleElapsedMs: savedFight.idleElapsedMs,
                undoableStrike: null,
                zenkaiEarned: false,
                retreated: false,
              };
              if (elapsedSinceSave > BACKGROUND_TIMEOUT_MS) {
                const timedOut = combatReducer(pausedBase, { type: 'resume', nowMs });
                evaluated = applyCombatOutcome(
                  evaluated,
                  timedOut,
                  new Date(nowMs).toISOString()
                );
                await repository.clearActiveFight();
                restoredCombat = timedOut;
              } else {
                restoredCombat = pausedBase;
                restoredFightId = savedFight.fightId;
                restoredStrikeSetId = savedFight.lastUndoStrikeId;
              }
            }
          }

          if (evaluated !== loadedStats) {
            await repository.saveStats(evaluated);
          }

          const todaySets = allSets.filter((s) => s.dayKey === currentKey && !s.deleted);
          const todayWorkout = workoutFor(
            currentKey,
            evaluated.powerLevel,
            activeRestDayForStats(evaluated, currentKey)
          );
          const alreadyCompletedPrimaries =
            todayWorkout.mode === 'main' &&
            buildMainSessionResult(todayWorkout, todaySets) !== null;

          set({
            initialized: true,
            hasCompletedOnboarding: true,
            consentAcceptedAt: evaluated.consentAcceptedAt,
            analyticsOptIn: evaluated.analyticsOptIn,
            stats: evaluated,
            todayKey: currentKey,
            todayWorkout,
            todaySets,
            recordedMainSessionDayKey: alreadyCompletedPrimaries ? currentKey : null,
            combat: restoredCombat,
            activeFightId: restoredFightId,
            lastArenaStrikeSetId: restoredStrikeSetId,
            hasPendingWrites: repository.hasPendingWrites(),
            threatDeferredThisSession: false,
            settings: { ...evaluated.settings },
            error: null,
          });

          await refreshReminder(evaluated, todayWorkout, todaySets);
        } catch (err) {
          telemetry.recordError(err, {}, 'bootstrap_error');
          set({
            initialized: true,
            error: err instanceof Error ? err.message : 'Failed to initialize Scouter.',
          });
        }
      },

      async acceptConsent(analyticsOptIn: boolean) {
        const nowIso = new Date(now()).toISOString();
        await storage.setItem(
          STORAGE_KEYS.consent,
          JSON.stringify({
            acceptedAt: nowIso,
            analyticsOptIn,
            consentVersion: 1,
          })
        );
        telemetry.setAnalyticsOptIn(analyticsOptIn);
        telemetry.logEvent('consent_accepted', {
          analytics_opt_in: analyticsOptIn ? 1 : 0,
        });
        set({
          consentAcceptedAt: nowIso,
          analyticsOptIn,
        });
      },

      async completeCalibration(input: CalibrationInput) {
        const nowMs = now();
        const nowIso = new Date(nowMs).toISOString();
        const evaluated = evaluateCalibration(input);
        const levelData = getLevel(evaluated.startingLevel);
        const currentConsentAt = get().consentAcceptedAt ?? nowIso;
        const analyticsOptIn = get().analyticsOptIn;

        const profile: UserStats = {
          schemaVersion: 1,
          powerLevel: evaluated.startingLevel,
          vectorLevels: evaluated.vectorLevels,
          calibratedStartingLevel: evaluated.startingLevel,
          clearedLevels: [],
          bossXP: 0,
          dailyCap: levelData.xpCap,
          lifetimeXP: 0,
          bossEpochStartedAt: nowIso,
          bossEpochBaseXP: 0,
          limitBreakEpochStartedAt: nowIso,
          streak: 0,
          lastLoggedDate: null,
          fatigueState: 'none',
          fatigueXpDrained: 0,
          missedDayKeys: [],
          excusedDayKeys: [],
          restDays: ['SAT'],
          pendingRestDay: null,
          senzuBeans: 0,
          lastBeanStreakMilestone: 0,
          zenkai_damage_buff_percent: 0,
          consecutive_limit_breaks: 0,
          bossesDefeated: 0,
          lv16Clears: 0,
          bossHP: levelData.boss.maxHP,
          bossRegen: levelData.boss.regenPerMin,
          thursday_ladder_pb_seconds: { '1': null, '2': null, '3': null, '4': null },
          lifetime_stats: { push: 0, pull: 0, squat: 0, rope: 0 },
          lastRecalibratedAt: null,
          consentAcceptedAt: currentConsentAt,
          analyticsOptIn,
          settings: { ...DEFAULT_SETTINGS },
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        if (auth) {
          await auth.bootstrapProfile(nowMs, () => profile);
        }
        await repository.saveStats(profile);
        await storage.setItem(STORAGE_KEYS.onboardingComplete, 'true');
        syncFeedbackServices(profile.settings);

        const currentKey = dayKey(nowMs, utcOffsetMinutes());
        const plan = workoutFor(currentKey, profile.powerLevel, 'SAT');

        emitFeedback('calibration_lock');
        telemetry.logEvent('calibration_completed', {
          starting_level: profile.powerLevel,
          tier: getTier(profile.powerLevel),
        });

        set({
          hasCompletedOnboarding: true,
          stats: profile,
          todayKey: currentKey,
          todayWorkout: plan,
          todaySets: [],
          recordedMainSessionDayKey: null,
          settings: { ...profile.settings },
          hasPendingWrites: repository.hasPendingWrites(),
          error: null,
        });

        return profile;
      },

      async checkDayRollover() {
        const currentStats = get().stats;
        if (!currentStats) return;
        const nowMs = now();
        const nextKey = dayKey(nowMs, utcOffsetMinutes());
        if (nextKey === get().todayKey) {
          return;
        }

        const allSets = await repository.listSets();
        const completedDays = collectCompletedDayKeys(allSets, currentStats);
        const evaluated = evaluateDays(currentStats, completedDays, nextKey);
        await repository.saveStats(evaluated);

        const nextWorkout = workoutFor(
          nextKey,
          evaluated.powerLevel,
          activeRestDayForStats(evaluated, nextKey)
        );
        const nextSets = allSets.filter((s) => s.dayKey === nextKey && !s.deleted);

        if (
          evaluated.fatigueState === 'fatigued' &&
          currentStats.fatigueState !== 'fatigued'
        ) {
          emitFeedback('fatigue_alert');
        }

        set({
          stats: evaluated,
          todayKey: nextKey,
          todayWorkout: nextWorkout,
          todaySets: nextSets,
          recordedMainSessionDayKey: null,
          hasPendingWrites: repository.hasPendingWrites(),
        });

        await refreshReminder(evaluated, nextWorkout, nextSets);
      },

      async logSet(params: LogSetParams) {
        const currentStats = get().stats;
        if (!currentStats) return null;
        const nowMs = now();
        const nowIso = new Date(nowMs).toISOString();
        const currentKey = dayKey(nowMs, utcOffsetMinutes());
        const source = params.source ?? 'home';
        const unit = params.unit ?? 'reps';
        const isPartial = params.logged < params.target;
        const isLimitBreak = Boolean(params.isLimitBreak) && !isPartial;
        const earnsXp = source === 'home' && currentStats.fatigueState !== 'fatigued';
        const xpAwarded =
          earnsXp && params.column !== 'warmup' ? setXP(params.logged, params.target) : 0;

        const prevTodaySets = get().todaySets;
        const beforeLbBonus = exerciseLimitBreakBonus(
          prevTodaySets,
          params.exerciseId,
          earnsXp
        );

        const savedSet = await repository.appendSet({
          dayKey: currentKey,
          exerciseId: params.exerciseId,
          column: params.column,
          setIndex: params.setIndex,
          reps: unit === 'reps' ? params.logged : null,
          seconds: unit === 'seconds' ? params.logged : null,
          targetReps: unit === 'reps' ? params.target : null,
          targetSeconds: unit === 'seconds' ? params.target : null,
          isPartial,
          isLimitBreak,
          xpAwarded,
          source,
          distanceKm: null,
          durationMinutes: null,
          ladderElapsedSeconds: null,
          makeupForDayKey: params.makeupForDayKey ?? null,
          fightId: null,
          damageDealt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
          deleted: false,
        });

        const nextTodaySets = [...prevTodaySets.filter((s) => s.id !== savedSet.id), savedSet];
        const workout = get().todayWorkout;

        const afterLbBonus = exerciseLimitBreakBonus(
          nextTodaySets,
          params.exerciseId,
          earnsXp
        );
        const lbDelta = afterLbBonus - beforeLbBonus;

        const wasUnlocked = bossUnlocked(currentStats);
        let nextStats = applyXP(currentStats, xpAwarded + lbDelta);
        nextStats = {
          ...nextStats,
          lifetime_stats: applyLifetimeStatsDelta(nextStats.lifetime_stats, savedSet, 1),
        };

        let nextRecordedDayKey = get().recordedMainSessionDayKey;
        if (workout && workout.mode === 'main' && nextRecordedDayKey !== currentKey) {
          const prevSessionResult = buildMainSessionResult(workout, prevTodaySets);
          const nextSessionResult = buildMainSessionResult(workout, nextTodaySets);
          if (prevSessionResult === null && nextSessionResult !== null) {
            const updatedCounterStats = recordSession(nextStats, nextSessionResult);
            if (
              updatedCounterStats.consecutive_limit_breaks >
              nextStats.consecutive_limit_breaks
            ) {
              telemetry.logEvent('limit_break_achieved', {
                level: updatedCounterStats.powerLevel,
                counter: updatedCounterStats.consecutive_limit_breaks as 1 | 2,
              });
            }
            nextStats = updatedCounterStats;
            nextRecordedDayKey = currentKey;
          }
        }

        nextStats = {
          ...nextStats,
          lastLoggedDate: currentKey,
          updatedAt: nowIso,
        };
        await repository.saveStats(nextStats);

        emitFeedback('set_ticked');
        telemetry.logEvent('set_logged', {
          source,
          is_partial: isPartial ? 1 : 0,
          xp_awarded: xpAwarded,
        });

        const nowComplete = isWorkoutCompleteForDay(workout, nextTodaySets);
        const wasComplete = isWorkoutCompleteForDay(workout, prevTodaySets);
        if (!wasComplete && nowComplete) {
          emitFeedback('workout_complete');
          if (workout && workout.mode !== 'rest') {
            telemetry.logEvent('day_completed', {
              day_mode: workout.mode,
              streak: nextStats.streak,
            });
          }
        }

        if (!wasUnlocked && bossUnlocked(nextStats)) {
          emitFeedback('threat_appears');
        }

        set({
          stats: nextStats,
          todaySets: nextTodaySets,
          recordedMainSessionDayKey: nextRecordedDayKey,
          hasPendingWrites: repository.hasPendingWrites(),
        });

        await refreshReminder(nextStats, workout, nextTodaySets);
        return savedSet;
      },

      async editSet(setId: string, newLogged: number) {
        const currentStats = get().stats;
        if (!currentStats) return null;
        const prevTodaySets = get().todaySets;
        const existing = prevTodaySets.find((s) => s.id === setId && !s.deleted);
        if (!existing || existing.source !== 'home') return null;

        const nowIso = new Date(now()).toISOString();
        const isReps = existing.reps !== null;
        const target = (isReps ? existing.targetReps : existing.targetSeconds) ?? newLogged;
        const isPartial = newLogged < target;
        const earnsXp = currentStats.fatigueState !== 'fatigued';
        const newXp = earnsXp && existing.column !== 'warmup' ? setXP(newLogged, target) : 0;
        const baseXpDelta = newXp - existing.xpAwarded;

        const beforeLbBonus = exerciseLimitBreakBonus(
          prevTodaySets,
          existing.exerciseId,
          earnsXp
        );

        const updated: SetLog = {
          ...existing,
          reps: isReps ? newLogged : null,
          seconds: isReps ? null : newLogged,
          isPartial,
          isLimitBreak: isPartial ? false : existing.isLimitBreak,
          xpAwarded: newXp,
          updatedAt: nowIso,
        };

        await repository.updateSet(updated);
        const nextTodaySets = prevTodaySets.map((s) => (s.id === setId ? updated : s));
        const afterLbBonus = exerciseLimitBreakBonus(
          nextTodaySets,
          existing.exerciseId,
          earnsXp
        );
        const lbDelta = afterLbBonus - beforeLbBonus;

        let nextLifetimeStats = applyLifetimeStatsDelta(
          currentStats.lifetime_stats,
          existing,
          -1
        );
        nextLifetimeStats = applyLifetimeStatsDelta(nextLifetimeStats, updated, 1);

        const nextStats: UserStats = {
          ...applyXP(currentStats, baseXpDelta + lbDelta),
          lifetime_stats: nextLifetimeStats,
          updatedAt: nowIso,
        };
        await repository.saveStats(nextStats);

        set({
          stats: nextStats,
          todaySets: nextTodaySets,
          hasPendingWrites: repository.hasPendingWrites(),
        });
        return updated;
      },

      async untickSet(setId: string) {
        const currentStats = get().stats;
        if (!currentStats) return;
        const prevTodaySets = get().todaySets;
        const existing = prevTodaySets.find((s) => s.id === setId && !s.deleted);
        if (!existing) return;

        const nowMs = now();
        const nowIso = new Date(nowMs).toISOString();
        const earnsXp =
          existing.source === 'home' && currentStats.fatigueState !== 'fatigued';
        const beforeLbBonus = exerciseLimitBreakBonus(
          prevTodaySets,
          existing.exerciseId,
          earnsXp
        );

        await repository.removeSet(setId, nowMs);
        const nextTodaySets = prevTodaySets.filter((s) => s.id !== setId);

        const afterLbBonus = exerciseLimitBreakBonus(
          nextTodaySets,
          existing.exerciseId,
          earnsXp
        );
        const lbDelta = afterLbBonus - beforeLbBonus;

        const nextStats: UserStats = {
          ...applyXP(currentStats, -existing.xpAwarded + lbDelta),
          lifetime_stats: applyLifetimeStatsDelta(
            currentStats.lifetime_stats,
            existing,
            -1
          ),
          updatedAt: nowIso,
        };
        await repository.saveStats(nextStats);

        emitFeedback('set_unticked');
        set({
          stats: nextStats,
          todaySets: nextTodaySets,
          hasPendingWrites: repository.hasPendingWrites(),
        });
      },

      async logWarmup() {
        const currentStats = get().stats;
        if (!currentStats) return;
        const workout = get().todayWorkout;
        if (!workout || workout.warmup.length === 0) return;

        // Idempotency guard: never duplicate warmup sets or award warmup bonus twice on the same day.
        if (
          get().todaySets.some(
            (s) => !s.deleted && s.source === 'home' && s.column === 'warmup'
          )
        ) {
          return;
        }

        const nowMs = now();
        const nowIso = new Date(nowMs).toISOString();
        const currentKey = dayKey(nowMs, utcOffsetMinutes());

        const added: SetLog[] = [];
        for (const ex of workout.warmup) {
          for (let i = 0; i < ex.sets; i += 1) {
            const s = await repository.appendSet({
              dayKey: currentKey,
              exerciseId: ex.id,
              column: 'warmup',
              setIndex: i,
              reps: ex.reps ?? 25,
              seconds: null,
              targetReps: ex.reps ?? 25,
              targetSeconds: null,
              isPartial: false,
              isLimitBreak: false,
              xpAwarded: 0,
              source: 'home',
              distanceKm: null,
              durationMinutes: null,
              ladderElapsedSeconds: null,
              makeupForDayKey: null,
              fightId: null,
              damageDealt: null,
              createdAt: nowIso,
              updatedAt: nowIso,
              deleted: false,
            });
            added.push(s);
          }
        }

        const bonus =
          currentStats.fatigueState === 'fatigued' ? 0 : activityXP('warmup', 1);
        const nextStats: UserStats = {
          ...applyXP(currentStats, bonus),
          lastLoggedDate: currentKey,
          updatedAt: nowIso,
        };
        await repository.saveStats(nextStats);
        emitFeedback('set_ticked');

        set({
          stats: nextStats,
          todaySets: [...get().todaySets, ...added],
          hasPendingWrites: repository.hasPendingWrites(),
        });
      },

      async logMobility() {
        const currentStats = get().stats;
        if (!currentStats) return;
        const nowMs = now();
        const nowIso = new Date(nowMs).toISOString();
        const currentKey = dayKey(nowMs, utcOffsetMinutes());

        if (
          get().todaySets.some(
            (s) => !s.deleted && s.exerciseId === 'recovery-mobility'
          )
        ) {
          return;
        }

        const xp =
          currentStats.fatigueState === 'fatigued' ? 0 : activityXP('mobility', 1);
        const saved = await repository.appendSet({
          dayKey: currentKey,
          exerciseId: 'recovery-mobility',
          column: 'mobility',
          setIndex: null,
          reps: null,
          seconds: 600,
          targetReps: null,
          targetSeconds: 600,
          isPartial: false,
          isLimitBreak: false,
          xpAwarded: xp,
          source: 'home',
          distanceKm: null,
          durationMinutes: null,
          ladderElapsedSeconds: null,
          makeupForDayKey: null,
          fightId: null,
          damageDealt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
          deleted: false,
        });

        const nextStats: UserStats = {
          ...applyXP(currentStats, xp),
          lastLoggedDate: currentKey,
          updatedAt: nowIso,
        };
        await repository.saveStats(nextStats);
        emitFeedback('workout_complete');

        set({
          stats: nextStats,
          todaySets: [...get().todaySets, saved],
          hasPendingWrites: repository.hasPendingWrites(),
        });
      },

      async logRun(km: number, durationMin: number) {
        const currentStats = get().stats;
        if (!currentStats || km <= 0 || durationMin <= 0) return null;
        const nowMs = now();
        const nowIso = new Date(nowMs).toISOString();
        const currentKey = dayKey(nowMs, utcOffsetMinutes());

        const xp =
          currentStats.fatigueState === 'fatigued'
            ? 0
            : runXPForLevel(km, currentStats.powerLevel);

        const existingRun = get().todaySets.find(
          (s) => !s.deleted && s.exerciseId === 'sunday-run'
        );

        let saved: SetLog;
        let xpDelta = xp;
        if (existingRun) {
          xpDelta = xp - existingRun.xpAwarded;
          saved = await repository.updateSet({
            ...existingRun,
            distanceKm: Math.round(km * 10) / 10,
            durationMinutes: durationMin,
            xpAwarded: xp,
            updatedAt: nowIso,
          });
        } else {
          saved = await repository.appendSet({
            dayKey: currentKey,
            exerciseId: 'sunday-run',
            column: 'run',
            setIndex: null,
            reps: null,
            seconds: null,
            targetReps: null,
            targetSeconds: null,
            isPartial: false,
            isLimitBreak: false,
            xpAwarded: xp,
            source: 'home',
            distanceKm: Math.round(km * 10) / 10,
            durationMinutes: durationMin,
            ladderElapsedSeconds: null,
            makeupForDayKey: null,
            fightId: null,
            damageDealt: null,
            createdAt: nowIso,
            updatedAt: nowIso,
            deleted: false,
          });
        }

        const nextStats: UserStats = {
          ...applyXP(currentStats, xpDelta),
          lastLoggedDate: currentKey,
          updatedAt: nowIso,
        };
        await repository.saveStats(nextStats);
        emitFeedback('workout_complete');

        const nextTodaySets = existingRun
          ? get().todaySets.map((s) => (s.id === saved.id ? saved : s))
          : [...get().todaySets, saved];

        set({
          stats: nextStats,
          todaySets: nextTodaySets,
          hasPendingWrites: repository.hasPendingWrites(),
        });
        await refreshReminder(nextStats, get().todayWorkout, nextTodaySets);
        return saved;
      },

      async completeLadder(elapsedSeconds: number) {
        const currentStats = get().stats;
        if (!currentStats || elapsedSeconds <= 0) {
          return { isNewPb: false };
        }
        const nowMs = now();
        const nowIso = new Date(nowMs).toISOString();
        const currentKey = dayKey(nowMs, utcOffsetMinutes());
        const tierKey = String(getTier(currentStats.powerLevel)) as
          | '1'
          | '2'
          | '3'
          | '4';
        const roundedSeconds = Math.round(elapsedSeconds);
        const prevPb = currentStats.thursday_ladder_pb_seconds[tierKey];
        const isFirstRun = prevPb === null;
        const isNewPb = !isFirstRun && roundedSeconds < prevPb;

        const nextPb =
          prevPb === null ? roundedSeconds : Math.min(prevPb, roundedSeconds);
        const pbBonus =
          isNewPb && currentStats.fatigueState !== 'fatigued'
            ? activityXP('ladderPb', 1)
            : 0;

        // Record ladderElapsedSeconds on the final burpee set so T4 recompute preserves PB & bonus.
        const prevTodaySets = get().todaySets;
        const existingBurpeeFinish = prevTodaySets.find(
          (s) =>
            !s.deleted &&
            s.source === 'home' &&
            s.exerciseId === 'ladder-burpees' &&
            s.setIndex === 2
        );
        let nextTodaySets: readonly SetLog[];
        if (existingBurpeeFinish) {
          const updatedBurpee = await repository.updateSet({
            ...existingBurpeeFinish,
            ladderElapsedSeconds: roundedSeconds,
            updatedAt: nowIso,
          });
          nextTodaySets = prevTodaySets.map((s) =>
            s.id === updatedBurpee.id ? updatedBurpee : s
          );
        } else {
          const recordedBurpee = await repository.appendSet({
            dayKey: currentKey,
            exerciseId: 'ladder-burpees',
            column: 'ladder',
            setIndex: 2,
            reps: 10,
            seconds: null,
            targetReps: 10,
            targetSeconds: null,
            isPartial: false,
            isLimitBreak: false,
            xpAwarded: 0,
            source: 'home',
            distanceKm: null,
            durationMinutes: null,
            ladderElapsedSeconds: roundedSeconds,
            makeupForDayKey: null,
            fightId: null,
            damageDealt: null,
            createdAt: nowIso,
            updatedAt: nowIso,
            deleted: false,
          });
          nextTodaySets = [...prevTodaySets, recordedBurpee];
        }

        const nextStats: UserStats = {
          ...applyXP(currentStats, pbBonus),
          thursday_ladder_pb_seconds: {
            ...currentStats.thursday_ladder_pb_seconds,
            [tierKey]: nextPb,
          },
          lastLoggedDate: currentKey,
          updatedAt: nowIso,
        };
        await repository.saveStats(nextStats);
        emitFeedback('workout_complete');

        set({
          stats: nextStats,
          todaySets: nextTodaySets,
          hasPendingWrites: repository.hasPendingWrites(),
        });
        return { isNewPb };
      },

      async engageBoss() {
        const currentStats = get().stats;
        if (!currentStats) return;
        const nowMs = now();
        const initial = createCombatState({
          level: currentStats.powerLevel,
          zenkaiPercent: currentStats.zenkai_damage_buff_percent,
          assistMode: currentStats.settings.combatAssist,
          lv16Clears: currentStats.lv16Clears,
        });
        const engaged = combatReducer(initial, { type: 'engage', nowMs });
        const fightId = nextFightId(nowMs);

        await repository.saveActiveFight(
          toActiveFightSnapshot(fightId, engaged, null, nowMs)
        );
        emitFeedback('engage');
        telemetry.logEvent('boss_engaged', {
          level: currentStats.powerLevel,
          zenkai_pct: currentStats.zenkai_damage_buff_percent,
          assist_on: currentStats.settings.combatAssist ? 1 : 0,
        });

        set({
          combat: engaged,
          activeFightId: fightId,
          lastArenaStrikeSetId: null,
        });
      },

      async strike(move: StrikeMove) {
        const currentStats = get().stats;
        const currentCombat = get().combat;
        const fightId = get().activeFightId;
        if (!currentStats || !currentCombat || !fightId) return;

        const nowMs = now();
        const nowIso = new Date(nowMs).toISOString();
        const nextCombat = combatReducer(currentCombat, {
          type: 'strike',
          button: move,
          nowMs,
        });

        if (nextCombat.strikesLogged === currentCombat.strikesLogged) {
          if (nextCombat.status === 'timedOut') {
            const afterTimeout = applyCombatOutcome(currentStats, nextCombat, nowIso);
            await repository.saveStats(afterTimeout);
            await repository.clearActiveFight();
            emitFeedback('boss_timeout');
            set({ stats: afterTimeout, combat: nextCombat, activeFightId: null });
          }
          return;
        }

        const { damage, reps } = calculateStrikeDamage(
          currentCombat.level,
          move,
          currentCombat.zenkaiPercent
        );
        const currentKey = dayKey(nowMs, utcOffsetMinutes());
        const strikeSet = await repository.appendSet({
          dayKey: currentKey,
          exerciseId: `arena-${move}`,
          column: strikeMoveToColumn(move),
          setIndex: null,
          reps,
          seconds: null,
          targetReps: reps,
          targetSeconds: null,
          isPartial: false,
          isLimitBreak: false,
          xpAwarded: 0,
          source: 'arena',
          distanceKm: null,
          durationMinutes: null,
          ladderElapsedSeconds: null,
          makeupForDayKey: null,
          fightId,
          damageDealt: damage,
          createdAt: nowIso,
          updatedAt: nowIso,
          deleted: false,
        });

        const nextStats: UserStats = {
          ...currentStats,
          lifetime_stats: applyLifetimeStatsDelta(
            currentStats.lifetime_stats,
            strikeSet,
            1
          ),
          lastLoggedDate: currentKey,
          updatedAt: nowIso,
        };
        await repository.saveStats(nextStats);
        await repository.saveActiveFight(
          toActiveFightSnapshot(fightId, nextCombat, strikeSet.id, nowMs)
        );
        emitFeedback(nextCombat.status === 'won' ? 'victory' : 'strike_contact');
        telemetry.logEvent('set_logged', {
          source: 'arena',
          is_partial: 0,
          xp_awarded: 0,
        });

        set({
          stats: nextStats,
          combat: nextCombat,
          lastArenaStrikeSetId: nextCombat.status === 'won' ? null : strikeSet.id,
          hasPendingWrites: repository.hasPendingWrites(),
        });
      },

      async undoStrike() {
        const currentStats = get().stats;
        const currentCombat = get().combat;
        const fightId = get().activeFightId;
        const lastSetId = get().lastArenaStrikeSetId;
        if (!currentStats || !currentCombat || !fightId) return;

        const nowMs = now();
        const nowIso = new Date(nowMs).toISOString();
        const undoneMove = currentCombat.undoableStrike?.button ?? null;
        const undoneReps = currentCombat.undoableStrike?.reps ?? null;

        const nextCombat = combatReducer(currentCombat, { type: 'undo', nowMs });
        if (nextCombat.strikesLogged >= currentCombat.strikesLogged) {
          set({ combat: nextCombat });
          return;
        }

        if (lastSetId) {
          await repository.removeSet(lastSetId, nowMs);
        }

        let nextStats = currentStats;
        if (undoneMove !== null && undoneReps !== null) {
          nextStats = {
            ...currentStats,
            lifetime_stats: applyLifetimeStatsDelta(
              currentStats.lifetime_stats,
              {
                column: strikeMoveToColumn(undoneMove),
                exerciseId: `arena-${undoneMove}`,
                reps: undoneReps,
              },
              -1
            ),
            updatedAt: nowIso,
          };
          await repository.saveStats(nextStats);
        }

        await repository.saveActiveFight(
          toActiveFightSnapshot(fightId, nextCombat, null, nowMs)
        );
        emitFeedback('strike_undo');

        set({
          stats: nextStats,
          combat: nextCombat,
          lastArenaStrikeSetId: null,
          hasPendingWrites: repository.hasPendingWrites(),
        });
      },

      async tickCombat() {
        const currentStats = get().stats;
        const currentCombat = get().combat;
        if (!currentStats || !currentCombat) return;

        const nowMs = now();
        const nowIso = new Date(nowMs).toISOString();
        const nextCombat = combatReducer(currentCombat, { type: 'tick', nowMs });

        if (nextCombat.currentHP > currentCombat.currentHP && nextCombat.status === 'engaged') {
          emitFeedback('boss_regen_tick');
        }

        if (nextCombat.status === 'timedOut' && currentCombat.status !== 'timedOut') {
          const updatedStats = applyCombatOutcome(currentStats, nextCombat, nowIso);
          await repository.saveStats(updatedStats);
          await repository.clearActiveFight();
          emitFeedback('boss_timeout');
          telemetry.logEvent('boss_timeout', {
            level: currentStats.powerLevel,
            strikes: nextCombat.strikesLogged,
            zenkai_gained: nextCombat.zenkaiEarned ? 1 : 0,
          });
          set({
            stats: updatedStats,
            combat: nextCombat,
            activeFightId: null,
            lastArenaStrikeSetId: null,
          });
          return;
        }

        set({ combat: nextCombat });
      },

      async pauseCombat() {
        const currentCombat = get().combat;
        const fightId = get().activeFightId;
        if (!currentCombat || !fightId) return;
        const nowMs = now();
        const paused = combatReducer(currentCombat, { type: 'background', nowMs });
        await repository.saveActiveFight(
          toActiveFightSnapshot(fightId, paused, get().lastArenaStrikeSetId, nowMs)
        );
        set({ combat: paused });
      },

      async resumeCombat() {
        const currentStats = get().stats;
        const currentCombat = get().combat;
        const fightId = get().activeFightId;
        if (!currentStats || !currentCombat) return;
        const nowMs = now();
        const nowIso = new Date(nowMs).toISOString();
        const resumed = combatReducer(currentCombat, { type: 'resume', nowMs });

        if (resumed.status === 'timedOut') {
          const updatedStats = applyCombatOutcome(currentStats, resumed, nowIso);
          await repository.saveStats(updatedStats);
          await repository.clearActiveFight();
          emitFeedback('boss_timeout');
          set({
            stats: updatedStats,
            combat: resumed,
            activeFightId: null,
            lastArenaStrikeSetId: null,
          });
          return;
        }

        if (fightId) {
          await repository.saveActiveFight(
            toActiveFightSnapshot(fightId, resumed, get().lastArenaStrikeSetId, nowMs)
          );
        }
        set({ combat: resumed });
      },

      async requestRetreat() {
        const currentCombat = get().combat;
        if (!currentCombat) return;
        const next = combatReducer(currentCombat, { type: 'retreat', nowMs: now() });
        set({ combat: next });
      },

      async stayInFight() {
        const currentCombat = get().combat;
        if (!currentCombat) return;
        const next = combatReducer(currentCombat, { type: 'stay', nowMs: now() });
        set({ combat: next });
      },

      async confirmRetreat() {
        const currentStats = get().stats;
        const currentCombat = get().combat;
        if (!currentStats || !currentCombat) return;

        const nowMs = now();
        const nowIso = new Date(nowMs).toISOString();
        const left = combatReducer(currentCombat, { type: 'leave', nowMs });
        const updatedStats = applyCombatOutcome(currentStats, left, nowIso);
        await repository.saveStats(updatedStats);
        await repository.clearActiveFight();

        telemetry.logEvent('boss_retreat', {
          level: currentStats.powerLevel,
          strikes: left.strikesLogged,
          zenkai_gained: left.zenkaiEarned ? 1 : 0,
        });

        set({
          stats: updatedStats,
          combat: null,
          activeFightId: null,
          lastArenaStrikeSetId: null,
        });
      },

      async claimVictory() {
        const currentStats = get().stats;
        const currentCombat = get().combat;
        const fightId = get().activeFightId;
        if (!currentStats || !currentCombat || currentCombat.status !== 'won') {
          return currentStats;
        }
        if (fightId !== null && get().lastClaimedVictoryFightId === fightId) {
          return currentStats;
        }

        const nowMs = now();
        const nowIso = new Date(nowMs).toISOString();
        const evolved = applyVictory(currentStats, nowIso);
        await repository.saveStats(evolved);
        await repository.clearActiveFight();

        const currentKey = dayKey(nowMs, utcOffsetMinutes());
        const nextWorkout = workoutFor(
          currentKey,
          evolved.powerLevel,
          activeRestDayForStats(evolved, currentKey)
        );

        telemetry.logEvent('boss_victory', {
          level: currentStats.powerLevel,
          clear_count: evolved.bossesDefeated,
          strikes: currentCombat.strikesLogged,
        });

        set({
          stats: evolved,
          todayWorkout: nextWorkout,
          recordedMainSessionDayKey: null,
          combat: null,
          activeFightId: null,
          lastClaimedVictoryFightId: fightId,
          lastArenaStrikeSetId: null,
          threatDeferredThisSession: false,
          hasPendingWrites: repository.hasPendingWrites(),
        });

        return evolved;
      },

      deferThreat() {
        set({ threatDeferredThisSession: true });
      },

      async acceptSenzuBean() {
        const currentStats = get().stats;
        if (!currentStats) return;
        const nextStats = useBean(currentStats);
        await repository.saveStats(nextStats);
        telemetry.logEvent('senzu_bean_used', {
          beans_remaining: Math.min(2, Math.max(0, nextStats.senzuBeans)) as 0 | 1 | 2,
        });
        set({
          stats: nextStats,
          hasPendingWrites: repository.hasPendingWrites(),
        });
      },

      async declineSenzuBean() {
        const currentStats = get().stats;
        if (!currentStats) return;
        const nextStats = declineBean(currentStats);
        await repository.saveStats(nextStats);
        emitFeedback('fatigue_alert');
        set({
          stats: nextStats,
          hasPendingWrites: repository.hasPendingWrites(),
        });
      },

      async clearFatigue(method: FatigueClearMethod) {
        const currentStats = get().stats;
        if (!currentStats) return;
        const cleared = clearFatigueRule(currentStats, method);
        await repository.saveStats(cleared);
        emitFeedback('fatigue_cleared');
        telemetry.logEvent('fatigue_cleared', { method });
        set({
          stats: cleared,
          hasPendingWrites: repository.hasPendingWrites(),
        });
      },

      async acknowledgeFatigueCleared() {
        const currentStats = get().stats;
        if (!currentStats) return;
        const nextStats = acknowledgeFatigueCleared(currentStats);
        await repository.saveStats(nextStats);
        set({
          stats: nextStats,
          hasPendingWrites: repository.hasPendingWrites(),
        });
      },

      getRecalibrationEligibility() {
        const currentStats = get().stats;
        if (!currentStats) {
          return { allowed: false, daysRemaining: 0 };
        }
        return canRecalibrate(currentStats, now());
      },

      async recalibrate(input: CalibrationInput) {
        const currentStats = get().stats;
        if (!currentStats) {
          throw new Error('Cannot recalibrate without an active profile.');
        }
        const nowMs = now();
        const evaluated = evaluateCalibration(input);
        const nextStats = applyRecalibration(
          currentStats,
          evaluated.startingLevel,
          evaluated.vectorLevels,
          nowMs
        );
        await repository.saveStats(nextStats);

        const currentKey = dayKey(nowMs, utcOffsetMinutes());
        const nextWorkout = workoutFor(
          currentKey,
          nextStats.powerLevel,
          activeRestDayForStats(nextStats, currentKey)
        );

        emitFeedback('calibration_lock');
        telemetry.logEvent('recalibration_completed', {
          prev_level: currentStats.powerLevel,
          new_level: nextStats.powerLevel,
        });

        set({
          stats: nextStats,
          todayWorkout: nextWorkout,
          recordedMainSessionDayKey: null,
          hasPendingWrites: repository.hasPendingWrites(),
        });

        return nextStats;
      },

      async updateSettings(patch) {
        const currentStats = get().stats;
        const { restDay, ...settingsPatch } = patch;
        const nextSettings: UserSettings = {
          ...get().settings,
          ...settingsPatch,
        };
        syncFeedbackServices(nextSettings);

        if (currentStats) {
          const nowIso = new Date(now()).toISOString();
          let pendingRestDay = currentStats.pendingRestDay;
          if (restDay !== undefined) {
            if (restDay === currentStats.restDays[0]) {
              pendingRestDay = null;
            } else {
              pendingRestDay = {
                day: restDay,
                effectiveFromDayKey: nextMondayDayKey(get().todayKey),
              };
            }
          }
          const nextStats: UserStats = {
            ...currentStats,
            settings: nextSettings,
            pendingRestDay,
            updatedAt: nowIso,
          };
          await repository.saveStats(nextStats);
          await refreshReminder(nextStats, get().todayWorkout, get().todaySets);
          set({
            stats: nextStats,
            settings: nextSettings,
            hasPendingWrites: repository.hasPendingWrites(),
          });
        } else {
          set({ settings: nextSettings });
        }
      },

      async deleteAccount() {
        if (auth) {
          await auth.deleteAccount();
        }
        await repository.reset();
        for (const key of ALL_LOCAL_STORAGE_KEYS) {
          await storage.removeItem(key);
        }
        syncFeedbackServices(DEFAULT_SETTINGS);
        telemetry.logEvent('account_deleted', {});
        set({
          hasCompletedOnboarding: false,
          consentAcceptedAt: null,
          analyticsOptIn: false,
          stats: null,
          todayWorkout: null,
          todaySets: [],
          recordedMainSessionDayKey: null,
          combat: null,
          activeFightId: null,
          lastClaimedVictoryFightId: null,
          lastArenaStrikeSetId: null,
          threatDeferredThisSession: false,
          settings: { ...DEFAULT_SETTINGS },
        });
      },

      getLivePower() {
        const currentStats = get().stats;
        if (!currentStats) return 0;
        return power(
          currentStats.powerLevel,
          currentStats.vectorLevels,
          currentStats.lifetimeXP
        );
      },

      isBossUnlocked() {
        const currentStats = get().stats;
        if (!currentStats) return false;
        return bossUnlocked(currentStats);
      },
    };
  });
}

export const useAppStore = createAppStore();
