import * as fs from 'fs';
import * as path from 'path';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import type { SetLog, UserStats } from '../../engine';
import {
  ALL_LOCAL_STORAGE_KEYS,
  AuthService,
  ConversionError,
  fromFirestoreSetLog,
  fromFirestoreUserStats,
  LocalFirstRepository,
  mergeSetLogs,
  recomputeDerivedStats,
  STORAGE_KEYS,
  toFirestoreSetLog,
  toFirestoreUserStats,
  type ActiveFightSnapshot,
  type AuthProviderAdapter,
  type KeyValueStorage,
  type RemoteSyncAdapter,
} from '..';

class MemoryStorage implements KeyValueStorage {
  readonly store = new Map<string, string>();

  async getItem(key: string): Promise<string | null> {
    return this.store.get(key) ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
    this.store.set(key, value);
  }

  async removeItem(key: string): Promise<void> {
    this.store.delete(key);
  }
}

const EXAMPLE_A_LV8: UserStats = {
  schemaVersion: 1,
  powerLevel: 8,
  vectorLevels: { push: 8, pull: 8, legs: 8, core: 8 },
  calibratedStartingLevel: 8,
  clearedLevels: [],
  bossXP: 0,
  dailyCap: 2500,
  lifetimeXP: 0,
  bossEpochStartedAt: '2026-12-28T17:00:00.000Z',
  bossEpochBaseXP: 0,
  limitBreakEpochStartedAt: '2026-12-28T17:00:00.000Z',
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
  bossHP: 6500,
  bossRegen: 75,
  thursday_ladder_pb_seconds: { '1': null, '2': null, '3': null, '4': null },
  lifetime_stats: { push: 0, pull: 0, squat: 0, rope: 0 },
  lastRecalibratedAt: null,
  consentAcceptedAt: '2026-12-28T16:58:12.000Z',
  analyticsOptIn: false,
  settings: {
    soundEnabled: true,
    hapticsEnabled: true,
    reducedMotion: 'auto',
    combatAssist: false,
    reminderEnabled: false,
    reminderTime: null,
  },
  createdAt: '2026-12-28T17:00:00.000Z',
  updatedAt: '2026-12-28T17:00:00.000Z',
};

const EXAMPLE_B_LV16: UserStats = {
  schemaVersion: 1,
  powerLevel: 16,
  vectorLevels: { push: 16, pull: 16, legs: 16, core: 16 },
  calibratedStartingLevel: 8,
  clearedLevels: [8, 9, 10, 11, 12, 13, 14, 15, 16],
  bossXP: 12017,
  dailyCap: 15000,
  lifetimeXP: 94240,
  bossEpochStartedAt: '2026-12-27T19:40:00.000Z',
  bossEpochBaseXP: 12000,
  limitBreakEpochStartedAt: '2026-11-18T18:15:00.000Z',
  streak: 31,
  lastLoggedDate: '2026-12-28',
  fatigueState: 'none',
  fatigueXpDrained: 0,
  missedDayKeys: [],
  excusedDayKeys: ['2026-10-14'],
  restDays: ['SAT'],
  pendingRestDay: { day: 'WED', effectiveFromDayKey: '2027-01-04' },
  senzuBeans: 2,
  lastBeanStreakMilestone: 28,
  zenkai_damage_buff_percent: 10,
  consecutive_limit_breaks: 2,
  bossesDefeated: 10,
  lv16Clears: 2,
  bossHP: 30000,
  bossRegen: 300,
  thursday_ladder_pb_seconds: { '1': null, '2': 712, '3': 598, '4': 524 },
  lifetime_stats: { push: 18420, pull: 6315, squat: 14980, rope: 42600 },
  lastRecalibratedAt: null,
  consentAcceptedAt: '2026-04-02T11:20:00.000Z',
  analyticsOptIn: true,
  settings: {
    soundEnabled: true,
    hapticsEnabled: true,
    reducedMotion: 'auto',
    combatAssist: false,
    reminderEnabled: true,
    reminderTime: '18:30',
  },
  createdAt: '2026-04-02T11:24:30.000Z',
  updatedAt: '2026-12-28T07:28:41.000Z',
};

