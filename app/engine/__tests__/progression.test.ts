import { evaluateCalibration, power } from '../calibration';
import { workoutFor } from '../calendar';
import { combatReducer, createCombatState } from '../combat';
import { getLevel } from '../content';
import { evaluateDays } from '../fatigue';
import { bossUnlocked, recordSession } from '../limitBreak';
import {
  applyRecalibration,
  applyVictory,
  canRecalibrate,
} from '../progression';
import type { UserStats } from '../types';
import { applyXP, limitBreakBonusXP, setXP } from '../xp';

const MS_PER_DAY = 86_400_000;

function makeStats(overrides: Partial<UserStats> = {}): UserStats {
  return {
    schemaVersion: 1,
    powerLevel: 8,
    vectorLevels: { push: 8, pull: 8, legs: 8, core: 8 },
    calibratedStartingLevel: 8,
    clearedLevels: [],
    bossXP: 2500,
    dailyCap: 2500,
    lifetimeXP: 4000,
    bossEpochStartedAt: '2026-12-01T08:00:00.000Z',
    bossEpochBaseXP: 0,
    limitBreakEpochStartedAt: '2026-12-01T08:00:00.000Z',
    streak: 10,
    lastLoggedDate: '2026-12-28',
    fatigueState: 'none',
    fatigueXpDrained: 0,
    missedDayKeys: [],
    excusedDayKeys: [],
    restDays: ['SAT'],
    pendingRestDay: null,
    senzuBeans: 1,
    lastBeanStreakMilestone: 0,
    zenkai_damage_buff_percent: 15,
    consecutive_limit_breaks: 2,
    bossesDefeated: 0,
    lv16Clears: 0,
    bossHP: 6500,
    bossRegen: 75,
    thursday_ladder_pb_seconds: { '1': null, '2': null, '3': null, '4': null },
    lifetime_stats: { push: 0, pull: 0, squat: 0, rope: 0 },
    lastRecalibratedAt: null,
    consentAcceptedAt: '2026-12-01T07:55:00.000Z',
    analyticsOptIn: false,
    settings: {
      soundEnabled: true,
      hapticsEnabled: true,
      reducedMotion: 'auto',
      combatAssist: false,
      reminderEnabled: false,
      reminderTime: null,
    },
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-28T08:00:00.000Z',
    ...overrides,
  };
}

