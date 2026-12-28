import {
  applyCombatOutcome,
  calculateStrikeDamage,
  combatReducer,
  createCombatState,
} from '../combat';
import type { UserStats } from '../types';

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
    streak: 5,
    lastLoggedDate: '2026-12-28',
    fatigueState: 'none',
    fatigueXpDrained: 0,
    missedDayKeys: [],
    excusedDayKeys: [],
    restDays: ['SAT'],
    pendingRestDay: null,
    senzuBeans: 0,
    lastBeanStreakMilestone: 0,
    zenkai_damage_buff_percent: 0,
    consecutive_limit_breaks: 2,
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

describe('Stage 2.7 · combat reducer', () => {
  it('enforces 600ms lockout so double-taps log only one strike', () => {
    let state = createCombatState({ level: 1 });
    state = combatReducer(state, { type: 'engage', nowMs: 1000 });
    state = combatReducer(state, { type: 'strike', button: 'push', nowMs: 1000 }); // -100 -> 900
    expect(state.currentHP).toBe(900);
    expect(state.strikesLogged).toBe(1);

    // Double-tap 300ms later is ignored
    state = combatReducer(state, { type: 'strike', button: 'push', nowMs: 1300 });
    expect(state.currentHP).toBe(900);
    expect(state.strikesLogged).toBe(1);

    // Strike at 1600ms (exact 600ms boundary) lands
    state = combatReducer(state, { type: 'strike', button: 'push', nowMs: 1600 });
    expect(state.currentHP).toBe(800);
    expect(state.strikesLogged).toBe(2);
  });

  it('allows undo at 4.9s, rejects undo at 5.1s, and refuses undo after a win', () => {
    let state = createCombatState({ level: 1 });
    state = combatReducer(state, { type: 'engage', nowMs: 0 });
    state = combatReducer(state, { type: 'strike', button: 'push', nowMs: 1000 }); // 900 HP

    // Undo at 4.9s succeeds
    const undone = combatReducer(state, { type: 'undo', nowMs: 5900 });
    expect(undone.currentHP).toBe(1000);
    expect(undone.strikesLogged).toBe(0);
    expect(undone.undoableStrike).toBeNull();

    // Undo at 5.1s fails
    const lateUndo = combatReducer(state, { type: 'undo', nowMs: 6100 });
    expect(lateUndo.currentHP).toBe(900);
    expect(lateUndo.strikesLogged).toBe(1);
    expect(lateUndo.undoableStrike).toBeNull();
  });

  it('handles regen every 60s, assist 0.5x regen, and kill landing on exact regen tick', () => {
    // Assist mode halves LV 8 regen (75 -> 38)
    const assist = createCombatState({ level: 8, assistMode: true });
    expect(assist.regenPerMin).toBe(38);

    // Normal LV 1 (maxHP 1000, regen 15/min)
    let state = createCombatState({ level: 1 });
    state = combatReducer(state, { type: 'engage', nowMs: 0 });
    // Bring boss to 100 HP with 9 push strikes (-900)
    for (let i = 0; i < 9; i += 1) {
      state = combatReducer(state, {
        type: 'strike',
        button: 'push',
        nowMs: 1000 + i * 1000,
      });
    }
    expect(state.currentHP).toBe(100);

    // Killing blow lands at exact 60,000ms regen boundary -> boss dies, never revives
    state = combatReducer(state, { type: 'strike', button: 'push', nowMs: 60_000 });
    expect(state.status).toBe('won');
    expect(state.currentHP).toBe(0);
    expect(state.undoableStrike).toBeNull();

    // Same-frame tick, extra strikes, and undo after win are all ignored
    const afterTick = combatReducer(state, { type: 'tick', nowMs: 60_000 });
    const afterStrike = combatReducer(afterTick, { type: 'strike', button: 'push', nowMs: 61_000 });
    const afterUndo = combatReducer(afterStrike, { type: 'undo', nowMs: 61_000 });
    expect(afterUndo.status).toBe('won');
    expect(afterUndo.currentHP).toBe(0);
    expect(afterUndo.strikesLogged).toBe(10);
  });

  it('freezes clock while backgrounded <= 10 min and times out > 10 min (R13)', () => {
    let state = createCombatState({ level: 1 });
    state = combatReducer(state, { type: 'engage', nowMs: 0 });
    state = combatReducer(state, { type: 'strike', button: 'push', nowMs: 1000 }); // 900 HP
    state = combatReducer(state, { type: 'tick', nowMs: 30_000 }); // regenElapsed = 30s, idle = 29s
    state = combatReducer(state, { type: 'background', nowMs: 30_000 });
    expect(state.status).toBe('paused');

    // Ticks while paused do nothing
    state = combatReducer(state, { type: 'tick', nowMs: 500_000 });
    expect(state.currentHP).toBe(900);
    expect(state.regenElapsedMs).toBe(30_000);

    // Resuming at exact 10 minutes (600,000ms) resumes with clock unchanged
    const resumed = combatReducer(state, { type: 'resume', nowMs: 630_000 });
    expect(resumed.status).toBe('engaged');
    expect(resumed.currentHP).toBe(900);
    expect(resumed.regenElapsedMs).toBe(30_000);
    expect(resumed.idleElapsedMs).toBe(29_000);

    // Resuming after 10 minutes + 1ms counts as timedOut
    const timedOut = combatReducer(state, { type: 'resume', nowMs: 630_001 });
    expect(timedOut.status).toBe('timedOut');
    expect(timedOut.currentHP).toBe(1000);
  });

  it('times out after 180s idle, handles stay vs leave, and awards Zenkai only at >= 5 strikes', () => {
    // Retreat with 4 strikes -> no Zenkai, no XP drop
    let s4 = createCombatState({ level: 8 });
    s4 = combatReducer(s4, { type: 'engage', nowMs: 0 });
    for (let i = 0; i < 4; i += 1) {
      s4 = combatReducer(s4, { type: 'strike', button: 'push', nowMs: i * 1000 });
    }
    s4 = combatReducer(s4, { type: 'retreat', nowMs: 5000 });
    expect(s4.status).toBe('retreatConfirm');
    // Stay keeps HP and clock unchanged
    const stayed = combatReducer(s4, { type: 'stay', nowMs: 6000 });
    expect(stayed.status).toBe('engaged');
    expect(stayed.currentHP).toBe(5500);

    const left4 = combatReducer(s4, { type: 'leave', nowMs: 6000 });
    expect(left4.retreated).toBe(true);
    expect(left4.zenkaiEarned).toBe(false);
    expect(left4.currentHP).toBe(6500);

    const baseStats = makeStats({ bossXP: 2500, dailyCap: 2500, consecutive_limit_breaks: 2 });
    const outcome4 = applyCombatOutcome(baseStats, left4);
    expect(outcome4.zenkai_damage_buff_percent).toBe(0);
    expect(outcome4.bossXP).toBe(2500);

    // Retreat with 5 strikes -> +5% Zenkai, bossXP drops to 80% (2000), limit breaks preserved!
    let s5 = combatReducer(stayed, { type: 'strike', button: 'push', nowMs: 7000 });
    expect(s5.strikesLogged).toBe(5);
    s5 = combatReducer(s5, { type: 'retreat', nowMs: 8000 });
    s5 = combatReducer(s5, { type: 'leave', nowMs: 9000 });
    expect(s5.zenkaiEarned).toBe(true);

    const outcome5 = applyCombatOutcome(baseStats, s5, '2026-12-28T12:00:00.000Z');
    expect(outcome5.zenkai_damage_buff_percent).toBe(5);
    expect(outcome5.bossXP).toBe(2000);
    expect(outcome5.consecutive_limit_breaks).toBe(2); // R3: retreat keeps 2-for-2 counter

    // 180s idle timeout after 5 strikes also triggers Zenkai + 80% bossXP
    let idleFight = createCombatState({ level: 8 });
    idleFight = combatReducer(idleFight, { type: 'engage', nowMs: 0 });
    for (let i = 0; i < 5; i += 1) {
      idleFight = combatReducer(idleFight, { type: 'strike', button: 'push', nowMs: i * 1000 });
    }
    idleFight = combatReducer(idleFight, { type: 'tick', nowMs: 4000 + 180_000 });
    expect(idleFight.status).toBe('timedOut');
    expect(idleFight.zenkaiEarned).toBe(true);
  });

  it('wins full LV 16 Planet-Eater Moro fight with +20% clear HP and Zenkai +10% buff', () => {
    // LV 16 with 2 clears -> 30,000 HP; Tier 4 PUSH base 500 * 1.10 = 550 damage
    expect(calculateStrikeDamage(16, 'push', 10)).toEqual({ damage: 550, reps: 5 });
    expect(calculateStrikeDamage(16, 'push', 40)).toEqual({ damage: 625, reps: 5 }); // capped at 25%

    let moro = createCombatState({ level: 16, lv16Clears: 2, zenkaiPercent: 10 });
    expect(moro.maxHP).toBe(30000);
    moro = combatReducer(moro, { type: 'engage', nowMs: 0 });

    // 55 strikes of 550 = 30,250 overkill -> clamped to 0 HP and won on strike 55
    for (let i = 0; i < 55; i += 1) {
      moro = combatReducer(moro, { type: 'strike', button: 'push', nowMs: i * 1000 });
    }
    expect(moro.status).toBe('won');
    expect(moro.currentHP).toBe(0);
    expect(moro.strikesLogged).toBe(55);
  });
});