const SAMPLE_HOME_FULL: SetLog = {
  id: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
  dayKey: '2026-12-28',
  exerciseId: 'lv16-planche-push-ups',
  column: 'push1',
  setIndex: 0,
  reps: 3,
  seconds: null,
  targetReps: 3,
  targetSeconds: null,
  isPartial: false,
  isLimitBreak: false,
  xpAwarded: 10,
  source: 'home',
  distanceKm: null,
  durationMinutes: null,
  ladderElapsedSeconds: null,
  makeupForDayKey: null,
  fightId: null,
  damageDealt: null,
  createdAt: '2026-12-28T07:12:04.000Z',
  updatedAt: '2026-12-28T07:12:04.000Z',
  deleted: false,
};

const SAMPLE_HOME_PARTIAL: SetLog = {
  id: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
  dayKey: '2026-12-28',
  exerciseId: 'lv16-full-pistol-squats',
  column: 'legs',
  setIndex: 2,
  reps: 7,
  seconds: null,
  targetReps: 10,
  targetSeconds: null,
  isPartial: true,
  isLimitBreak: false,
  xpAwarded: 7,
  source: 'home',
  distanceKm: null,
  durationMinutes: null,
  ladderElapsedSeconds: null,
  makeupForDayKey: null,
  fightId: null,
  damageDealt: null,
  createdAt: '2026-12-28T07:28:41.000Z',
  updatedAt: '2026-12-28T07:28:41.000Z',
  deleted: false,
};

const SAMPLE_ARENA_STRIKE: SetLog = {
  id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
  dayKey: '2026-12-27',
  exerciseId: 'arena-pull',
  column: 'pull',
  setIndex: null,
  reps: 3,
  seconds: null,
  targetReps: 3,
  targetSeconds: null,
  isPartial: false,
  isLimitBreak: false,
  xpAwarded: 0,
  source: 'arena',
  distanceKm: null,
  durationMinutes: null,
  ladderElapsedSeconds: null,
  makeupForDayKey: null,
  fightId: 'c1a9f2d4-8e3b-4a71-b502-7d94e1f86c20',
  damageDealt: 315,
  createdAt: '2026-12-27T19:34:18.000Z',
  updatedAt: '2026-12-27T19:34:18.000Z',
  deleted: false,
};

