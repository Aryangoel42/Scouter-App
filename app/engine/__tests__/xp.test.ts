import {
  activityXP,
  applyXP,
  limitBreakBonusXP,
  limitBreakXP,
  runXPForLevel,
  setXP,
} from '../xp';
import type { UserStats } from '../types';

function makeStats(overrides: Partial<UserStats> = {}): UserStats {
  return {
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
    consentAcceptedAt: '2026-12-28T16:58:00.000Z',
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
    ...overrides,
  };
}

describe('Stage 2.3 · XP rules', () => {
  it('computes partial and full setXP per spec examples', () => {
    expect(setXP(7, 10)).toBe(7);
    expect(setXP(10, 15)).toBe(7);
    expect(setXP(5, 8)).toBe(6);
    expect(setXP(1, 15)).toBe(1);
    expect(setXP(1, 100)).toBe(1);
    expect(setXP(10, 10)).toBe(10);
    expect(setXP(12, 10)).toBe(10);
    expect(setXP(0, 10)).toBe(0);
    expect(setXP(-3, 10)).toBe(0);
    expect(setXP(5, 0)).toBe(0);
  });

  it('computes 1.5x limit-break total and +0.5x bonus XP as whole numbers', () => {
    expect(limitBreakXP(5)).toBe(75);
    expect(limitBreakBonusXP(5)).toBe(25);
    expect(limitBreakXP(3)).toBe(45);
    expect(limitBreakBonusXP(3)).toBe(15);
    expect(limitBreakXP(10)).toBe(150);
    expect(limitBreakBonusXP(10)).toBe(50);
    expect(limitBreakXP(0)).toBe(0);
    expect(limitBreakBonusXP(0)).toBe(0);
  });

  it('computes activityXP for bonuses, boxes, and runs capped at tier/level target', () => {
    expect(activityXP('warmup', 1)).toBe(25);
    expect(activityXP('mobility', 1)).toBe(25);
    expect(activityXP('ladderPb', 1)).toBe(150);
    expect(activityXP('ropeBox', 1)).toBe(10);
    expect(activityXP('ropeBox', 5)).toBe(50);
    expect(activityXP('ladderBox', 18)).toBe(180);
    expect(activityXP('sprintBox', 10)).toBe(100);
    expect(activityXP('warmup', 0)).toBe(0);

    // Tier run targets: T1=4.8, T2=8.0, T3=10.0, T4=21.1
    expect(activityXP('run', 3.0, 1)).toBe(30);
    expect(activityXP('run', 10.0, 1)).toBe(48);
    expect(activityXP('run', 6.4, 2)).toBe(64);
    expect(activityXP('run', 12.0, 2)).toBe(80);
    expect(activityXP('run', 10.0, 3)).toBe(100);
    expect(activityXP('run', 25.0, 4)).toBe(211);
    expect(activityXP('run', 0, 2)).toBe(0);

    // Exact per-level run cap
    expect(runXPForLevel(5.0, 1)).toBe(24);
    expect(runXPForLevel(5.0, 8)).toBe(50);
    expect(runXPForLevel(21.1, 16)).toBe(211);
  });

  it('applies XP accurately one below, exactly on, and above the dailyCap (R1)', () => {
    const base = makeStats({ bossXP: 2490, dailyCap: 2500, lifetimeXP: 5000 });

    // 1 below cap
    const below = applyXP(base, 9);
    expect(below.bossXP).toBe(2499);
    expect(below.lifetimeXP).toBe(5009);

    // Exact cap
    const exact = applyXP(base, 10);
    expect(exact.bossXP).toBe(2500);
    expect(exact.lifetimeXP).toBe(5010);

    // Above cap: bossXP clamps at dailyCap, full delta goes to lifetimeXP
    const above = applyXP(base, 25);
    expect(above.bossXP).toBe(2500);
    expect(above.lifetimeXP).toBe(5025);

    // Already at cap: overflow goes only to lifetimeXP
    const overflow = applyXP(exact, 10);
    expect(overflow.bossXP).toBe(2500);
    expect(overflow.lifetimeXP).toBe(5020);

    // Negative edit / untick never goes below 0
    const low = makeStats({ bossXP: 5, lifetimeXP: 5 });
    const unticked = applyXP(low, -10);
    expect(unticked.bossXP).toBe(0);
    expect(unticked.lifetimeXP).toBe(0);

    // Pure immutability
    expect(base.bossXP).toBe(2490);
    expect(base.lifetimeXP).toBe(5000);
  });
});
