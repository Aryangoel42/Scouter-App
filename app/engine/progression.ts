import { getLevel } from './content';
import type { UserStats, VectorLevels } from './types';

export const RECALIBRATION_COOLDOWN_DAYS = 30;
const MS_PER_DAY = 86_400_000;

export interface RecalibrationEligibility {
  readonly allowed: boolean;
  readonly daysRemaining: number;
}

export function applyVictory(stats: UserStats, nowIso?: string): UserStats {
  const atMaxLevel = stats.powerLevel >= 16;
  const nextLevel = atMaxLevel ? 16 : stats.powerLevel + 1;
  const nextLv16Clears = atMaxLevel ? stats.lv16Clears + 1 : stats.lv16Clears;
  const nextLevelData = getLevel(nextLevel);

  const nextVectorLevels: VectorLevels = {
    push: Math.min(16, stats.vectorLevels.push + 1),
    pull: Math.min(16, stats.vectorLevels.pull + 1),
    legs: Math.min(16, stats.vectorLevels.legs + 1),
    core: Math.min(16, stats.vectorLevels.core + 1),
  };

  const nextBossHP =
    nextLevel === 16
      ? Math.round(nextLevelData.boss.maxHP * (1 + 0.1 * nextLv16Clears))
      : nextLevelData.boss.maxHP;

  const clearedSet = new Set<number>(stats.clearedLevels);
  clearedSet.add(stats.powerLevel);
  const nextClearedLevels = Array.from(clearedSet).sort((a, b) => a - b);

  return {
    ...stats,
    powerLevel: nextLevel,
    vectorLevels: nextVectorLevels,
    clearedLevels: nextClearedLevels,
    bossXP: 0,
    dailyCap: nextLevelData.xpCap,
    bossEpochBaseXP: 0,
    bossEpochStartedAt: nowIso ?? stats.bossEpochStartedAt,
    limitBreakEpochStartedAt: nowIso ?? stats.limitBreakEpochStartedAt,
    fatigueXpDrained: 0,
    zenkai_damage_buff_percent: 0,
    consecutive_limit_breaks: 0,
    bossesDefeated: stats.bossesDefeated + 1,
    lv16Clears: nextLv16Clears,
    bossHP: nextBossHP,
    bossRegen: nextLevelData.boss.regenPerMin,
    updatedAt: nowIso ?? stats.updatedAt,
  };
}

export function canRecalibrate(
  stats: UserStats,
  nowMs: number
): RecalibrationEligibility {
  if (!Number.isFinite(nowMs)) {
    throw new RangeError('nowMs must be a finite epoch millisecond timestamp.');
  }
  if (stats.lastRecalibratedAt === null) {
    return { allowed: true, daysRemaining: 0 };
  }
  const lastMs = Date.parse(stats.lastRecalibratedAt);
  if (!Number.isFinite(lastMs)) {
    throw new RangeError(`Invalid lastRecalibratedAt timestamp "${stats.lastRecalibratedAt}".`);
  }
  const cooldownMs = RECALIBRATION_COOLDOWN_DAYS * MS_PER_DAY;
  const elapsedMs = nowMs - lastMs;
  if (elapsedMs >= cooldownMs) {
    return { allowed: true, daysRemaining: 0 };
  }
  const remainingMs = cooldownMs - elapsedMs;
  return {
    allowed: false,
    daysRemaining: Math.ceil(remainingMs / MS_PER_DAY),
  };
}

export function applyRecalibration(
  stats: UserStats,
  newLevel: number,
  newVectorLevels: VectorLevels,
  nowMs: number
): UserStats {
  const levelData = getLevel(newLevel);
  if (newLevel > stats.powerLevel) {
    throw new RangeError(
      `Recalibration can only lower or maintain powerLevel (current ${stats.powerLevel}, requested ${newLevel}).`
    );
  }
  const eligibility = canRecalibrate(stats, nowMs);
  if (!eligibility.allowed) {
    throw new Error(
      `Recalibration is on cooldown (${eligibility.daysRemaining} days remaining).`
    );
  }

  const nowIso = new Date(nowMs).toISOString();
  const nextBossHP =
    newLevel === 16
      ? Math.round(levelData.boss.maxHP * (1 + 0.1 * stats.lv16Clears))
      : levelData.boss.maxHP;

  return {
    ...stats,
    powerLevel: newLevel,
    vectorLevels: {
      push: newVectorLevels.push,
      pull: newVectorLevels.pull,
      legs: newVectorLevels.legs,
      core: newVectorLevels.core,
    },
    bossXP: 0,
    dailyCap: levelData.xpCap,
    bossEpochBaseXP: 0,
    bossEpochStartedAt: nowIso,
    limitBreakEpochStartedAt: nowIso,
    fatigueXpDrained: 0,
    zenkai_damage_buff_percent: 0,
    consecutive_limit_breaks: 0,
    bossHP: nextBossHP,
    bossRegen: levelData.boss.regenPerMin,
    lastRecalibratedAt: nowIso,
    updatedAt: nowIso,
  };
}