describe('Stage 3.1 · converters, firestore.rules, and firestore.indexes.json', () => {
  it('round-trips Example A, Example B, and all 3 sample SetLogs without change', () => {
    expect(fromFirestoreUserStats(toFirestoreUserStats(EXAMPLE_A_LV8))).toEqual(
      EXAMPLE_A_LV8
    );
    expect(fromFirestoreUserStats(toFirestoreUserStats(EXAMPLE_B_LV16))).toEqual(
      EXAMPLE_B_LV16
    );
    expect(fromFirestoreSetLog(toFirestoreSetLog(SAMPLE_HOME_FULL))).toEqual(
      SAMPLE_HOME_FULL
    );
    expect(fromFirestoreSetLog(toFirestoreSetLog(SAMPLE_HOME_PARTIAL))).toEqual(
      SAMPLE_HOME_PARTIAL
    );
    expect(fromFirestoreSetLog(toFirestoreSetLog(SAMPLE_ARENA_STRIKE))).toEqual(
      SAMPLE_ARENA_STRIKE
    );

    // Accepts Firestore Timestamp-like objects ({ toDate } and { seconds, nanoseconds })
    const withTimestamps = {
      ...SAMPLE_HOME_FULL,
      createdAt: { toDate: () => new Date('2026-12-28T07:12:04.000Z') },
      updatedAt: { seconds: Math.floor(Date.parse('2026-12-28T07:12:04.000Z') / 1000), nanoseconds: 0 },
    };
    expect(fromFirestoreSetLog(withTimestamps)).toEqual(SAMPLE_HOME_FULL);
  });

  it('throws ConversionError on out-of-range or malformed documents (never silently defaults)', () => {
    expect(() =>
      fromFirestoreUserStats({ ...EXAMPLE_A_LV8, powerLevel: 0 })
    ).toThrow(ConversionError);
    expect(() =>
      fromFirestoreUserStats({ ...EXAMPLE_A_LV8, powerLevel: 17 })
    ).toThrow(ConversionError);
    expect(() =>
      fromFirestoreUserStats({ ...EXAMPLE_A_LV8, lifetimeXP: -1 })
    ).toThrow(ConversionError);
    expect(() =>
      fromFirestoreUserStats({ ...EXAMPLE_A_LV8, bossXP: 3000 })
    ).toThrow(ConversionError);
    expect(() =>
      fromFirestoreUserStats({ ...EXAMPLE_A_LV8, senzuBeans: 4 })
    ).toThrow(ConversionError);
    expect(() =>
      fromFirestoreUserStats({ ...EXAMPLE_A_LV8, zenkai_damage_buff_percent: 7 })
    ).toThrow(ConversionError);

    expect(() =>
      fromFirestoreSetLog({ ...SAMPLE_HOME_FULL, dayKey: undefined })
    ).toThrow(ConversionError);
    expect(() =>
      fromFirestoreSetLog({ ...SAMPLE_HOME_FULL, dayKey: '28-12-2026' })
    ).toThrow(ConversionError);
    expect(() =>
      fromFirestoreSetLog({ ...SAMPLE_HOME_FULL, source: 'cheat' })
    ).toThrow(ConversionError);
    expect(() =>
      fromFirestoreSetLog({ ...SAMPLE_HOME_FULL, xpAwarded: -5 })
    ).toThrow(ConversionError);
    expect(() =>
      fromFirestoreSetLog({ ...SAMPLE_HOME_FULL, isPartial: true, isLimitBreak: true })
    ).toThrow(ConversionError);
  });

  it('verifies firebase/firestore.rules and firebase/firestore.indexes.json cover Stage 3.1', () => {
    const repoRoot = path.resolve(__dirname, '..', '..', '..');
    const rulesPath = path.join(repoRoot, 'firebase', 'firestore.rules');
    const indexesPath = path.join(repoRoot, 'firebase', 'firestore.indexes.json');

    const rules = fs.readFileSync(rulesPath, 'utf8');
    expect(rules).toContain("rules_version = '2';");
    expect(rules).toContain('request.auth != null && request.auth.uid == uid');
    expect(rules).toContain('value >= 1 && value <= 16');
    expect(rules).toContain('d.bossXP >= 0 && d.bossXP <= d.dailyCap');
    expect(rules).toContain('d.lifetimeXP >= 0');
    expect(rules).toContain('d.senzuBeans >= 0 && d.senzuBeans <= 3');
    expect(rules).toContain('d.zenkai_damage_buff_percent <= 25');
    expect(rules).toContain('d.zenkai_damage_buff_percent % 5 == 0');
    expect(rules).toContain('d.consecutive_limit_breaks <= 2');
    expect(rules).toContain("value.matches('^\\\\d{4}-\\\\d{2}-\\\\d{2}$')");
    expect(rules).toContain("d.source in ['home', 'arena', 'makeup']");
    expect(rules).toContain('request.resource.data.dayKey == resource.data.dayKey');
    expect(rules).toContain('match /{document=**}');
    expect(rules).toContain('allow read, write: if false;');

    const indexesJson = JSON.parse(fs.readFileSync(indexesPath, 'utf8')) as {
      indexes: Array<{
        collectionGroup: string;
        queryScope: string;
        fields: Array<{ fieldPath: string; order: string }>;
      }>;
    };
    expect(indexesJson.indexes).toHaveLength(6);
    for (const idx of indexesJson.indexes) {
      expect(idx.collectionGroup).toBe('sets');
      expect(idx.queryScope).toBe('COLLECTION');
    }
    expect(indexesJson.indexes[0]?.fields.map((f) => f.fieldPath)).toEqual([
      'deleted',
      'dayKey',
      'createdAt',
    ]);
    expect(indexesJson.indexes[4]?.fields.map((f) => f.fieldPath)).toEqual([
      'deleted',
      'source',
      'fightId',
      'createdAt',
    ]);
    expect(indexesJson.indexes[5]?.fields.map((f) => f.fieldPath)).toEqual([
      'deleted',
      'source',
      'makeupForDayKey',
      'createdAt',
    ]);
  });
});

