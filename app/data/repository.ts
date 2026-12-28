import {
  activityXP,
  getLevel,
  getTier,
  limitBreakBonusXP,
} from '../engine';
import type {
  DayKey,
  LifetimeStats,
  SetLog,
  ThursdayLadderPBs,
  UserStats,
} from '../engine';
import {
  fromFirestoreSetLog,
  fromFirestoreUserStats,
  toFirestoreSetLog,
  toFirestoreUserStats,
} from './converters';
import {
  ALL_LOCAL_STORAGE_KEYS,
  defaultKeyValueStorage,
  STORAGE_KEYS,
  type KeyValueStorage,
} from './storage';

export interface ActiveFightSnapshot {
  readonly fightId: string;
  readonly level: number;
  readonly maxBossHP: number;
  readonly currentBossHP: number;
  readonly bossRegenPerMin: number;
  readonly assistEnabled: boolean;
  readonly zenkaiPct: number;
  readonly status: 'engaged' | 'paused' | 'won';
  readonly strikesLogged: number;
  readonly regenElapsedMs: number;
  readonly idleElapsedMs: number;
  readonly lastStrikeAtMs: number | null;
  readonly lastUndoStrikeId: string | null;
  readonly lastUndoDamage: number | null;
  readonly lastUndoExpiresAtMs: number | null;
  readonly savedAtMs: number;
}

export interface RepositorySnapshot {
  readonly stats: UserStats | null;
  readonly sets: readonly SetLog[];
  readonly hasPendingWrites: boolean;
}

export type RepositoryListener = (snapshot: RepositorySnapshot) => void;

export interface RemoteSyncAdapter {
  fetchSets(): Promise<readonly SetLog[]>;
  pushSet(set: SetLog): Promise<void>;
  fetchStats(): Promise<UserStats | null>;
  pushStats(stats: UserStats): Promise<void>;
}

export type NewSetInput = Omit<SetLog, 'id'> & { readonly id?: string };

export interface Repository {
  loadStats(): Promise<UserStats | null>;
  saveStats(stats: UserStats): Promise<void>;
  listSets(dayKey?: DayKey): Promise<SetLog[]>;
  appendSet(set: NewSetInput): Promise<SetLog>;
  updateSet(set: SetLog): Promise<SetLog>;
  removeSet(id: string, nowMs: number): Promise<SetLog | null>;
  subscribe(listener: RepositoryListener): () => void;
  hasPendingWrites(): boolean;
  syncNow(): Promise<{ readonly stats: UserStats | null; readonly sets: SetLog[] }>;
  saveActiveFight(snapshot: ActiveFightSnapshot): Promise<void>;
  loadActiveFight(): Promise<ActiveFightSnapshot | null>;
  clearActiveFight(): Promise<void>;
  reset(): Promise<void>;
}

let fallbackCounter = 0;

