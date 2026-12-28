import { getAllLevels, getLevel, getWeeklySchedule } from './content';
import type { SagaTier, UserStats } from './types';

export type ActivityKind =
  | 'warmup'
  | 'mobility'
  | 'ladderPb'
  | 'ropeBox'
  | 'ladderBox'
  | 'sprintBox'
  | 'run';

const BOX_XP = 10;
const RUN_XP_PER_KM = 10;

export function setXP(loggedReps: number, targetReps: number): number {
  if (
    !Number.isFinite(loggedReps) ||
    !Number.isFinite(targetReps) ||
    targetReps <= 0 ||
    loggedReps <= 0
  ) {
    return 0;
  }
  if (loggedReps >= targetReps) {
    return BOX_XP;
  }
  return Math.max(1, Math.round((BOX_XP * loggedReps) / targetReps));
}

export function limitBreakXP(setsCount: number): number {
  if (!Number.isFinite(setsCount) || setsCount <= 0) {
    return 0;
  }
  return Math.round(setsCount * BOX_XP * 1.5);
}

export function limitBreakBonusXP(setsCount: number): number {
  if (!Number.isFinite(setsCount) || setsCount <= 0) {
    return 0;
  }
  return Math.round(setsCount * BOX_XP * 0.5);
}

function getTierRunTargetKm(tier: SagaTier): number {
  const tierLevels = getAllLevels().filter((lvl) => lvl.tier === tier);
  return tierLevels.reduce((maxKm, lvl) => Math.max(maxKm, lvl.sunday.runKm), 0);
}

export function runXPForLevel(distanceKm: number, level: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
    return 0;
  }
  const targetKm = getLevel(level).sunday.runKm;
  return Math.round(RUN_XP_PER_KM * Math.min(distanceKm, targetKm));
}

export function activityXP(kind: ActivityKind, amount: number, tier: SagaTier = 1): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    return 0;
  }
  const weekly = getWeeklySchedule();
  switch (kind) {
    case 'warmup':
      return weekly.warmupBonusXP;
    case 'mobility':
      return weekly.mobilityXP;
    case 'ladderPb':
      return weekly.ladderPbBonusXP;
    case 'ropeBox':
    case 'ladderBox':
    case 'sprintBox':
      return Math.round(amount) * BOX_XP;
    case 'run': {
      const targetKm = getTierRunTargetKm(tier);
      return Math.round(RUN_XP_PER_KM * Math.min(amount, targetKm));
    }
  }
}

export function applyXP(stats: UserStats, xp: number): UserStats {
  if (!Number.isFinite(xp)) {
    throw new RangeError(`XP delta must be a finite number (received ${String(xp)}).`);
  }
  const delta = Math.round(xp);
  const nextBossXP = Math.min(stats.dailyCap, Math.max(0, stats.bossXP + delta));
  const nextLifetimeXP = Math.max(0, stats.lifetimeXP + delta);
  return {
    ...stats,
    bossXP: nextBossXP,
    lifetimeXP: nextLifetimeXP,
  };
}