describe('Stage 3.2 · AuthService offline bootstrap, link conflict, and account deletion', () => {
  function createFakeAuthAdapter(options: {
    online?: boolean;
    anonUid?: string;
    existingRemoteUid?: string | null;
    remoteProfiles?: Map<string, UserStats>;
  }): {
    adapter: AuthProviderAdapter;
    remoteProfiles: Map<string, UserStats>;
    deletedUids: string[];
    setOnline: (online: boolean) => void;
  } {
    let online = options.online ?? true;
    let currentUid: string | null = null;
    const remoteProfiles = options.remoteProfiles ?? new Map<string, UserStats>();
    const deletedUids: string[] = [];

    const adapter: AuthProviderAdapter = {
      async getCurrentUid() {
        return currentUid;
      },
      async signInAnonymously() {
        if (!online) {
          throw new Error('Network offline');
        }
        currentUid = options.anonUid ?? 'anon_uid_1';
        return { uid: currentUid };
      },
      async linkWithProvider() {
        if (!online) {
          throw new Error('Network offline');
        }
        if (options.existingRemoteUid) {
          currentUid = options.existingRemoteUid;
          return { uid: currentUid, existingRemoteUid: options.existingRemoteUid };
        }
        currentUid = currentUid ?? 'linked_uid_1';
        return { uid: currentUid, existingRemoteUid: null };
      },
      async fetchRemoteProfile(uid) {
        return remoteProfiles.get(uid) ?? null;
      },
      async writeRemoteProfile(uid, stats) {
        remoteProfiles.set(uid, stats);
      },
      async deleteRemoteUserData(uid) {
        remoteProfiles.delete(uid);
      },
      async deleteAuthAccount(uid) {
        deletedUids.push(uid);
        if (currentUid === uid) {
          currentUid = null;
        }
      },
    };

    return {
      adapter,
      remoteProfiles,
      deletedUids,
      setOnline: (value: boolean) => {
        online = value;
      },
    };
  }

  it('supports offline first launch then attaches UID when going online (R20)', async () => {
    const storage = new MemoryStorage();
    const fake = createFakeAuthAdapter({ online: false, anonUid: 'anon_online_42' });
    const auth = new AuthService(fake.adapter, storage);

    // Offline bootstrap creates local-only profile without failing
    const offline = await auth.bootstrapProfile(
      Date.parse('2026-12-28T17:00:00.000Z'),
      () => EXAMPLE_A_LV8
    );
    expect(offline.localOnly).toBe(true);
    expect(offline.uid).toBeNull();
    expect(offline.stats.powerLevel).toBe(8);
    expect(fake.remoteProfiles.size).toBe(0);

    // Device comes online -> attaches UID and preserves local profile
    fake.setOnline(true);
    const attached = await auth.bootstrapProfile(Date.parse('2026-12-28T17:05:00.000Z'));
    expect(attached.localOnly).toBe(false);
    expect(attached.uid).toBe('anon_online_42');
    expect(fake.remoteProfiles.get('anon_online_42')).toEqual(EXAMPLE_A_LV8);
  });

  it('links without conflict and prompts conflict resolver without auto-merging (R19)', async () => {
    // Case 1: no existing remote conflict
    const storage1 = new MemoryStorage();
    const fake1 = createFakeAuthAdapter({ online: true, anonUid: 'anon_1' });
    const auth1 = new AuthService(fake1.adapter, storage1);
    await auth1.bootstrapProfile(Date.parse('2026-12-28T17:00:00.000Z'), () => EXAMPLE_A_LV8);

    const noConflict = await auth1.linkAccount('google', async () => {
      throw new Error('Should not be called when there is no conflict');
    });
    expect(noConflict.resolution).toBe('no_conflict');
    expect(noConflict.stats).toEqual(EXAMPLE_A_LV8);

    // Case 2: remote account already has LV 16 profile -> user picks use_remote
    const storage2 = new MemoryStorage();
    const remoteProfiles = new Map<string, UserStats>([['google_vet_uid', EXAMPLE_B_LV16]]);
    const fake2 = createFakeAuthAdapter({
      online: true,
      anonUid: 'anon_2',
      existingRemoteUid: 'google_vet_uid',
      remoteProfiles,
    });
    const auth2 = new AuthService(fake2.adapter, storage2);
    await auth2.bootstrapProfile(Date.parse('2026-12-28T17:00:00.000Z'), () => EXAMPLE_A_LV8);

    let seenSummaries: { localLevel: number; remoteLevel: number; remoteXP: number } | null =
      null;
    const pickedRemote = await auth2.linkAccount('google', async (ctx) => {
      seenSummaries = {
        localLevel: ctx.localSummary.powerLevel,
        remoteLevel: ctx.remoteSummary.powerLevel,
        remoteXP: ctx.remoteSummary.lifetimeXP,
      };
      return 'use_remote';
    });
    expect(seenSummaries).toEqual({
      localLevel: 8,
      remoteLevel: 16,
      remoteXP: 94240,
    });
    expect(pickedRemote.resolution).toBe('use_remote');
    expect(pickedRemote.stats.powerLevel).toBe(16);

    // Case 3: user picks keep_local -> overwrites remote with local profile (never merges)
    const storage3 = new MemoryStorage();
    const remoteProfiles3 = new Map<string, UserStats>([['apple_uid', EXAMPLE_B_LV16]]);
    const fake3 = createFakeAuthAdapter({
      online: true,
      anonUid: 'anon_3',
      existingRemoteUid: 'apple_uid',
      remoteProfiles: remoteProfiles3,
    });
    const auth3 = new AuthService(fake3.adapter, storage3);
    await auth3.bootstrapProfile(Date.parse('2026-12-28T17:00:00.000Z'), () => EXAMPLE_A_LV8);

    const pickedLocal = await auth3.linkAccount('apple', async () => 'keep_local');
    expect(pickedLocal.resolution).toBe('keep_local');
    expect(pickedLocal.stats.powerLevel).toBe(8);
    expect(remoteProfiles3.get('apple_uid')?.powerLevel).toBe(8);
  });

  it('deletes remote data, auth account, and every local storage key (R19)', async () => {
    const storage = new MemoryStorage();
    for (const key of ALL_LOCAL_STORAGE_KEYS) {
      await storage.setItem(key, 'populated');
    }
    const fake = createFakeAuthAdapter({ online: true, anonUid: 'uid_to_delete' });
    const auth = new AuthService(fake.adapter, storage);
    await storage.removeItem(STORAGE_KEYS.localProfile);
    await auth.bootstrapProfile(Date.parse('2026-12-28T17:00:00.000Z'), () => EXAMPLE_A_LV8);
    await storage.setItem(STORAGE_KEYS.onboardingComplete, 'true');

    const result = await auth.deleteAccount();
    expect(result).toEqual({ deleted: true, resetToFirstRun: true });
    expect(fake.remoteProfiles.has('uid_to_delete')).toBe(false);
    expect(fake.deletedUids).toEqual(['uid_to_delete']);
    for (const key of ALL_LOCAL_STORAGE_KEYS) {
      expect(await storage.getItem(key)).toBeNull();
    }
  });
});