function generateClientUuid(): string {
  const globalCrypto = globalThis.crypto as
    | { randomUUID?: () => string; getRandomValues?: (arr: Uint8Array) => Uint8Array }
    | undefined;
  if (globalCrypto && typeof globalCrypto.randomUUID === 'function') {
    return globalCrypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (globalCrypto && typeof globalCrypto.getRandomValues === 'function') {
    globalCrypto.getRandomValues(bytes);
  } else {
    fallbackCounter += 1;
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = (fallbackCounter * 31 + i * 17) & 0xff;
    }
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function compareSetsDeterministically(a: SetLog, b: SetLog): number {
  const createdDiff = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  if (createdDiff !== 0) {
    return createdDiff;
  }
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

function choosePreferredSetVersion(a: SetLog, b: SetLog): SetLog {
  const aUpdated = Date.parse(a.updatedAt);
  const bUpdated = Date.parse(b.updatedAt);
  if (aUpdated > bUpdated) return a;
  if (bUpdated > aUpdated) return b;
  // Deterministic commutative tie-breaker when updatedAt timestamps are identical:
  // a deletion tombstone always wins over a live version so deleted sets never resurrect.
  if (a.deleted !== b.deleted) {
    return a.deleted ? a : b;
  }
  const aKey = `${a.xpAwarded}:${a.reps ?? ''}:${a.seconds ?? ''}:${a.exerciseId}`;
  const bKey = `${b.xpAwarded}:${b.reps ?? ''}:${b.seconds ?? ''}:${b.exerciseId}`;
  return aKey >= bKey ? a : b;
}

/**
 * T4: Commutative set-log union by client-generated UUID.
 * Guarantees mergeSetLogs(A, B) === mergeSetLogs(B, A) regardless of sync order.
 */
export function mergeSetLogs(
  localSets: readonly SetLog[],
  remoteSets: readonly SetLog[]
): SetLog[] {
  const byId = new Map<string, SetLog>();

  for (const item of [...localSets, ...remoteSets]) {
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, item);
    } else {
      byId.set(item.id, choosePreferredSetVersion(existing, item));
    }
  }

  return Array.from(byId.values()).sort(compareSetsDeterministically);
}

/**
 * T4: Deterministically recomputes derived UserStats fields from the merged
 * append-only set log and stored progression anchors using pure engine rules.
 */
export function recomputeDerivedStats(
  baseStats: UserStats,
  mergedSets: readonly SetLog[]
): UserStats {
  const sortedActive = mergedSets
    .filter((set) => !set.deleted)
    .sort(compareSetsDeterministically);

  const levelData = getLevel(baseStats.powerLevel);
  const dailyCap = levelData.xpCap;
  const bossHP =
    baseStats.powerLevel === 16
      ? Math.round(levelData.boss.maxHP * (1 + 0.1 * baseStats.lv16Clears))
      : levelData.boss.maxHP;
  const bossRegen = levelData.boss.regenPerMin;

  let pushReps = 0;
  let pullReps = 0;
  let squatReps = 0;
  let ropeReps = 0;
  let lastLoggedDate: DayKey | null = null;

  const epochStartMs = Date.parse(baseStats.bossEpochStartedAt);

  let lifetimeXP = 0;
  let epochEarnedXP = 0;

  // Group home sets by dayKey to compute deterministic per-day bonuses.
  const homeSetsByDay = new Map<DayKey, SetLog[]>();
  const ladderCompletions: SetLog[] = [];

  for (const set of sortedActive) {
    if (lastLoggedDate === null || set.dayKey > lastLoggedDate) {
      lastLoggedDate = set.dayKey;
    }

    if (set.reps !== null) {
      if (set.column === 'push1' || set.column === 'push2') {
        pushReps += set.reps;
      } else if (set.column === 'pull') {
        pullReps += set.reps;
      } else if (set.column === 'legs') {
        squatReps += set.reps;
      } else if (
        set.column === 'rope' ||
        (set.column === 'ladder' &&
          (set.exerciseId === 'ladder-jump-rope' ||
            set.exerciseId === 'ladder-double-unders'))
      ) {
        ropeReps += set.reps;
      }
    }

    if (set.source === 'home') {
      lifetimeXP += set.xpAwarded;
      if (Date.parse(set.createdAt) >= epochStartMs) {
        epochEarnedXP += set.xpAwarded;
      }

      const dayBucket = homeSetsByDay.get(set.dayKey);
      if (dayBucket) {
        dayBucket.push(set);
      } else {
        homeSetsByDay.set(set.dayKey, [set]);
      }

      if (set.column === 'ladder' && set.ladderElapsedSeconds !== null) {
        ladderCompletions.push(set);
      }
    }
  }

  // Deterministic warm-up (+25 XP when all 6 boxes done) and limit-break (+0.5x exercise bonus).
  for (const daySets of homeSetsByDay.values()) {
    const warmupSets = daySets.filter((s) => s.column === 'warmup');
    if (warmupSets.length >= 6) {
      const warmupBonus = activityXP('warmup', 1);
      lifetimeXP += warmupBonus;
      const lastWarmup = warmupSets[warmupSets.length - 1];
      if (lastWarmup && Date.parse(lastWarmup.createdAt) >= epochStartMs) {
        epochEarnedXP += warmupBonus;
      }
    }

    const byExercise = new Map<string, SetLog[]>();
    for (const s of daySets) {
      const list = byExercise.get(s.exerciseId);
      if (list) {
        list.push(s);
      } else {
        byExercise.set(s.exerciseId, [s]);
      }
    }

    for (const exSets of byExercise.values()) {
      const hasLimitBreak = exSets.some((s) => s.isLimitBreak);
      const hasPartial = exSets.some((s) => s.isPartial);
      if (hasLimitBreak && !hasPartial) {
        const lbBonus = limitBreakBonusXP(exSets.length);
        lifetimeXP += lbBonus;
        const lbSet = exSets.find((s) => s.isLimitBreak);
        if (lbSet && Date.parse(lbSet.createdAt) >= epochStartMs) {
          epochEarnedXP += lbBonus;
        }
      }
    }
  }

  // Recompute Thursday ladder PB per tier (and Speed Blitz +150 XP for beating prior PB).
  const pbMutable: Record<'1' | '2' | '3' | '4', number | null> = {
    '1': baseStats.thursday_ladder_pb_seconds['1'],
    '2': baseStats.thursday_ladder_pb_seconds['2'],
    '3': baseStats.thursday_ladder_pb_seconds['3'],
    '4': baseStats.thursday_ladder_pb_seconds['4'],
  };
  const tierKey = String(getTier(baseStats.powerLevel)) as '1' | '2' | '3' | '4';
  let runningTierPb: number | null = null;
  for (const comp of ladderCompletions) {
    const elapsed = comp.ladderElapsedSeconds;
    if (elapsed === null) continue;
    if (runningTierPb === null) {
      runningTierPb = elapsed;
    } else if (elapsed < runningTierPb) {
      runningTierPb = elapsed;
      const pbBonus = activityXP('ladderPb', 1);
      lifetimeXP += pbBonus;
      if (Date.parse(comp.createdAt) >= epochStartMs) {
        epochEarnedXP += pbBonus;
      }
    }
  }
  if (runningTierPb !== null) {
    const existingPb = pbMutable[tierKey];
    pbMutable[tierKey] =
      existingPb === null ? runningTierPb : Math.min(existingPb, runningTierPb);
  }

  const bossXP = Math.min(
    dailyCap,
    Math.max(0, baseStats.bossEpochBaseXP + epochEarnedXP - baseStats.fatigueXpDrained)
  );

  const lifetime_stats: LifetimeStats = {
    push: pushReps,
    pull: pullReps,
    squat: squatReps,
    rope: ropeReps,
  };
  const thursday_ladder_pb_seconds: ThursdayLadderPBs = { ...pbMutable };

  return {
    ...baseStats,
    dailyCap,
    bossHP,
    bossRegen,
    bossXP,
    lifetimeXP,
    lastLoggedDate,
    lifetime_stats,
    thursday_ladder_pb_seconds,
  };
}

export class LocalFirstRepository implements Repository {
  private readonly storage: KeyValueStorage;
  private readonly remote: RemoteSyncAdapter | null;
  private readonly listeners = new Set<RepositoryListener>();
  private cachedStats: UserStats | null = null;
  private cachedSets: SetLog[] = [];
  private pendingWriteIds = new Set<string>();
  private statsDirty = false;
  private initialized = false;

  constructor(
    storage: KeyValueStorage = defaultKeyValueStorage,
    remote: RemoteSyncAdapter | null = null
  ) {
    this.storage = storage;
    this.remote = remote;
  }

  private async ensureLoaded(): Promise<void> {
    if (this.initialized) {
      return;
    }

    const rawProfile = await this.storage.getItem(STORAGE_KEYS.localProfile);
    if (rawProfile) {
      const parsed = JSON.parse(rawProfile) as Record<string, unknown>;
      const rawStats = 'stats' in parsed ? parsed.stats : parsed;
      this.cachedStats = fromFirestoreUserStats(rawStats);
    }

    const rawSets = await this.storage.getItem(STORAGE_KEYS.localSetsCache);
    if (rawSets) {
      const parsed = JSON.parse(rawSets) as unknown[];
      this.cachedSets = parsed
        .map((item) => fromFirestoreSetLog(item))
        .sort(compareSetsDeterministically);
    }

    const rawPending = await this.storage.getItem(STORAGE_KEYS.pendingWriteIds);
    if (rawPending) {
      const parsed = JSON.parse(rawPending) as { ids?: string[]; statsDirty?: boolean };
      this.pendingWriteIds = new Set(parsed.ids ?? []);
      this.statsDirty = Boolean(parsed.statsDirty);
    }

    this.initialized = true;
  }

  private async persistLocalState(): Promise<void> {
    if (this.cachedStats) {
      const rawExisting = await this.storage.getItem(STORAGE_KEYS.localProfile);
      let localOnly = true;
      let attachedUid: string | null = null;
      if (rawExisting) {
        const parsed = JSON.parse(rawExisting) as Record<string, unknown>;
        if ('localOnly' in parsed) {
          localOnly = Boolean(parsed.localOnly);
        }
        if (typeof parsed.attachedUid === 'string') {
          attachedUid = parsed.attachedUid;
        }
      }
      await this.storage.setItem(
        STORAGE_KEYS.localProfile,
        JSON.stringify({
          stats: toFirestoreUserStats(this.cachedStats),
          localOnly,
          attachedUid,
        })
      );
    }

    await this.storage.setItem(
      STORAGE_KEYS.localSetsCache,
      JSON.stringify(this.cachedSets.map((s) => toFirestoreSetLog(s)))
    );

    await this.storage.setItem(
      STORAGE_KEYS.pendingWriteIds,
      JSON.stringify({
        ids: Array.from(this.pendingWriteIds),
        statsDirty: this.statsDirty,
      })
    );
  }

  private emit(): void {
    const snapshot: RepositorySnapshot = {
      stats: this.cachedStats,
      sets: [...this.cachedSets],
      hasPendingWrites: this.hasPendingWrites(),
    };
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  hasPendingWrites(): boolean {
    return this.pendingWriteIds.size > 0 || this.statsDirty;
  }

  async loadStats(): Promise<UserStats | null> {
    await this.ensureLoaded();
    return this.cachedStats;
  }

  async saveStats(stats: UserStats): Promise<void> {
    await this.ensureLoaded();
    const validated = fromFirestoreUserStats(stats);
    this.cachedStats = validated;
    this.statsDirty = true;
    await this.persistLocalState();
    this.emit();

    if (this.remote) {
      try {
        await this.remote.pushStats(validated);
        this.statsDirty = false;
        await this.persistLocalState();
        this.emit();
      } catch {
        // Remains queued locally; hasPendingWrites stays true until syncNow succeeds.
      }
    }
  }

  async listSets(dayKey?: DayKey): Promise<SetLog[]> {
    await this.ensureLoaded();
    if (!dayKey) {
      return [...this.cachedSets];
    }
    return this.cachedSets.filter((set) => set.dayKey === dayKey);
  }

  async appendSet(input: NewSetInput): Promise<SetLog> {
    await this.ensureLoaded();
    const setWithId: SetLog = fromFirestoreSetLog({
      ...input,
      id: input.id && input.id.length > 0 ? input.id : generateClientUuid(),
    });

    this.cachedSets = mergeSetLogs(this.cachedSets, [setWithId]);
    this.pendingWriteIds.add(setWithId.id);
    if (this.cachedStats) {
      this.cachedStats = recomputeDerivedStats(this.cachedStats, this.cachedSets);
      this.statsDirty = true;
    }
    await this.persistLocalState();
    this.emit();

    if (this.remote) {
      try {
        await this.remote.pushSet(setWithId);
        this.pendingWriteIds.delete(setWithId.id);
        if (this.cachedStats) {
          await this.remote.pushStats(this.cachedStats);
          this.statsDirty = false;
        }
        await this.persistLocalState();
        this.emit();
      } catch {
        // Offline: keep queued in pendingWriteIds so hasPendingWrites stays true.
      }
    }

    return setWithId;
  }

  async updateSet(set: SetLog): Promise<SetLog> {
    await this.ensureLoaded();
    const validated = fromFirestoreSetLog(set);
    this.cachedSets = mergeSetLogs(this.cachedSets, [validated]);
    this.pendingWriteIds.add(validated.id);
    if (this.cachedStats) {
      this.cachedStats = recomputeDerivedStats(this.cachedStats, this.cachedSets);
      this.statsDirty = true;
    }
    await this.persistLocalState();
    this.emit();

    if (this.remote) {
      try {
        await this.remote.pushSet(validated);
        this.pendingWriteIds.delete(validated.id);
        if (this.cachedStats) {
          await this.remote.pushStats(this.cachedStats);
          this.statsDirty = false;
        }
        await this.persistLocalState();
        this.emit();
      } catch {
        // Queued locally until reconnect.
      }
    }

    return validated;
  }

  /**
   * R14 / T4: Tombstones a set (`deleted: true`) rather than hard-deleting so offline
   * multi-device sync never resurrects an unticked or undone set.
   */
  async removeSet(id: string, nowMs: number): Promise<SetLog | null> {
    await this.ensureLoaded();
    const existing = this.cachedSets.find((s) => s.id === id);
    if (!existing) {
      return null;
    }
    const nextUpdatedMs = Math.max(nowMs, Date.parse(existing.updatedAt) + 1);
    const tombstoned: SetLog = {
      ...existing,
      deleted: true,
      updatedAt: new Date(nextUpdatedMs).toISOString(),
    };
    return this.updateSet(tombstoned);
  }

  subscribe(listener: RepositoryListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * T4: Pushes queued local writes, pulls remote sets, performs commutative union
   * by set id, recomputes derived fields, and clears pending flags on confirmation.
   */
  async syncNow(): Promise<{ readonly stats: UserStats | null; readonly sets: SetLog[] }> {
    await this.ensureLoaded();
    if (!this.remote) {
      return { stats: this.cachedStats, sets: [...this.cachedSets] };
    }

    // 1. Push any pending local sets
    const pendingList = Array.from(this.pendingWriteIds);
    for (const id of pendingList) {
      const localSet = this.cachedSets.find((s) => s.id === id);
      if (localSet) {
        await this.remote.pushSet(localSet);
      }
      this.pendingWriteIds.delete(id);
    }

    // 2. Pull remote sets & merge commutatively by id
    const remoteSets = await this.remote.fetchSets();
    const mergedSets = mergeSetLogs(this.cachedSets, remoteSets);
    this.cachedSets = mergedSets;

    // 3. Recompute derived stats from merged sets
    const remoteStats = await this.remote.fetchStats();
    const baseStats = this.cachedStats ?? remoteStats;
    if (baseStats) {
      const recomputed = recomputeDerivedStats(baseStats, mergedSets);
      this.cachedStats = recomputed;
      await this.remote.pushStats(recomputed);
      this.statsDirty = false;
    } else {
      this.statsDirty = false;
    }

    await this.persistLocalState();
    this.emit();
    return { stats: this.cachedStats, sets: [...this.cachedSets] };
  }

  async saveActiveFight(snapshot: ActiveFightSnapshot): Promise<void> {
    await this.storage.setItem(STORAGE_KEYS.activeFight, JSON.stringify(snapshot));
  }

  async loadActiveFight(): Promise<ActiveFightSnapshot | null> {
    const raw = await this.storage.getItem(STORAGE_KEYS.activeFight);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as ActiveFightSnapshot;
  }

  async clearActiveFight(): Promise<void> {
    await this.storage.removeItem(STORAGE_KEYS.activeFight);
  }

  async reset(): Promise<void> {
    for (const key of ALL_LOCAL_STORAGE_KEYS) {
      await this.storage.removeItem(key);
    }
    this.cachedStats = null;
    this.cachedSets = [];
    this.pendingWriteIds.clear();
    this.statsDirty = false;
    this.initialized = false;
    this.emit();
  }
}
