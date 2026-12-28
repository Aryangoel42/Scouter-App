import {
  acknowledgeFatigueCleared,
  addDays,
  clearFatigue,
  declineBean,
  evaluateDays,
  useBean,
} from '../fatigue';
import type { UserStats } from '../types';

function makeStats(overrides: Partial<UserStats> = {}): UserStats {
  return {
    schemaVersion: 1,
    powerLevel: 8,
    vectorLevels: { push: 8, pull: 8, legs: 8, core: 8 },
    calibratedStartingLevel: 8,
    clearedLevels: [],
    bossXP: 1000,
    dailyCap: 2500,
    lifetimeXP: 1000,
    bossEpochStartedAt: '2026-12-01T08:00:00.000Z',
    bossEpochBaseXP: 0,
    limitBreakEpochStartedAt: '2026-12-01T08:00:00.000Z',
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
    updatedAt: '2026-12-01T08:00:00.000Z',
    ...overrides,
  };
}

describe('Stage 2.5 · streak, Senzu Beans, and fatigue', () => {
  it('keeps streak across planned rest days and awards +1 bean per 14-day streak (max 3)', () => {
    // 14-day span: Mon 2026-12-14 .. Sun 2026-12-27 (Saturdays 12-19 & 12-26 are rest days)
    const completed: string[] = [];
    for (let i = 0; i < 14; i += 1) {
      const key = addDays('2026-12-14', i);
      if (key !== '2026-12-19' && key !== '2026-12-26') {
        completed.push(key);
      }
    }

    const day14 = evaluateDays(makeStats(), completed, '2026-12-28');
    expect(day14.streak).toBe(14);
    expect(day14.senzuBeans).toBe(1);
    expect(day14.lastBeanStreakMilestone).toBe(14);
    expect(day14.fatigueState).toBe('none');

    // Re-evaluating the same day does not double-award a bean
    const rechecked = evaluateDays(day14, completed, '2026-12-28');
    expect(rechecked.senzuBeans).toBe(1);

    // 56-day streak caps Senzu Beans at 3
    const longRun: string[] = [];
    for (let i = 0; i < 56; i += 1) {
      longRun.push(addDays('2026-11-02', i));
    }
    const capped = evaluateDays(makeStats(), longRun, '2026-12-28');
    expect(capped.streak).toBe(56);
    expect(capped.senzuBeans).toBe(3);
  });

  it('does not trigger fatigue or grant streak for a rest day on Day 1', () => {
    // Today is Sunday 2026-12-27, yesterday was Saturday rest day, 0 workouts ever
    const res = evaluateDays(makeStats(), [], '2026-12-27');
    expect(res.streak).toBe(0);
    expect(res.fatigueState).toBe('none');
    expect(res.missedDayKeys).toEqual([]);
  });

  it('offers a Senzu Bean before fatigue applies when a bean is held (R6)', () => {
    // Completed Mon 2026-12-28, missed Tue 2026-12-29, opened Wed 2026-12-30 with 1 bean
    const initial = makeStats({
      bossXP: 1000,
      senzuBeans: 1,
      lastLoggedDate: '2026-12-28',
    });

    const offered = evaluateDays(initial, ['2026-12-28'], '2026-12-30');
    expect(offered.fatigueState).toBe('bean_offered');
    expect(offered.missedDayKeys).toEqual(['2026-12-29']);
    expect(offered.bossXP).toBe(1000); // Zero drain before bean decision!
    expect(offered.fatigueXpDrained).toBe(0);

    // Using the bean excuses 2026-12-29, spends 1 bean, avoids fatigue, and keeps streak!
    const excused = useBean(offered, '2026-12-29');
    expect(excused.senzuBeans).toBe(0);
    expect(excused.fatigueState).toBe('none');
    expect(excused.missedDayKeys).toEqual([]);
    expect(excused.excusedDayKeys).toEqual(['2026-12-29']);

    const afterBeanEval = evaluateDays(excused, ['2026-12-28'], '2026-12-30');
    expect(afterBeanEval.streak).toBe(2); // Mon completed + Tue excused
    expect(afterBeanEval.fatigueState).toBe('none');

    // Declining the bean instead applies fatigue drain
    const declined = declineBean(offered);
    expect(declined.fatigueState).toBe('fatigued');
    expect(declined.bossXP).toBe(950);
    expect(declined.fatigueXpDrained).toBe(50);
  });

  it('drains 5% per missed day up to 3 days and caps on a 4th missed day', () => {
    // Completed Sun 2026-12-27; missed Mon 28, Tue 29, Wed 30 (3 days), open Thu 31
    const base = makeStats({ bossXP: 1000, lastLoggedDate: '2026-12-27' });
    const after3 = evaluateDays(base, ['2026-12-27'], '2026-12-31');

    // Iterative 5% drain: 1000 -> 950 (-50) -> 902 (-48) -> 857 (-45); total drained = 143
    expect(after3.fatigueState).toBe('fatigued');
    expect(after3.missedDayKeys).toEqual(['2026-12-28', '2026-12-29', '2026-12-30']);
    expect(after3.bossXP).toBe(857);
    expect(after3.fatigueXpDrained).toBe(143);

    // Missing a 4th day (Thu 31, open Fri 2027-01-01) does NOT drain a 4th time
    const after4 = evaluateDays(after3, ['2026-12-27'], '2027-01-01');
    expect(after4.fatigueState).toBe('fatigued');
    expect(after4.missedDayKeys).toHaveLength(4);
    expect(after4.bossXP).toBe(857);
    expect(after4.fatigueXpDrained).toBe(143);
  });

  it('clears fatigue via cardio or makeup without refunding drained XP', () => {
    const fatigued = evaluateDays(
      makeStats({ bossXP: 1000, lastLoggedDate: '2026-12-28' }),
      ['2026-12-28'],
      '2026-12-30'
    );
    expect(fatigued.fatigueState).toBe('fatigued');
    expect(fatigued.bossXP).toBe(950);
    expect(fatigued.fatigueXpDrained).toBe(50);

    const clearedCardio = clearFatigue(fatigued, 'cardio');
    expect(clearedCardio.fatigueState).toBe('cleared');
    expect(clearedCardio.missedDayKeys).toEqual([]);
    expect(clearedCardio.bossXP).toBe(950); // Drained XP stays drained
    expect(clearedCardio.fatigueXpDrained).toBe(50);

    const acknowledged = acknowledgeFatigueCleared(clearedCardio);
    expect(acknowledged.fatigueState).toBe('none');

    const clearedMakeup = clearFatigue(fatigued, 'makeup');
    expect(clearedMakeup.fatigueState).toBe('cleared');
  });

  it('promotes pendingRestDay once todayKey reaches effectiveFromDayKey (R7)', () => {
    const withPending = makeStats({
      restDays: ['SAT'],
      pendingRestDay: { day: 'WED', effectiveFromDayKey: '2027-01-04' },
    });
    const before = evaluateDays(withPending, [], '2027-01-03');
    expect(before.restDays).toEqual(['SAT']);
    expect(before.pendingRestDay).not.toBeNull();

    const onEffective = evaluateDays(withPending, [], '2027-01-04');
    expect(onEffective.restDays).toEqual(['WED']);
    expect(onEffective.pendingRestDay).toBeNull();
  });
});