describe('Stage 3.3 · LocalFirstRepository, T4 merge commutativity, and mid-fight recovery', () => {
  function createSharedFakeBackend() {
    let remoteOnline = false;
    let remoteStats: UserStats | null = null;
    const remoteSets = new Map<string, SetLog>();

    const adapter: RemoteSyncAdapter = {
      async fetchSets() {
        if (!remoteOnline) throw new Error('Offline');
        return Array.from(remoteSets.values());
      },
      async pushSet(set) {
        if (!remoteOnline) throw new Error('Offline');
        const existing = remoteSets.get(set.id);
        if (!existing) {
          remoteSets.set(set.id, set);
        } else {
          const merged = mergeSetLogs([existing], [set]);
          const winner = merged[0];
          if (winner) {
            remoteSets.set(winner.id, winner);
          }
        }
      },
      async fetchStats() {
        if (!remoteOnline) throw new Error('Offline');
        return remoteStats;
      },
      async pushStats(stats) {
        if (!remoteOnline) throw new Error('Offline');
        remoteStats = stats;
      },
    };

    return {
      adapter,
      setOnline: (value: boolean) => {
        remoteOnline = value;
      },
      getRemoteSets: () => Array.from(remoteSets.values()),
    };
  }

  it('tracks hasPendingWrites from offline write until syncNow confirms', async () => {
    const storage = new MemoryStorage();
    const backend = createSharedFakeBackend();
    const repo = new LocalFirstRepository(storage, backend.adapter);

    await repo.saveStats(EXAMPLE_A_LV8);
    expect(repo.hasPendingWrites()).toBe(true);

    const added = await repo.appendSet({
      dayKey: '2026-12-28',
      exerciseId: 'lv8-push-ups',
      column: 'push1',
      setIndex: 0,
      reps: 25,
      seconds: null,
      targetReps: 25,
      targetSeconds: null,
      isPartial: false,
      isLimitBreak: false,
      xpAwarded: 10,
      source: 'home',
      distanceKm: null,
      durationMinutes: null,
      ladderElapsedSeconds: null,
      makeupForDayKey: null,
      fightId: null,
      damageDealt: null,
      createdAt: '2026-12-28T17:10:00.000Z',
      updatedAt: '2026-12-28T17:10:00.000Z',
      deleted: false,
    });
    expect(added.id.length).toBeGreaterThan(10);
    expect(repo.hasPendingWrites()).toBe(true);
    expect((await repo.loadStats())?.bossXP).toBe(10);

    // Go online and sync -> clears hasPendingWrites
    backend.setOnline(true);
    const synced = await repo.syncNow();
    expect(repo.hasPendingWrites()).toBe(false);
    expect(synced.stats?.bossXP).toBe(10);
    expect(synced.stats?.lifetime_stats.push).toBe(25);
  });

  it('produces identical stats and sets across two offline clients in BOTH sync orders (A->B === B->A)', async () => {
    async function runScenario(syncOrder: 'AB' | 'BA') {
      const backend = createSharedFakeBackend();
      const repoA = new LocalFirstRepository(new MemoryStorage(), backend.adapter);
      const repoB = new LocalFirstRepository(new MemoryStorage(), backend.adapter);

      await repoA.saveStats(EXAMPLE_A_LV8);
      await repoB.saveStats(EXAMPLE_A_LV8);

      // Phone A logs 2 home sets (one later tombstoned) + 1 Arena strike while offline
      await repoA.appendSet({
        id: '11111111-1111-4111-8111-111111111111',
        dayKey: '2026-12-28',
        exerciseId: 'lv8-push-ups',
        column: 'push1',
        setIndex: 0,
        reps: 25,
        seconds: null,
        targetReps: 25,
        targetSeconds: null,
        isPartial: false,
        isLimitBreak: false,
        xpAwarded: 10,
        source: 'home',
        distanceKm: null,
        durationMinutes: null,
        ladderElapsedSeconds: null,
        makeupForDayKey: null,
        fightId: null,
        damageDealt: null,
        createdAt: '2026-12-28T17:05:00.000Z',
        updatedAt: '2026-12-28T17:05:00.000Z',
        deleted: false,
      });
      await repoA.appendSet({
        id: '22222222-2222-4222-8222-222222222222',
        dayKey: '2026-12-28',
        exerciseId: 'lv8-push-ups',
        column: 'push1',
        setIndex: 1,
        reps: 25,
        seconds: null,
        targetReps: 25,
        targetSeconds: null,
        isPartial: false,
        isLimitBreak: false,
        xpAwarded: 10,
        source: 'home',
        distanceKm: null,
        durationMinutes: null,
        ladderElapsedSeconds: null,
        makeupForDayKey: null,
        fightId: null,
        damageDealt: null,
        createdAt: '2026-12-28T17:06:00.000Z',
        updatedAt: '2026-12-28T17:06:00.000Z',
        deleted: false,
      });
      await repoA.removeSet(
        '22222222-2222-4222-8222-222222222222',
        Date.parse('2026-12-28T17:07:00.000Z')
      );
      await repoA.appendSet({
        id: '33333333-3333-4333-8333-333333333333',
        dayKey: '2026-12-28',
        exerciseId: 'arena-pull',
        column: 'pull',
        setIndex: null,
        reps: 5,
        seconds: null,
        targetReps: 5,
        targetSeconds: null,
        isPartial: false,
        isLimitBreak: false,
        xpAwarded: 0,
        source: 'arena',
        distanceKm: null,
        durationMinutes: null,
        ladderElapsedSeconds: null,
        makeupForDayKey: null,
        fightId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        damageDealt: 125,
        createdAt: '2026-12-28T17:08:00.000Z',
        updatedAt: '2026-12-28T17:08:00.000Z',
        deleted: false,
      });

      // Phone B logs a partial squat set offline on the same day
      await repoB.appendSet({
        id: '44444444-4444-4444-8444-444444444444',
        dayKey: '2026-12-28',
        exerciseId: 'lv8-squats',
        column: 'legs',
        setIndex: 0,
        reps: 14,
        seconds: null,
        targetReps: 20,
        targetSeconds: null,
        isPartial: true,
        isLimitBreak: false,
        xpAwarded: 7,
        source: 'home',
        distanceKm: null,
        durationMinutes: null,
        ladderElapsedSeconds: null,
        makeupForDayKey: null,
        fightId: null,
        damageDealt: null,
        createdAt: '2026-12-28T17:09:00.000Z',
        updatedAt: '2026-12-28T17:09:00.000Z',
        deleted: false,
      });

      backend.setOnline(true);
      if (syncOrder === 'AB') {
        await repoA.syncNow();
        await repoB.syncNow();
        await repoA.syncNow();
      } else {
        await repoB.syncNow();
        await repoA.syncNow();
        await repoB.syncNow();
      }

      return {
        statsA: await repoA.loadStats(),
        statsB: await repoB.loadStats(),
        setsA: await repoA.listSets(),
        setsB: await repoB.listSets(),
      };
    }

    const orderAB = await runScenario('AB');
    const orderBA = await runScenario('BA');

    // Both devices converge to identical state within each order AND across both orders!
    expect(orderAB.statsA).toEqual(orderAB.statsB);
    expect(orderAB.setsA).toEqual(orderAB.setsB);
    expect(orderAB.statsA).toEqual(orderBA.statsA);
    expect(orderAB.setsA).toEqual(orderBA.setsA);

    // Exact expected derived numbers: +10 (push) + 7 (partial squat), tombstoned push excluded
    expect(orderAB.statsA?.bossXP).toBe(17);
    expect(orderAB.statsA?.lifetimeXP).toBe(17);
    expect(orderAB.statsA?.lifetime_stats).toEqual({
      push: 25,
      pull: 5,
      squat: 14,
      rope: 0,
    });
    expect(orderAB.setsA.find((s) => s.id.startsWith('2222'))?.deleted).toBe(true);
  });

  it('persists and restores mid-fight crash-recovery snapshot across app restart (R13)', async () => {
    const sharedStorage = new MemoryStorage();
    const repoBeforeKill = new LocalFirstRepository(sharedStorage, null);

    const snapshot: ActiveFightSnapshot = {
      fightId: 'fight-uuid-1234',
      level: 8,
      maxBossHP: 6500,
      currentBossHP: 5250,
      bossRegenPerMin: 75,
      assistEnabled: false,
      zenkaiPct: 10,
      status: 'engaged',
      strikesLogged: 5,
      regenElapsedMs: 24_000,
      idleElapsedMs: 3_000,
      lastStrikeAtMs: 1_700_000_000_000,
      lastUndoStrikeId: 'strike-5',
      lastUndoDamage: 275,
      lastUndoExpiresAtMs: 1_700_000_005_000,
      savedAtMs: 1_700_000_000_000,
    };

    await repoBeforeKill.saveActiveFight(snapshot);

    // Simulate process kill & fresh repository instance
    const repoAfterRestart = new LocalFirstRepository(sharedStorage, null);
    expect(await repoAfterRestart.loadActiveFight()).toEqual(snapshot);

    await repoAfterRestart.clearActiveFight();
    expect(await repoAfterRestart.loadActiveFight()).toBeNull();
  });

  it('recomputeDerivedStats handles Example B epoch base + sample sets cleanly', () => {
    const recomputed = recomputeDerivedStats(EXAMPLE_B_LV16, [
      SAMPLE_HOME_FULL,
      SAMPLE_HOME_PARTIAL,
      SAMPLE_ARENA_STRIKE,
    ]);
    expect(recomputed.bossXP).toBe(12017); // 12000 base + 10 + 7
    expect(recomputed.bossHP).toBe(30000);
    expect(recomputed.lifetime_stats).toEqual({
      push: 3,
      pull: 3,
      squat: 7,
      rope: 0,
    });
  });
});
