jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { getCalibrationConfig, type DayKey, type SetLog, type UserStats } from '../../engine';
import {
  ALL_LOCAL_STORAGE_KEYS,
  LocalFirstRepository,
  recomputeDerivedStats,
  type ActiveFightSnapshot,
  type KeyValueStorage,
  type NewSetInput,
  type Repository,
  type RepositoryListener,
} from '../../data';
import {
  HapticsService,
  NoopAnalyticsAdapter,
  NoopAudioPlayerAdapter,
  NoopCrashAdapter,
  NoopHapticsAdapter,
  NoopNotificationSchedulerAdapter,
  ReminderNotificationService,
  SoundService,
  TelemetryService,
  type CueName,
} from '../../services';
import { createAppStore } from '../appStore';

class MemoryStorage implements KeyValueStorage {
  readonly map = new Map<string, string>();
  async getItem(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
  async removeItem(key: string): Promise<void> {
    this.map.delete(key);
  }
}

class FakeRepository implements Repository {
  stats: UserStats | null = null;
  sets: SetLog[] = [];
  activeFight: ActiveFightSnapshot | null = null;
  private listeners = new Set<RepositoryListener>();
  private idSeq = 0;

  async loadStats(): Promise<UserStats | null> {
    return this.stats;
  }
  async saveStats(stats: UserStats): Promise<void> {
    this.stats = stats;
    this.emit();
  }
  async listSets(dayKey?: DayKey): Promise<SetLog[]> {
    return dayKey ? this.sets.filter((s) => s.dayKey === dayKey) : [...this.sets];
  }
  async appendSet(input: NewSetInput): Promise<SetLog> {
    this.idSeq += 1;
    const set: SetLog = { ...input, id: input.id ?? `fake-set-${this.idSeq}` };
    this.sets = [...this.sets, set];
    this.emit();
    return set;
  }
  async updateSet(set: SetLog): Promise<SetLog> {
    this.sets = this.sets.map((s) => (s.id === set.id ? set : s));
    this.emit();
    return set;
  }
  async removeSet(id: string, nowMs: number): Promise<SetLog | null> {
    const found = this.sets.find((s) => s.id === id);
    if (!found) return null;
    const tombstoned: SetLog = {
      ...found,
      deleted: true,
      updatedAt: new Date(nowMs).toISOString(),
    };
    this.sets = this.sets.map((s) => (s.id === id ? tombstoned : s));
    this.emit();
    return tombstoned;
  }
  subscribe(listener: RepositoryListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  hasPendingWrites(): boolean {
    return false;
  }
  async syncNow() {
    return { stats: this.stats, sets: [...this.sets] };
  }
  async saveActiveFight(snapshot: ActiveFightSnapshot): Promise<void> {
    this.activeFight = snapshot;
  }
  async loadActiveFight(): Promise<ActiveFightSnapshot | null> {
    return this.activeFight;
  }
  async clearActiveFight(): Promise<void> {
    this.activeFight = null;
  }
  async reset(): Promise<void> {
    this.stats = null;
    this.sets = [];
    this.activeFight = null;
    this.emit();
  }
  private emit(): void {
    for (const l of this.listeners) {
      l({ stats: this.stats, sets: [...this.sets], hasPendingWrites: false });
    }
  }
}

describe('Stage 3.4 · Zustand App Store and Day Rollover', () => {
  function setup(initialMs: number, customRepo?: Repository) {
    let clockMs = initialMs;
    const repo = customRepo ?? new FakeRepository();
    const storage = new MemoryStorage();
    const sound = new SoundService({ adapter: new NoopAudioPlayerAdapter() });
    const haptics = new HapticsService({ adapter: new NoopHapticsAdapter() });
    const cues: CueName[] = [];
    const store = createAppStore({
      repository: repo,
      storage,
      sound,
      haptics,
      now: () => clockMs,
      utcOffsetMinutes: () => 0,
      feedback: (cue) => {
        cues.push(cue);
        return { soundPlayed: true, hapticTriggered: true };
      },
      telemetry: new TelemetryService({
        crashAdapter: new NoopCrashAdapter(),
        analyticsAdapter: new NoopAnalyticsAdapter(),
      }),
      notifications: new ReminderNotificationService({
        adapter: new NoopNotificationSchedulerAdapter(),
      }),
    });

    return {
      store,
      repo: repo as FakeRepository,
      storage,
      sound,
      haptics,
      cues,
      setClock: (ms: number) => {
        clockMs = ms;
      },
      advanceMs: (delta: number) => {
        clockMs += delta;
      },
    };
  }

  it('logs a set updating XP and lifetime_stats once, and removes both cleanly on untick', async () => {
    const { store, cues } = setup(Date.UTC(2026, 11, 28, 8, 0, 0));
    await store.getState().acceptConsent(false);
    await store.getState().completeCalibration(getCalibrationConfig().defaults);

    expect(store.getState().stats?.powerLevel).toBe(8);
    expect(store.getState().getLivePower()).toBe(11280);
    expect(store.getState().todayWorkout?.mode).toBe('main');

    const logged = await store.getState().logSet({
      exerciseId: 'lv8-push-ups',
      column: 'push1',
      setIndex: 0,
      logged: 25,
      target: 25,
    });
    expect(logged).not.toBeNull();
    expect(store.getState().stats?.bossXP).toBe(10);
    expect(store.getState().stats?.lifetimeXP).toBe(10);
    expect(store.getState().stats?.lifetime_stats.push).toBe(25);
    expect(store.getState().getLivePower()).toBe(11290);
    expect(cues).toContain('set_ticked');

    await store.getState().untickSet(logged!.id);
    expect(store.getState().stats?.bossXP).toBe(0);
    expect(store.getState().stats?.lifetimeXP).toBe(0);
    expect(store.getState().stats?.lifetime_stats.push).toBe(0);
    expect(store.getState().todaySets).toHaveLength(0);
    expect(cues).toContain('set_unticked');
  });

  it('records 2-for-2 limit break ONCE per main session and never leaks LB bonus XP on edit/untick', async () => {
    // LV 1 Monday: primaries are lv1-incline-push-ups (3x10), lv1-inverted-rows (3x8), lv1-air-squats (3x15)
    const { store } = setup(Date.UTC(2026, 11, 28, 8, 0, 0));
    await store.getState().acceptConsent(false);
    await store.getState().completeCalibration({
      push: { tier: 1, value: 5 },
      pull: { tier: 1, value: 2 },
      legs: { tier: 1, value: 10, secondValue: 20 },
      core: { tier: 1, value: 15 },
    });

    // Complete all 3 primaries with +2 limit break on setIndex 2
    const primaries = [
      { id: 'lv1-incline-push-ups', col: 'push1' as const, reps: 10 },
      { id: 'lv1-inverted-rows', col: 'pull' as const, reps: 8 },
      { id: 'lv1-air-squats', col: 'legs' as const, reps: 15 },
    ];
    let firstPushSetId = '';
    for (const p of primaries) {
      for (let i = 0; i < 3; i += 1) {
        const s = await store.getState().logSet({
          exerciseId: p.id,
          column: p.col,
          setIndex: i,
          logged: i === 2 ? p.reps + 2 : p.reps,
          target: p.reps,
          isLimitBreak: i === 2,
        });
        if (p.id === 'lv1-incline-push-ups' && i === 0) {
          firstPushSetId = s!.id;
        }
      }
    }

    // 9 full sets (90 XP) + 3 primary limit-break bonuses (3 x 15 = 45 XP) = 135 XP; counter = 1
    expect(store.getState().stats?.consecutive_limit_breaks).toBe(1);
    expect(store.getState().stats?.bossXP).toBe(135);

    // Logging secondary exercises afterwards MUST NOT re-fire recordSession!
    await store.getState().logSet({
      exerciseId: 'lv1-bench-dips',
      column: 'push2',
      setIndex: 0,
      logged: 8,
      target: 8,
    });
    await store.getState().logSet({
      exerciseId: 'lv1-crunches',
      column: 'core',
      setIndex: 0,
      logged: 15,
      target: 15,
    });
    expect(store.getState().stats?.consecutive_limit_breaks).toBe(1);
    expect(store.getState().stats?.bossXP).toBe(155);

    // Downgrading set 0 of push-ups to partial (5/10 -> +5 XP) MUST revoke the +15 LB bonus!
    // Base XP delta = -5, LB bonus delta = -15 -> total delta = -20 (155 -> 135)
    await store.getState().editSet(firstPushSetId, 5);
    expect(store.getState().stats?.bossXP).toBe(135);
    expect(store.getState().stats?.lifetime_stats.push).toBe(5 + 10 + 12 + 8);
  });

  it('guards logWarmup against double-logging and records ladderElapsedSeconds for T4 recompute', async () => {
    // Thursday 2026-12-31
    const { store, repo } = setup(Date.UTC(2026, 11, 31, 8, 0, 0));
    await store.getState().acceptConsent(false);
    await store.getState().completeCalibration(getCalibrationConfig().defaults);

    await store.getState().logWarmup();
    expect(store.getState().stats?.bossXP).toBe(25);
    expect(store.getState().todaySets.filter((s) => s.column === 'warmup')).toHaveLength(6);

    // Second call is an idempotent no-op
    await store.getState().logWarmup();
    expect(store.getState().stats?.bossXP).toBe(25);
    expect(store.getState().todaySets.filter((s) => s.column === 'warmup')).toHaveLength(6);

    // Complete Thursday ladder -> persists ladderElapsedSeconds set for T4 recompute
    const first = await store.getState().completeLadder(600);
    expect(first.isNewPb).toBe(false);
    expect(store.getState().stats?.thursday_ladder_pb_seconds['2']).toBe(600);
    const ladderSet = repo.sets.find((s) => s.ladderElapsedSeconds === 600);
    expect(ladderSet).toBeDefined();
    expect(
      recomputeDerivedStats(store.getState().stats!, repo.sets).thursday_ladder_pb_seconds['2']
    ).toBe(600);
  });

  it('swaps todayWorkout cleanly when crossing 04:00 boundary with app open', async () => {
    const { store, setClock } = setup(Date.UTC(2026, 11, 29, 3, 59, 0));
    await store.getState().acceptConsent(false);
    await store.getState().completeCalibration(getCalibrationConfig().defaults);

    expect(store.getState().todayKey).toBe('2026-12-28');
    expect(store.getState().todayWorkout?.mode).toBe('main');

    setClock(Date.UTC(2026, 11, 29, 4, 1, 0));
    await store.getState().checkDayRollover();

    expect(store.getState().todayKey).toBe('2026-12-29');
    expect(store.getState().todayWorkout?.mode).toBe('rope');
  });

  it('triggers fatigue after 2 missed days, blocks XP while fatigued, and restores XP on clearFatigue', async () => {
    const { store, repo, setClock } = setup(Date.UTC(2026, 11, 28, 10, 0, 0));
    await store.getState().acceptConsent(false);
    const created = await store.getState().completeCalibration(getCalibrationConfig().defaults);
    repo.stats = {
      ...created,
      bossXP: 1000,
      lifetimeXP: 1000,
      lastLoggedDate: '2026-12-28',
      senzuBeans: 0,
    };

    setClock(Date.UTC(2026, 11, 31, 9, 0, 0));
    await store.getState().bootstrap();

    expect(store.getState().stats?.fatigueState).toBe('fatigued');
    expect(store.getState().stats?.missedDayKeys).toEqual(['2026-12-29', '2026-12-30']);
    expect(store.getState().stats?.bossXP).toBe(902);
    expect(store.getState().stats?.fatigueXpDrained).toBe(98);

    await store.getState().logSet({
      exerciseId: 'lv8-push-ups',
      column: 'push1',
      setIndex: 0,
      logged: 25,
      target: 25,
    });
    expect(store.getState().stats?.bossXP).toBe(902);

    await store.getState().clearFatigue('cardio');
    expect(store.getState().stats?.fatigueState).toBe('cleared');
    expect(store.getState().stats?.bossXP).toBe(902);

    await store.getState().logSet({
      exerciseId: 'lv8-push-ups',
      column: 'push1',
      setIndex: 1,
      logged: 25,
      target: 25,
    });
    expect(store.getState().stats?.bossXP).toBe(912);
  });

  it('runs boss fight with active-fight persistence, lifetime_stats, undo, and idempotent claimVictory', async () => {
    const { store, repo, advanceMs } = setup(Date.UTC(2026, 11, 28, 12, 0, 0));
    await store.getState().acceptConsent(false);
    await store.getState().completeCalibration({
      push: { tier: 1, value: 5 },
      pull: { tier: 1, value: 2 },
      legs: { tier: 1, value: 10, secondValue: 20 },
      core: { tier: 1, value: 15 },
    });

    await store.getState().engageBoss();
    expect(store.getState().combat?.status).toBe('engaged');
    expect(repo.activeFight).not.toBeNull();

    await store.getState().strike('push');
    expect(store.getState().combat?.currentHP).toBe(900);
    expect(store.getState().stats?.lifetime_stats.push).toBe(10);
    expect(repo.activeFight?.currentBossHP).toBe(900);
    expect(repo.sets.filter((s) => s.source === 'arena' && !s.deleted)).toHaveLength(1);

    advanceMs(2000);
    await store.getState().undoStrike();
    expect(store.getState().combat?.currentHP).toBe(1000);
    expect(store.getState().stats?.lifetime_stats.push).toBe(0);
    expect(repo.sets.filter((s) => s.source === 'arena' && !s.deleted)).toHaveLength(0);

    for (let i = 0; i < 10; i += 1) {
      advanceMs(1000);
      await store.getState().strike('push');
    }
    expect(store.getState().combat?.status).toBe('won');
    expect(store.getState().combat?.currentHP).toBe(0);
    expect(store.getState().stats?.lifetime_stats.push).toBe(100);

    await store.getState().claimVictory();
    expect(store.getState().stats?.powerLevel).toBe(2);
    expect(store.getState().stats?.bossesDefeated).toBe(1);
    expect(repo.activeFight).toBeNull();

    await store.getState().claimVictory();
    expect(store.getState().stats?.powerLevel).toBe(2);
    expect(store.getState().stats?.bossesDefeated).toBe(1);
  });

  it('syncs sound/haptics settings, cancels pendingRestDay when restored, and wipes LocalFirstRepository on deleteAccount', async () => {
    const sharedStorage = new MemoryStorage();
    const realRepo = new LocalFirstRepository(sharedStorage, null);
    const { store, sound, haptics } = setup(Date.UTC(2026, 11, 28, 12, 0, 0), realRepo);

    await store.getState().acceptConsent(false);
    await store.getState().completeCalibration(getCalibrationConfig().defaults);

    await store.getState().updateSettings({
      soundEnabled: false,
      hapticsEnabled: false,
      restDay: 'WED',
    });
    expect(sound.isMuted()).toBe(true);
    expect(haptics.isEnabled()).toBe(false);
    expect(store.getState().stats?.pendingRestDay).toEqual({
      day: 'WED',
      effectiveFromDayKey: '2027-01-04',
    });

    // Picking the active restDay ('SAT') cancels pendingRestDay cleanly
    await store.getState().updateSettings({ restDay: 'SAT' });
    expect(store.getState().stats?.pendingRestDay).toBeNull();

    // Populate a set then deleteAccount -> wipes ALL local keys AND resets in-memory repo cache
    await store.getState().logSet({
      exerciseId: 'lv8-push-ups',
      column: 'push1',
      setIndex: 0,
      logged: 25,
      target: 25,
    });
    expect(await realRepo.listSets()).toHaveLength(1);

    await store.getState().deleteAccount();
    expect(store.getState().hasCompletedOnboarding).toBe(false);
    expect(store.getState().stats).toBeNull();
    expect(await realRepo.loadStats()).toBeNull();
    expect(await realRepo.listSets()).toHaveLength(0);
    for (const key of ALL_LOCAL_STORAGE_KEYS) {
      expect(await sharedStorage.getItem(key)).toBeNull();
    }
  });

  it('recalibrates downward, resets bossXP, and starts 30-day cooldown', async () => {
    const { store, repo, advanceMs } = setup(Date.UTC(2026, 11, 28, 12, 0, 0));
    await store.getState().acceptConsent(false);
    const created = await store.getState().completeCalibration(getCalibrationConfig().defaults);
    repo.stats = { ...created, bossXP: 1400, lifetimeXP: 2400 };
    await store.getState().bootstrap();

    expect(store.getState().getRecalibrationEligibility().allowed).toBe(true);

    const recalibrated = await store.getState().recalibrate({
      push: { tier: 1, value: 25 },
      pull: { tier: 1, value: 12 },
      legs: { tier: 1, value: 35, secondValue: 90 },
      core: { tier: 1, value: 50 },
    });
    expect(recalibrated.powerLevel).toBe(4);
    expect(recalibrated.bossXP).toBe(0);
    expect(recalibrated.lifetimeXP).toBe(2400);
    expect(recalibrated.lastRecalibratedAt).not.toBeNull();

    advanceMs(10 * 86_400_000);
    expect(store.getState().getRecalibrationEligibility()).toEqual({
      allowed: false,
      daysRemaining: 20,
    });
  });
});
