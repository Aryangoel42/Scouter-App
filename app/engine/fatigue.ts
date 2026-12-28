import { weekdayOf } from './calendar';
import type { DayKey, UserStats, Weekday } from './types';

const MS_PER_DAY = 86_400_000;
const MAX_DRAIN_DAYS = 3;
const DRAIN_RATE_PER_DAY = 0.05;
const STREAK_PER_BEAN = 14;
const MAX_SENZU_BEANS = 3;
const MAX_STREAK_LOOKBACK_DAYS = 3650;

export type FatigueClearMethod = 'cardio' | 'makeup';

function parseDayKeyUtcMs(key: DayKey): number {
  weekdayOf(key);
  const parts = key.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  return Date.UTC(year, month - 1, day);
}

function formatUtcMsToDayKey(utcMs: number): DayKey {
  const date = new Date(utcMs);
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(key: DayKey, deltaDays: number): DayKey {
  const baseMs = parseDayKeyUtcMs(key);
  return formatUtcMsToDayKey(baseMs + deltaDays * MS_PER_DAY);
}

export function diffDays(fromKey: DayKey, toKey: DayKey): number {
  return Math.round((parseDayKeyUtcMs(toKey) - parseDayKeyUtcMs(fromKey)) / MS_PER_DAY);
}

function getActiveRestDay(stats: UserStats, key: DayKey, overrideRestDay?: Weekday): Weekday {
  if (overrideRestDay) {
    return overrideRestDay;
  }
  if (stats.pendingRestDay !== null && key >= stats.pendingRestDay.effectiveFromDayKey) {
    return stats.pendingRestDay.day;
  }
  return stats.restDays[0] ?? 'SAT';
}

function applyDrainDays(
  initialBossXP: number,
  initialDrained: number,
  drainDayCount: number
): { bossXP: number; fatigueXpDrained: number } {
  let bossXP = initialBossXP;
  let fatigueXpDrained = initialDrained;
  for (let i = 0; i < drainDayCount; i += 1) {
    const drain = Math.round(bossXP * DRAIN_RATE_PER_DAY);
    bossXP = Math.max(0, bossXP - drain);
    fatigueXpDrained += drain;
  }
  return { bossXP, fatigueXpDrained };
}

function latestDayKey(candidates: readonly (DayKey | null | undefined)[]): DayKey | null {
  let latest: DayKey | null = null;
  for (const key of candidates) {
    if (key && (latest === null || key > latest)) {
      latest = key;
    }
  }
  return latest;
}

function dedupeSorted(keys: readonly DayKey[]): DayKey[] {
  return Array.from(new Set(keys)).sort();
}

export function evaluateDays(
  stats: UserStats,
  completedDayKeys: readonly DayKey[],
  todayKey: DayKey,
  restDay?: Weekday
): UserStats {
  weekdayOf(todayKey);

  const promotedPending =
    stats.pendingRestDay !== null && todayKey >= stats.pendingRestDay.effectiveFromDayKey;
  const nextRestDays: readonly Weekday[] = promotedPending && stats.pendingRestDay
    ? [stats.pendingRestDay.day]
    : stats.restDays;
  const nextPendingRestDay = promotedPending ? null : stats.pendingRestDay;

  const completedSet = new Set<DayKey>(completedDayKeys);
  const excusedSet = new Set<DayKey>(stats.excusedDayKeys);

  const isRestDay = (key: DayKey): boolean =>
    weekdayOf(key) === getActiveRestDay(stats, key, restDay);

  // 1. Compute consecutive streak (completed or excused days; rest days bridge without breaking).
  let streak = 0;
  let pendingRestCount = 0;
  const startKey =
    completedSet.has(todayKey) || excusedSet.has(todayKey) ? todayKey : addDays(todayKey, -1);

  for (let offset = 0; offset < MAX_STREAK_LOOKBACK_DAYS; offset += 1) {
    const cursor = addDays(startKey, -offset);
    if (completedSet.has(cursor) || excusedSet.has(cursor)) {
      streak += 1 + pendingRestCount;
      pendingRestCount = 0;
    } else if (isRestDay(cursor)) {
      pendingRestCount += 1;
    } else {
      break;
    }
  }

  // 2. Award +1 Senzu Bean per 14-day streak milestone (max 3 held).
  let senzuBeans = stats.senzuBeans;
  let lastBeanStreakMilestone = stats.lastBeanStreakMilestone;
  if (streak === 0) {
    lastBeanStreakMilestone = 0;
  } else {
    const currentMilestone = Math.floor(streak / STREAK_PER_BEAN) * STREAK_PER_BEAN;
    if (currentMilestone > lastBeanStreakMilestone) {
      const beansEarned = Math.floor(
        (currentMilestone - lastBeanStreakMilestone) / STREAK_PER_BEAN
      );
      senzuBeans = Math.min(MAX_SENZU_BEANS, senzuBeans + beansEarned);
      lastBeanStreakMilestone = currentMilestone;
    }
  }

  // 3. Find unexcused missed training days strictly between last active date and todayKey.
  const anchor = latestDayKey([
    stats.lastLoggedDate,
    ...completedDayKeys,
    ...stats.excusedDayKeys,
  ]);

  const missed: DayKey[] = [];
  if (anchor !== null && diffDays(anchor, todayKey) > 1) {
    const gapDays = diffDays(anchor, todayKey);
    for (let step = 1; step < gapDays; step += 1) {
      const cursor = addDays(anchor, step);
      if (!completedSet.has(cursor) && !excusedSet.has(cursor) && !isRestDay(cursor)) {
        missed.push(cursor);
      }
    }
  }

  const nextLastLoggedDate = latestDayKey([stats.lastLoggedDate, ...completedDayKeys]);

  if (missed.length === 0) {
    return {
      ...stats,
      restDays: nextRestDays,
      pendingRestDay: nextPendingRestDay,
      streak,
      lastLoggedDate: nextLastLoggedDate,
      senzuBeans,
      lastBeanStreakMilestone,
      missedDayKeys: [],
      fatigueState: stats.fatigueState === 'cleared' ? 'cleared' : 'none',
    };
  }

  // Already fatigued: only drain additional days up to the 3-day cap.
  if (stats.fatigueState === 'fatigued') {
    const prevCounted = Math.min(MAX_DRAIN_DAYS, stats.missedDayKeys.length);
    const nextCounted = Math.min(MAX_DRAIN_DAYS, missed.length);
    const additionalDrainDays = Math.max(0, nextCounted - prevCounted);
    const drained = applyDrainDays(stats.bossXP, stats.fatigueXpDrained, additionalDrainDays);
    return {
      ...stats,
      restDays: nextRestDays,
      pendingRestDay: nextPendingRestDay,
      streak,
      lastLoggedDate: nextLastLoggedDate,
      senzuBeans,
      lastBeanStreakMilestone,
      bossXP: drained.bossXP,
      fatigueXpDrained: drained.fatigueXpDrained,
      missedDayKeys: missed,
      fatigueState: 'fatigued',
    };
  }

  // R6: Offer a Senzu Bean on open before fatigue drains XP.
  if (senzuBeans > 0) {
    return {
      ...stats,
      restDays: nextRestDays,
      pendingRestDay: nextPendingRestDay,
      streak,
      lastLoggedDate: nextLastLoggedDate,
      senzuBeans,
      lastBeanStreakMilestone,
      missedDayKeys: missed,
      fatigueState: 'bean_offered',
    };
  }

  // No Senzu Beans held: apply fatigue and drain 5% per missed day (max 3 days).
  const drainDays = Math.min(MAX_DRAIN_DAYS, missed.length);
  const drained = applyDrainDays(stats.bossXP, stats.fatigueXpDrained, drainDays);
  return {
    ...stats,
    restDays: nextRestDays,
    pendingRestDay: nextPendingRestDay,
    streak,
    lastLoggedDate: nextLastLoggedDate,
    senzuBeans,
    lastBeanStreakMilestone,
    bossXP: drained.bossXP,
    fatigueXpDrained: drained.fatigueXpDrained,
    missedDayKeys: missed,
    fatigueState: 'fatigued',
  };
}

export function useBean(stats: UserStats, excusedDayKey?: DayKey): UserStats {
  if (stats.senzuBeans <= 0) {
    return stats;
  }
  const targetDay = excusedDayKey ?? stats.missedDayKeys[0];
  if (!targetDay) {
    return stats;
  }
  weekdayOf(targetDay);

  const nextBeans = stats.senzuBeans - 1;
  const nextExcused = dedupeSorted([...stats.excusedDayKeys, targetDay]);
  const remainingMissed = stats.missedDayKeys.filter((key) => key !== targetDay);

  if (remainingMissed.length === 0) {
    return {
      ...stats,
      senzuBeans: nextBeans,
      excusedDayKeys: nextExcused,
      missedDayKeys: [],
      fatigueState: 'none',
    };
  }

  if (nextBeans > 0) {
    return {
      ...stats,
      senzuBeans: nextBeans,
      excusedDayKeys: nextExcused,
      missedDayKeys: remainingMissed,
      fatigueState: 'bean_offered',
    };
  }

  const drainDays = Math.min(MAX_DRAIN_DAYS, remainingMissed.length);
  const drained = applyDrainDays(stats.bossXP, stats.fatigueXpDrained, drainDays);
  return {
    ...stats,
    senzuBeans: nextBeans,
    excusedDayKeys: nextExcused,
    missedDayKeys: remainingMissed,
    bossXP: drained.bossXP,
    fatigueXpDrained: drained.fatigueXpDrained,
    fatigueState: 'fatigued',
  };
}

export function declineBean(stats: UserStats): UserStats {
  if (stats.fatigueState !== 'bean_offered') {
    return stats;
  }
  const drainDays = Math.min(MAX_DRAIN_DAYS, stats.missedDayKeys.length);
  const drained = applyDrainDays(stats.bossXP, stats.fatigueXpDrained, drainDays);
  return {
    ...stats,
    bossXP: drained.bossXP,
    fatigueXpDrained: drained.fatigueXpDrained,
    fatigueState: 'fatigued',
  };
}

export function clearFatigue(stats: UserStats, method: FatigueClearMethod): UserStats {
  if (method !== 'cardio' && method !== 'makeup') {
    throw new RangeError(`Invalid fatigue clear method "${String(method)}".`);
  }
  if (stats.fatigueState !== 'fatigued' && stats.fatigueState !== 'bean_offered') {
    return stats;
  }
  // Restores XP earning without restoring previously drained bossXP (Stage 2.5).
  return {
    ...stats,
    fatigueState: 'cleared',
    missedDayKeys: [],
  };
}

export function acknowledgeFatigueCleared(stats: UserStats): UserStats {
  if (stats.fatigueState !== 'cleared') {
    return stats;
  }
  return {
    ...stats,
    fatigueState: 'none',
  };
}
