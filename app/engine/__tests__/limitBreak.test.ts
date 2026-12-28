import { bossUnlocked, recordSession } from '../limitBreak';
import type { SessionResult, UserStats } from '../types';

function makeStats(overrides: Partial<UserStats> = {}): UserStats {
  return {
    schemaVersion: 1,
    powerLevel: 8,
    vectorLevels: { push: 8, pull: 8, legs: 8, core: 8 },
    calibratedStartingLevel: 8,
    clearedLevels: [],
    bossXP: 2500,
    dailyCap: 2500,
    lifetimeXP: 2500,
    bossEpochStartedAt: '2026-12-28T08:00:00.000Z',
    bossEpochBaseXP: 0,
    limitBreakEpochStartedAt: '2026-12-28T08:00:00.000Z',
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
    consentAcceptedAt: '2026-12-28T07:55:00.000Z',
    analyticsOptIn: false,
    settings: {
      soundEnabled: true,
      hapticsEnabled: true,
      reducedMotion: 'auto',
      combatAssist: false,
      reminderEnabled: false,
      reminderTime: null,
    },
    createdAt: '2026-12-28T08:00:00.000Z',
    updatedAt: '2026-12-28T08:00:00.000Z',
    ...overrides,
  };
}

const QUALIFYING_MAIN: SessionResult = {
  dayKey: '2026-12-28',
  dayMode: 'main',
  primaryLimitBreaks: { push1: true, pull: true, legs: true },
  primaryHadPartial: { push1: false, pull: false, legs: false },
};

const NON_QUALIFYING_MAIN: SessionResult = {
  dayKey: '2026-12-30',
  dayMode: 'main',
  primaryLimitBreaks: { push1: true, pull: false, legs: true },
  primaryHadPartial: { push1: false, pull: false, legs: false },
};

describe('Stage 2.6 · 2-for-2 limit break and boss gate', () => {
  it('unlocks boss after two consecutive qualifying main sessions at full XP cap', () => {
    const start = makeStats({ bossXP: 2500, dailyCap: 2500, consecutive_limit_breaks: 0 });
    expect(bossUnlocked(start)).toBe(false);

    const after1 = recordSession(start, QUALIFYING_MAIN);
    expect(after1.consecutive_limit_breaks).toBe(1);
    expect(bossUnlocked(after1)).toBe(false); // XP full with counter 1 stays locked

    const after2 = recordSession(after1, { ...QUALIFYING_MAIN, dayKey: '2026-12-30' });
    expect(after2.consecutive_limit_breaks).toBe(2);
    expect(bossUnlocked(after2)).toBe(true);

    // Counter never exceeds 2
    const after3 = recordSession(after2, { ...QUALIFYING_MAIN, dayKey: '2027-01-01' });
    expect(after3.consecutive_limit_breaks).toBe(2);
  });

  it('resets counter on a non-qualifying main session or any partial on a primary move', () => {
    const start = makeStats({ consecutive_limit_breaks: 0 });
    const s1 = recordSession(start, QUALIFYING_MAIN);
    expect(s1.consecutive_limit_breaks).toBe(1);

    const s2 = recordSession(s1, NON_QUALIFYING_MAIN);
    expect(s2.consecutive_limit_breaks).toBe(0);

    const s3 = recordSession(s2, { ...QUALIFYING_MAIN, dayKey: '2027-01-01' });
    expect(s3.consecutive_limit_breaks).toBe(1);
    expect(bossUnlocked(s3)).toBe(false);

    // A partial set on a primary movement disqualifies the session even if flag was true
    const partialSession: SessionResult = {
      dayKey: '2027-01-04',
      dayMode: 'main',
      primaryLimitBreaks: { push1: true, pull: true, legs: true },
      primaryHadPartial: { push1: false, pull: true, legs: false },
    };
    const s4 = recordSession(s3, partialSession);
    expect(s4.consecutive_limit_breaks).toBe(0);
  });

  it('leaves counter unchanged on non-main days (rope, ladder, rest, run) and requires full XP', () => {
    const atOne = makeStats({ bossXP: 2499, dailyCap: 2500, consecutive_limit_breaks: 1 });
    for (const dayMode of ['rope', 'ladder', 'rest', 'run'] as const) {
      const next = recordSession(atOne, {
        ...NON_QUALIFYING_MAIN,
        dayMode,
      });
      expect(next.consecutive_limit_breaks).toBe(1);
    }

    // Counter at 2 but bossXP 1 below cap stays locked
    const almostFull = makeStats({ bossXP: 2499, dailyCap: 2500, consecutive_limit_breaks: 2 });
    expect(bossUnlocked(almostFull)).toBe(false);
  });
});
