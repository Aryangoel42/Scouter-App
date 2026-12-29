jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import {
  bossUnlocked,
  dayKey,
  getCalibrationConfig,
  type SetLog,
  type UserStats,
} from '../../engine';
import {
  LocalFirstRepository,
  mergeSetLogs,
  recomputeDerivedStats,
  STORAGE_KEYS,
  type KeyValueStorage,
  type RemoteSyncAdapter,
} from '../../data';
import {
  NoopAnalyticsAdapter,
  NoopCrashAdapter,
  NoopNotificationSchedulerAdapter,
  ReminderNotificationService,
  TelemetryService,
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

function createSharedBackend() {
  let online = false;
  let remoteStats: UserStats | null = null;
  const remoteSets = new Map<string, SetLog>();

  const adapter: RemoteSyncAdapter = {
    async fetchSets() {
      if (!online) throw new Error('Offline');
      return Array.from(remoteSets.values());
    },
    async pushSet(set) {
      if (!online) throw new Error('Offline');
      const existing = remoteSets.get(set.id);
      if (!existing) {
        remoteSets.set(set.id, set);
      } else {
        const winner = mergeSetLogs([existing], [set])[0];
        if (winner) remoteSets.set(winner.id, winner);
      }
    },
    async fetchStats() {
      if (!online) throw new Error('Offline');
      return remoteStats;
    },
    async pushStats(stats) {
      if (!online) throw new Error('Offline');
      remoteStats = stats;
    },
  };

  return {
    adapter,
    setOnline: (value: boolean) => {
      online = value;
    },
  };
}

function createTestStore(options: {
  storage: KeyValueStorage;
  repository: LocalFirstRepository;
  getNow: () => number;
  getOffset?: () => number;
}) {
  return createAppStore({
    repository: options.repository,
    storage: options.storage,
    now: options.getNow,
    utcOffsetMinutes: options.getOffset ?? (() => 0),
    feedback: () => ({ soundPlayed: true, hapticTriggered: true }),
    telemetry: new TelemetryService({
      crashAdapter: new NoopCrashAdapter(),
      analyticsAdapter: new NoopAnalyticsAdapter(),
    }),
    notifications: new ReminderNotificationService({
      adapter: new NoopNotificationSchedulerAdapter(),
    }),
  });
}

describe('Stage 7.2 · Time, Offline & Failure Hardening', () => {
  it('completes a full 7-day LV 1 week matching hand-worked XP, streak, and lifetime_stats exactly', async () => {
    // Monday 2026-12-28 08:00 UTC -> Sunday 2027-01-03 08:00 UTC
    let clockMs = Date.UTC(2026, 11, 28, 8, 0, 0);
    const storage = new MemoryStorage();
    const repo = new LocalFirstRepository(storage, null);
    const store = createTestStore({ storage, repository: repo, getNow: () => clockMs });

    await store.getState().acceptConsent(false);
    await store.getState().completeCalibration({
      push: { tier: 1, value: 5 },
      pull: { tier: 1, value: 2 },
      legs: { tier: 1, value: 10, secondValue: 20 },
      core: { tier: 1, value: 15 },
    });
    expect(store.getState().stats?.powerLevel).toBe(1);

    // Helper to log every exercise box in today's workout (optionally hitting +2 LB on primaries)
    async function completeMainOrRosterDay(withLimitBreak: boolean) {
      const plan = store.getState().todayWorkout!;
      for (const ex of plan.exercises) {
        const isTimed = ex.seconds !== undefined;
        const target = isTimed ? ex.seconds! : ex.reps!;
        for (let s = 0; s < ex.sets; s += 1) {
          clockMs += 1000;
          const isFinalPrimaryLB =
            withLimitBreak && ex.primary && !isTimed && s === ex.sets - 1;
          await store.getState().logSet({
            exerciseId: ex.id,
            column: ex.column,
            setIndex: s,
            logged: isFinalPrimaryLB ? target + 2 : target,
            target,
            unit: isTimed ? 'seconds' : 'reps',
            isLimitBreak: isFinalPrimaryLB,
          });
        }
      }
    }

    // Day 1 (Mon 2026-12-28): Main (24 boxes = 240 XP) + Warm-up (+25 XP) = 265 XP
    expect(store.getState().todayWorkout?.mode).toBe('main');
    await store.getState().logWarmup();
    await completeMainOrRosterDay(false);
    expect(store.getState().stats?.lifetimeXP).toBe(265);
    expect(store.getState().stats?.bossXP).toBe(265);

    // Day 2 (Tue 2026-12-29): Rope (5x60s = 50 XP) + 4 half-volume x 2 sets (80 XP) = 130 XP -> cum 395
    clockMs = Date.UTC(2026, 11, 29, 8, 0, 0);
    await store.getState().checkDayRollover();
    expect(store.getState().todayWorkout?.mode).toBe('rope');
    await completeMainOrRosterDay(false);
    expect(store.getState().stats?.lifetimeXP).toBe(395);
    expect(store.getState().stats?.bossXP).toBe(395);

    // Day 3 (Wed 2026-12-30): Main + 2-for-2 LB (+240 + 45 = 285 XP) -> cum 680, bossXP capped at 500
    clockMs = Date.UTC(2026, 11, 30, 8, 0, 0);
    await store.getState().checkDayRollover();
    expect(store.getState().todayWorkout?.mode).toBe('main');
    await completeMainOrRosterDay(true);
    expect(store.getState().stats?.lifetimeXP).toBe(680);
    expect(store.getState().stats?.bossXP).toBe(500);
    expect(store.getState().stats?.consecutive_limit_breaks).toBe(1);
    expect(bossUnlocked(store.getState().stats!)).toBe(false);

    // Day 4 (Thu 2026-12-31): Ladder (18 boxes = 180 XP) + first PB (540s, no bonus) -> cum 860
    clockMs = Date.UTC(2026, 11, 31, 8, 0, 0);
    await store.getState().checkDayRollover();
    expect(store.getState().todayWorkout?.mode).toBe('ladder');
    await completeMainOrRosterDay(false);
    const ladderRes = await store.getState().completeLadder(540);
    expect(ladderRes.isNewPb).toBe(false);
    expect(store.getState().stats?.lifetimeXP).toBe(860);
    expect(store.getState().stats?.thursday_ladder_pb_seconds['1']).toBe(540);

    // Day 5 (Fri 2027-01-01): Main + 2-for-2 LB (+285 XP) -> cum 1,145; counter = 2 -> boss unlocked!
    clockMs = Date.UTC(2027, 0, 1, 8, 0, 0);
    await store.getState().checkDayRollover();
    expect(store.getState().todayWorkout?.mode).toBe('main');
    await completeMainOrRosterDay(true);
    expect(store.getState().stats?.lifetimeXP).toBe(1145);
    expect(store.getState().stats?.consecutive_limit_breaks).toBe(2);
    expect(bossUnlocked(store.getState().stats!)).toBe(true);

    // Day 6 (Sat 2027-01-02): Rest day Recovery Pod + optional mobility (+25 XP) -> cum 1,170
    clockMs = Date.UTC(2027, 0, 2, 8, 0, 0);
    await store.getState().checkDayRollover();
    expect(store.getState().todayWorkout?.mode).toBe('rest');
    await store.getState().logMobility();
    expect(store.getState().stats?.lifetimeXP).toBe(1170);

    // Day 7 (Sun 2027-01-03): Endurance Run 2.4 km (+24 XP) -> cum 1,194
    clockMs = Date.UTC(2027, 0, 3, 8, 0, 0);
    await store.getState().checkDayRollover();
    expect(store.getState().todayWorkout?.mode).toBe('run');
    await store.getState().logRun(2.4, 18);
    expect(store.getState().stats?.lifetimeXP).toBe(1194);
    expect(store.getState().stats?.bossXP).toBe(500);

    // Roll into next Monday morning to evaluate full 7-day streak
    clockMs = Date.UTC(2027, 0, 4, 8, 0, 0);
    await store.getState().checkDayRollover();

    const finalStats = store.getState().stats!;
    const allSets = await repo.listSets();
    const activeSets = allSets.filter((s) => !s.deleted);

    expect(activeSets).toHaveLength(111);
    expect(finalStats.streak).toBe(7);
    expect(finalStats.fatigueState).toBe('none');
    expect(finalStats.lifetimeXP).toBe(1194);
    expect(finalStats.bossXP).toBe(500);
    expect(finalStats.lifetime_stats).toEqual({
      push: 202,
      pull: 76,
      squat: 349,
      rope: 360,
    });

    // Cross-check against T4 pure set-log recomputation: exact zero-drift match!
    const recomputed = recomputeDerivedStats(finalStats, allSets);
    expect(recomputed.lifetimeXP).toBe(1194);
    expect(recomputed.bossXP).toBe(500);
    expect(recomputed.lifetime_stats).toEqual({
      push: 202,
      pull: 76,
      squat: 349,
      rope: 360,
    });
  });

  it('survives a mid-week timezone shift (UTC+05:30 -> UTC-05:00) across 04:00 without dropping or duplicating days', async () => {
    // Wed 2026-12-30 06:30 UTC = 12:00 IST (UTC+05:30)
    let clockMs = Date.UTC(2026, 11, 30, 6, 30, 0);
    let offsetMin = 330;
    const storage = new MemoryStorage();
    const repo = new LocalFirstRepository(storage, null);
    const store = createTestStore({
      storage,
      repository: repo,
      getNow: () => clockMs,
      getOffset: () => offsetMin,
    });

    await store.getState().acceptConsent(false);
    await store.getState().completeCalibration(getCalibrationConfig().defaults);
    expect(store.getState().todayKey).toBe('2026-12-30');
    expect(store.getState().todayWorkout?.mode).toBe('main');

    await store.getState().logSet({
      exerciseId: 'lv8-push-ups',
      column: 'push1',
      setIndex: 0,
      logged: 25,
      target: 25,
    });

    // Fly to EST (UTC-05:00) at 2026-12-31 08:30 UTC -> 03:30 local (still Wed 2026-12-30!)
    offsetMin = -300;
    clockMs = Date.UTC(2026, 11, 31, 8, 30, 0);
    expect(dayKey(clockMs, offsetMin)).toBe('2026-12-30');
    await store.getState().checkDayRollover();
    expect(store.getState().todayKey).toBe('2026-12-30');
    expect(store.getState().todaySets).toHaveLength(1);
    expect(store.getState().stats?.bossXP).toBe(10);

    // Cross 04:00 EST -> 2026-12-31 09:01 UTC (04:01 EST) -> cleanly swaps to Thu 2026-12-31
    clockMs = Date.UTC(2026, 11, 31, 9, 1, 0);
    await store.getState().checkDayRollover();
    expect(store.getState().todayKey).toBe('2026-12-31');
    expect(store.getState().todayWorkout?.mode).toBe('ladder');
    expect(store.getState().stats?.fatigueState).toBe('none');
    expect(await repo.listSets('2026-12-30')).toHaveLength(1);
  });

  it('converges identically across two offline devices syncing in A->B and B->A orders with hasPendingWrites transitions', async () => {
    async function runTwoDeviceOfflineDay(order: 'AB' | 'BA') {
      const backend = createSharedBackend();
      const clockMs = Date.UTC(2026, 11, 28, 10, 0, 0);

      const storageA = new MemoryStorage();
      const repoA = new LocalFirstRepository(storageA, backend.adapter);
      const storeA = createTestStore({ storage: storageA, repository: repoA, getNow: () => clockMs });

      const storageB = new MemoryStorage();
      const repoB = new LocalFirstRepository(storageB, backend.adapter);
      const storeB = createTestStore({ storage: storageB, repository: repoB, getNow: () => clockMs });

      await storeA.getState().acceptConsent(false);
      const initialProfile = await storeA
        .getState()
        .completeCalibration(getCalibrationConfig().defaults);

      // Seed Device B with the same initial linked profile while offline
      await repoB.saveStats(initialProfile);
      await storeB.getState().bootstrap();

      // Offline logging on Device A: 2 full sets, untick 1
      const sA1 = await storeA.getState().logSet({
        exerciseId: 'lv8-push-ups',
        column: 'push1',
        setIndex: 0,
        logged: 25,
        target: 25,
      });
      const sA2 = await storeA.getState().logSet({
        exerciseId: 'lv8-push-ups',
        column: 'push1',
        setIndex: 1,
        logged: 25,
        target: 25,
      });
      await storeA.getState().untickSet(sA2!.id);
      expect(sA1).not.toBeNull();
      expect(storeA.getState().hasPendingWrites).toBe(true);

      // Offline logging on Device B: 1 full pull set + 1 partial squat (14/20 -> +7 XP)
      await storeB.getState().logSet({
        exerciseId: 'lv8-pull-ups',
        column: 'pull',
        setIndex: 0,
        logged: 10,
        target: 10,
      });
      await storeB.getState().logSet({
        exerciseId: 'lv8-squats',
        column: 'legs',
        setIndex: 0,
        logged: 14,
        target: 20,
      });
      expect(storeB.getState().hasPendingWrites).toBe(true);

      // Reconnect and sync in chosen order
      backend.setOnline(true);
      if (order === 'AB') {
        await repoA.syncNow();
        await repoB.syncNow();
        await repoA.syncNow();
      } else {
        await repoB.syncNow();
        await repoA.syncNow();
        await repoB.syncNow();
      }

      expect(repoA.hasPendingWrites()).toBe(false);
      expect(repoB.hasPendingWrites()).toBe(false);

      const finalA = await repoA.loadStats();
      const finalB = await repoB.loadStats();
      const setsA = await repoA.listSets();
      const setsB = await repoB.listSets();
      expect(finalA).toEqual(finalB);
      expect(setsA).toEqual(setsB);
      return { stats: finalA!, activeCount: setsA.filter((s) => !s.deleted).length };
    }

    const resAB = await runTwoDeviceOfflineDay('AB');
    const resBA = await runTwoDeviceOfflineDay('BA');

    // Identical totals regardless of sync order: +10 (push) + 10 (pull) + 7 (partial squat) = 27 XP
    expect(resAB.stats.bossXP).toBe(27);
    expect(resAB.stats.lifetimeXP).toBe(27);
    expect(resAB.stats.lifetime_stats).toEqual({
      push: 25,
      pull: 10,
      squat: 14,
      rope: 0,
    });
    expect(resAB.activeCount).toBe(3);
    expect(resAB.stats.bossXP).toBe(resBA.stats.bossXP);
    expect(resAB.stats.lifetimeXP).toBe(resBA.stats.lifetimeXP);
    expect(resAB.stats.lifetime_stats).toEqual(resBA.stats.lifetime_stats);
    expect(resAB.activeCount).toBe(resBA.activeCount);
  });

  it('recovers cleanly from app kill mid-fight (5 min -> paused, 11 min -> timedOut) and mid-ladder without duplicating sets', async () => {
    // 1. Mid-fight kill & reopen at +5 min -> Paused with exact HP & strikes
    let clockMs = Date.UTC(2026, 11, 28, 14, 0, 0);
    const fightStorage5 = new MemoryStorage();
    const fightRepo5 = new LocalFirstRepository(fightStorage5, null);
    const storeBeforeKill = createTestStore({
      storage: fightStorage5,
      repository: fightRepo5,
      getNow: () => clockMs,
    });

    await storeBeforeKill.getState().acceptConsent(false);
    const cal = await storeBeforeKill
      .getState()
      .completeCalibration(getCalibrationConfig().defaults);
    // Unlock LV 8 boss (2,500 XP + 2/2)
    await fightRepo5.saveStats({
      ...cal,
      bossXP: 2500,
      lifetimeXP: 2500,
      consecutive_limit_breaks: 2,
    });
    await storeBeforeKill.getState().bootstrap();

    await storeBeforeKill.getState().engageBoss();
    for (let i = 0; i < 5; i += 1) {
      clockMs += 1000;
      await storeBeforeKill.getState().strike('push'); // 5 x 250 = 1,250 DMG -> 5,250 HP
    }
    expect(storeBeforeKill.getState().combat?.currentHP).toBe(5250);
    expect(storeBeforeKill.getState().combat?.strikesLogged).toBe(5);

    // Clone storage snapshot before reopening at +11 min for the second branch
    const fightStorage11 = new MemoryStorage();
    for (const [k, v] of fightStorage5.map.entries()) {
      fightStorage11.map.set(k, v);
    }

    // Reopen fresh store at +5 min (300,000 ms) -> resumes as paused!
    const reopen5Ms = clockMs + 5 * 60_000;
    const reopenedRepo5 = new LocalFirstRepository(fightStorage5, null);
    const reopenedStore5 = createTestStore({
      storage: fightStorage5,
      repository: reopenedRepo5,
      getNow: () => reopen5Ms,
    });
    await reopenedStore5.getState().bootstrap();
    expect(reopenedStore5.getState().combat?.status).toBe('paused');
    expect(reopenedStore5.getState().combat?.currentHP).toBe(5250);
    expect(reopenedStore5.getState().combat?.strikesLogged).toBe(5);

    // Reopen fresh store at +11 min (660,000 ms) -> timedOut + 5% Zenkai + 80% bossXP (2,000)!
    const reopen11Ms = clockMs + 11 * 60_000;
    const reopenedRepo11 = new LocalFirstRepository(fightStorage11, null);
    const reopenedStore11 = createTestStore({
      storage: fightStorage11,
      repository: reopenedRepo11,
      getNow: () => reopen11Ms,
    });
    await reopenedStore11.getState().bootstrap();
    expect(reopenedStore11.getState().combat?.status).toBe('timedOut');
    expect(reopenedStore11.getState().stats?.zenkai_damage_buff_percent).toBe(5);
    expect(reopenedStore11.getState().stats?.bossXP).toBe(2000);
    expect(await reopenedRepo11.loadActiveFight()).toBeNull();

    // 2. Mid-ladder crash & reload -> persisted ladder sets & stopwatch survive with zero duplication
    let ladderClock = Date.UTC(2026, 11, 31, 9, 0, 0); // Thursday
    const ladderStorage = new MemoryStorage();
    const ladderRepo = new LocalFirstRepository(ladderStorage, null);
    const ladderStore1 = createTestStore({
      storage: ladderStorage,
      repository: ladderRepo,
      getNow: () => ladderClock,
    });
    await ladderStore1.getState().acceptConsent(false);
    await ladderStore1.getState().completeCalibration(getCalibrationConfig().defaults);

    const stopwatchStartMs = ladderClock;
    await ladderStorage.setItem(
      STORAGE_KEYS.ladderStopwatch,
      JSON.stringify({
        dayKey: '2026-12-31',
        tier: 2,
        startedAtMs: stopwatchStartMs,
        stoppedAtMs: null,
      })
    );

    const plan = ladderStore1.getState().todayWorkout!;
    expect(plan.mode).toBe('ladder');
    // Log first 4 rungs (12 boxes) before simulated app kill
    for (const ex of plan.exercises.slice(0, 4)) {
      for (let s = 0; s < ex.sets; s += 1) {
        ladderClock += 1000;
        await ladderStore1.getState().logSet({
          exerciseId: ex.id,
          column: ex.column,
          setIndex: s,
          logged: ex.reps!,
          target: ex.reps!,
        });
      }
    }

    // App killed & restarted 60s later
    ladderClock += 60_000;
    const ladderRepoAfter = new LocalFirstRepository(ladderStorage, null);
    const ladderStore2 = createTestStore({
      storage: ladderStorage,
      repository: ladderRepoAfter,
      getNow: () => ladderClock,
    });
    await ladderStore2.getState().bootstrap();

    expect(ladderStore2.getState().todaySets).toHaveLength(12);
    expect(ladderStore2.getState().stats?.bossXP).toBe(120);
    const savedSw = JSON.parse(
      (await ladderStorage.getItem(STORAGE_KEYS.ladderStopwatch))!
    ) as { startedAtMs: number };
    expect(savedSw.startedAtMs).toBe(stopwatchStartMs);

    // Finish remaining 2 rungs (6 boxes) + stop stopwatch
    for (const ex of plan.exercises.slice(4)) {
      for (let s = 0; s < ex.sets; s += 1) {
        ladderClock += 1000;
        await ladderStore2.getState().logSet({
          exerciseId: ex.id,
          column: ex.column,
          setIndex: s,
          logged: ex.reps!,
          target: ex.reps!,
        });
      }
    }
    const elapsedSec = Math.round((ladderClock - savedSw.startedAtMs) / 1000);
    await ladderStore2.getState().completeLadder(elapsedSec);

    expect(ladderStore2.getState().todaySets).toHaveLength(18);
    expect(ladderStore2.getState().stats?.bossXP).toBe(180);
    expect(ladderStore2.getState().stats?.thursday_ladder_pb_seconds['2']).toBe(elapsedSec);
  });
});