describe('Stage 2.8 · progression and full pure-engine journey', () => {
  it('applies victory at LV 8, LV 15, and LV 16 (+10% Moro HP per clear)', () => {
    // Win at LV 8 -> LV 9
    const lv8Win = applyVictory(makeStats(), '2026-12-28T18:00:00.000Z');
    expect(lv8Win.powerLevel).toBe(9);
    expect(lv8Win.vectorLevels).toEqual({ push: 9, pull: 9, legs: 9, core: 9 });
    expect(lv8Win.clearedLevels).toEqual([8]);
    expect(lv8Win.bossXP).toBe(0);
    expect(lv8Win.dailyCap).toBe(3200);
    expect(lv8Win.lifetimeXP).toBe(4000); // Never resets
    expect(lv8Win.zenkai_damage_buff_percent).toBe(0);
    expect(lv8Win.consecutive_limit_breaks).toBe(0);
    expect(lv8Win.bossesDefeated).toBe(1);
    expect(lv8Win.lv16Clears).toBe(0);
    expect(lv8Win.bossHP).toBe(7500);
    expect(lv8Win.bossRegen).toBe(90);

    // Win at LV 15 -> LV 16 (vectors capped at 16, Moro base HP 25,000)
    const lv15Stats = makeStats({
      powerLevel: 15,
      vectorLevels: { push: 16, pull: 15, legs: 15, core: 16 },
      dailyCap: 11000,
      bossXP: 11000,
      bossesDefeated: 7,
      lv16Clears: 0,
    });
    const lv15Win = applyVictory(lv15Stats);
    expect(lv15Win.powerLevel).toBe(16);
    expect(lv15Win.vectorLevels).toEqual({ push: 16, pull: 16, legs: 16, core: 16 });
    expect(lv15Win.bossesDefeated).toBe(8);
    expect(lv15Win.lv16Clears).toBe(0);
    expect(lv15Win.bossHP).toBe(25000);
    expect(lv15Win.dailyCap).toBe(15000);

    // Win at LV 16 -> stays LV 16, clear 1 -> +10% HP (27,500), clear 2 -> +20% HP (30,000)
    const clear1 = applyVictory(lv15Win);
    expect(clear1.powerLevel).toBe(16);
    expect(clear1.lv16Clears).toBe(1);
    expect(clear1.bossesDefeated).toBe(9);
    expect(clear1.bossHP).toBe(27500);

    const clear2 = applyVictory(clear1);
    expect(clear2.powerLevel).toBe(16);
    expect(clear2.lv16Clears).toBe(2);
    expect(clear2.bossesDefeated).toBe(10);
    expect(clear2.bossHP).toBe(30000);
  });

  it('enforces 30-day recalibration cooldown (day 29 blocked, day 30 allowed) and downward-only rule', () => {
    const startMs = Date.UTC(2026, 11, 1, 12, 0, 0);
    const stats = makeStats({ powerLevel: 8, bossXP: 1800, lifetimeXP: 5000 });

    // Upward recalibration refused
    expect(() =>
      applyRecalibration(stats, 9, { push: 9, pull: 9, legs: 9, core: 9 }, startMs)
    ).toThrow(RangeError);

    // Downward recalibration succeeds on first use
    expect(canRecalibrate(stats, startMs)).toEqual({ allowed: true, daysRemaining: 0 });
    const recalibrated = applyRecalibration(
      stats,
      6,
      { push: 6, pull: 6, legs: 7, core: 6 },
      startMs
    );
    expect(recalibrated.powerLevel).toBe(6);
    expect(recalibrated.bossXP).toBe(0);
    expect(recalibrated.dailyCap).toBe(1800);
    expect(recalibrated.bossHP).toBe(4500);
    expect(recalibrated.bossRegen).toBe(50);
    expect(recalibrated.zenkai_damage_buff_percent).toBe(0);
    expect(recalibrated.consecutive_limit_breaks).toBe(0);
    expect(recalibrated.lifetimeXP).toBe(5000); // Kept

    // Day 29 is blocked with 1 day remaining
    const day29Ms = startMs + 29 * MS_PER_DAY;
    expect(canRecalibrate(recalibrated, day29Ms)).toEqual({
      allowed: false,
      daysRemaining: 1,
    });
    expect(() =>
      applyRecalibration(recalibrated, 5, { push: 5, pull: 5, legs: 5, core: 5 }, day29Ms)
    ).toThrow();

    // Day 30 is allowed
    const day30Ms = startMs + 30 * MS_PER_DAY;
    expect(canRecalibrate(recalibrated, day30Ms)).toEqual({
      allowed: true,
      daysRemaining: 0,
    });
    const secondRecal = applyRecalibration(
      recalibrated,
      5,
      { push: 5, pull: 5, legs: 5, core: 5 },
      day30Ms
    );
    expect(secondRecal.powerLevel).toBe(5);
  });

  it('plays a complete pure-engine journey from LV 1 calibration to an LV 2 win', () => {
    // 1. Calibrate at LV 1
    const cal = evaluateCalibration({
      push: { tier: 1, value: 5 },
      pull: { tier: 1, value: 2 },
      legs: { tier: 1, value: 10, secondValue: 20 },
      core: { tier: 1, value: 15 },
    });
    expect(cal.startingLevel).toBe(1);
    expect(cal.vectorLevels).toEqual({ push: 1, pull: 1, legs: 1, core: 1 });
    expect(cal.power).toBe(1410);

    const lv1 = getLevel(1);
    let stats = makeStats({
      powerLevel: cal.startingLevel,
      vectorLevels: cal.vectorLevels,
      calibratedStartingLevel: cal.startingLevel,
      bossXP: 0,
      dailyCap: lv1.xpCap, // 500
      lifetimeXP: 0,
      streak: 0,
      lastLoggedDate: null,
      senzuBeans: 0,
      zenkai_damage_buff_percent: 0,
      consecutive_limit_breaks: 0,
      bossesDefeated: 0,
      bossHP: lv1.boss.maxHP, // 1000
      bossRegen: lv1.boss.regenPerMin, // 15
    });

    // 2. Train Mon (2026-12-28) & Wed (2026-12-30), logging every LV 1 main set + 2-for-2 limit breaks
    const completedDays: string[] = [];
    for (const key of ['2026-12-28', '2026-12-30'] as const) {
      const plan = workoutFor(key, stats.powerLevel);
      expect(plan.mode).toBe('main');

      for (const ex of plan.exercises) {
        for (let s = 0; s < ex.sets; s += 1) {
          const target = ex.reps ?? ex.seconds ?? 1;
          stats = applyXP(stats, setXP(target, target));
        }
        if (ex.primary) {
          stats = applyXP(stats, limitBreakBonusXP(ex.sets));
        }
      }

      stats = recordSession(stats, {
        dayKey: key,
        dayMode: 'main',
        primaryLimitBreaks: { push1: true, pull: true, legs: true },
        primaryHadPartial: { push1: false, pull: false, legs: false },
      });
      completedDays.push(key);
    }

    // 2 main days of LV 1 (8 exercises x 3 sets = 240 XP + 3 primaries x 15 bonus = 45 XP = 285/day -> 570 total)
    expect(stats.lifetimeXP).toBe(570);
    expect(stats.bossXP).toBe(500); // Capped at LV 1 dailyCap 500
    expect(stats.consecutive_limit_breaks).toBe(2);
    expect(bossUnlocked(stats)).toBe(true);

    // Also include Tuesday rope day in completedDays so streak evaluates cleanly on Wed
    completedDays.push('2026-12-29');
    stats = evaluateDays(stats, completedDays, '2026-12-30');
    expect(stats.streak).toBe(3);
    expect(stats.fatigueState).toBe('none');

    // 3. Fight and defeat Nappa (1,000 HP, 10 Tier 1 PUSH strikes of 100 DMG)
    let fight = createCombatState({
      level: stats.powerLevel,
      zenkaiPercent: stats.zenkai_damage_buff_percent,
    });
    fight = combatReducer(fight, { type: 'engage', nowMs: 0 });
    for (let i = 0; i < 10; i += 1) {
      fight = combatReducer(fight, {
        type: 'strike',
        button: 'push',
        nowMs: i * 1000,
      });
    }
    expect(fight.status).toBe('won');
    expect(fight.currentHP).toBe(0);

    // 4. Apply victory -> LV 2 Kaioken, Vegeta (Scouter), 1400 HP, 600 XP cap
    stats = applyVictory(stats, '2026-12-30T19:00:00.000Z');
    expect(stats.powerLevel).toBe(2);
    expect(stats.vectorLevels).toEqual({ push: 2, pull: 2, legs: 2, core: 2 });
    expect(stats.clearedLevels).toEqual([1]);
    expect(stats.bossesDefeated).toBe(1);
    expect(stats.bossXP).toBe(0);
    expect(stats.dailyCap).toBe(600);
    expect(stats.bossHP).toBe(1400);
    expect(stats.lifetimeXP).toBe(570);
    expect(stats.consecutive_limit_breaks).toBe(0);
    expect(power(stats.powerLevel, stats.vectorLevels, stats.lifetimeXP)).toBe(
      2 * 1150 + 8 * 65 + 570
    );
  });
});
