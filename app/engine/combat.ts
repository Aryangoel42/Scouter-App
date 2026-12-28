import { getLevel, getStrikeBundles, getTier } from './content';
import type { CombatEvent, CombatState, StrikeMove, UserStats } from './types';

export const STRIKE_LOCKOUT_MS = 600;
export const UNDO_WINDOW_MS = 5_000;
export const REGEN_INTERVAL_MS = 60_000;
export const IDLE_TIMEOUT_MS = 180_000;
export const BACKGROUND_TIMEOUT_MS = 600_000;
export const ZENKAI_MIN_STRIKES = 5;
export const ZENKAI_STEP_PERCENT = 5;
export const ZENKAI_MAX_PERCENT = 25;

export interface CreateCombatStateParams {
  readonly level: number;
  readonly zenkaiPercent?: number;
  readonly assistMode?: boolean;
  readonly lv16Clears?: number;
}

export function calculateStrikeDamage(
  level: number,
  move: StrikeMove,
  zenkaiPercent: number
): { readonly damage: number; readonly reps: number } {
  const tier = getTier(level);
  const bundle = getStrikeBundles(tier).find((item) => item.move === move);
  if (!bundle) {
    throw new RangeError(`Unknown strike move "${String(move)}" for tier ${tier}.`);
  }
  const clampedZenkai = Math.min(ZENKAI_MAX_PERCENT, Math.max(0, zenkaiPercent));
  const damage = Math.round(bundle.damage * (1 + clampedZenkai / 100));
  return { damage, reps: bundle.reps };
}

export function createCombatState(params: CreateCombatStateParams): CombatState {
  const levelData = getLevel(params.level);
  const clears =
    params.level === 16 ? Math.max(0, Math.floor(params.lv16Clears ?? 0)) : 0;
  const maxHP =
    params.level === 16
      ? Math.round(levelData.boss.maxHP * (1 + 0.1 * clears))
      : levelData.boss.maxHP;
  const assistEnabled = Boolean(params.assistMode);
  const regenPerMin = assistEnabled
    ? Math.round(levelData.boss.regenPerMin * 0.5)
    : levelData.boss.regenPerMin;
  const zenkaiPercent = Math.min(
    ZENKAI_MAX_PERCENT,
    Math.max(0, Math.round(params.zenkaiPercent ?? 0))
  );

  return {
    status: 'ready',
    level: levelData.level,
    maxHP,
    currentHP: maxHP,
    regenPerMin,
    assistEnabled,
    zenkaiPercent,
    strikesLogged: 0,
    lastStrikeAtMs: null,
    lockoutUntilMs: null,
    lastTickAtMs: null,
    pausedAtMs: null,
    regenElapsedMs: 0,
    idleElapsedMs: 0,
    undoableStrike: null,
    zenkaiEarned: false,
    retreated: false,
  };
}

function advanceEngagedTimers(state: CombatState, nowMs: number): CombatState {
  if (state.status !== 'engaged' || state.lastTickAtMs === null) {
    return state;
  }
  const dt = Math.max(0, nowMs - state.lastTickAtMs);
  const undoableStrike =
    state.undoableStrike !== null && nowMs <= state.undoableStrike.expiresAtMs
      ? state.undoableStrike
      : null;

  const nextIdle = state.idleElapsedMs + dt;
  if (nextIdle >= IDLE_TIMEOUT_MS) {
    return {
      ...state,
      status: 'timedOut',
      currentHP: state.maxHP,
      lastTickAtMs: nowMs,
      idleElapsedMs: IDLE_TIMEOUT_MS,
      undoableStrike: null,
      lockoutUntilMs: null,
      zenkaiEarned: state.strikesLogged >= ZENKAI_MIN_STRIKES,
    };
  }

  const totalRegenMs = state.regenElapsedMs + dt;
  const regenTicks = Math.floor(totalRegenMs / REGEN_INTERVAL_MS);
  const remRegenMs = totalRegenMs % REGEN_INTERVAL_MS;
  const nextHP =
    regenTicks > 0
      ? Math.min(state.maxHP, state.currentHP + regenTicks * state.regenPerMin)
      : state.currentHP;

  return {
    ...state,
    currentHP: nextHP,
    lastTickAtMs: nowMs,
    regenElapsedMs: remRegenMs,
    idleElapsedMs: nextIdle,
    undoableStrike,
  };
}

export function combatReducer(state: CombatState, event: CombatEvent): CombatState {
  if (state.status === 'won' || state.status === 'timedOut') {
    return state;
  }

  switch (event.type) {
    case 'engage': {
      if (state.status !== 'ready') {
        return state;
      }
      return {
        ...state,
        status: 'engaged',
        lastTickAtMs: event.nowMs,
        pausedAtMs: null,
        regenElapsedMs: 0,
        idleElapsedMs: 0,
        undoableStrike: null,
        zenkaiEarned: false,
        retreated: false,
      };
    }

    case 'strike': {
      if (state.status !== 'engaged') {
        return state;
      }
      if (state.lockoutUntilMs !== null && event.nowMs < state.lockoutUntilMs) {
        return state;
      }

      const dt =
        state.lastTickAtMs !== null ? Math.max(0, event.nowMs - state.lastTickAtMs) : 0;

      // If already idle beyond 180s before this strike arrived, resolve timeout first.
      if (state.idleElapsedMs + dt >= IDLE_TIMEOUT_MS) {
        return advanceEngagedTimers(state, event.nowMs);
      }

      const { damage, reps } = calculateStrikeDamage(
        state.level,
        event.button,
        state.zenkaiPercent
      );

      // Apply strike damage BEFORE same-frame regen so a killing blow never revives the boss.
      const hpAfterStrike = Math.max(0, state.currentHP - damage);
      if (hpAfterStrike === 0) {
        return {
          ...state,
          status: 'won',
          currentHP: 0,
          strikesLogged: state.strikesLogged + 1,
          lastStrikeAtMs: event.nowMs,
          lockoutUntilMs: null,
          lastTickAtMs: event.nowMs,
          idleElapsedMs: 0,
          undoableStrike: null,
        };
      }

      const totalRegenMs = state.regenElapsedMs + dt;
      const regenTicks = Math.floor(totalRegenMs / REGEN_INTERVAL_MS);
      const remRegenMs = totalRegenMs % REGEN_INTERVAL_MS;
      const nextHP =
        regenTicks > 0
          ? Math.min(state.maxHP, hpAfterStrike + regenTicks * state.regenPerMin)
          : hpAfterStrike;

      return {
        ...state,
        currentHP: nextHP,
        strikesLogged: state.strikesLogged + 1,
        lastStrikeAtMs: event.nowMs,
        lockoutUntilMs: event.nowMs + STRIKE_LOCKOUT_MS,
        lastTickAtMs: event.nowMs,
        regenElapsedMs: remRegenMs,
        idleElapsedMs: 0,
        undoableStrike: {
          button: event.button,
          damage,
          reps,
          timestampMs: event.nowMs,
          expiresAtMs: event.nowMs + UNDO_WINDOW_MS,
        },
      };
    }

    case 'undo': {
      if (state.status !== 'engaged' || state.currentHP <= 0 || !state.undoableStrike) {
        return state;
      }
      if (event.nowMs > state.undoableStrike.expiresAtMs) {
        return {
          ...state,
          undoableStrike: null,
        };
      }
      return {
        ...state,
        currentHP: Math.min(state.maxHP, state.currentHP + state.undoableStrike.damage),
        strikesLogged: Math.max(0, state.strikesLogged - 1),
        lockoutUntilMs: null,
        undoableStrike: null,
      };
    }

    case 'tick': {
      if (state.status !== 'engaged') {
        return state;
      }
      return advanceEngagedTimers(state, event.nowMs);
    }

    case 'background': {
      if (state.status === 'engaged') {
        const progressed = advanceEngagedTimers(state, event.nowMs);
        if (progressed.status !== 'engaged') {
          return progressed;
        }
        return {
          ...progressed,
          status: 'paused',
          pausedAtMs: event.nowMs,
          lastTickAtMs: event.nowMs,
        };
      }
      if (state.status === 'paused' || state.status === 'retreatConfirm') {
        return {
          ...state,
          status: 'paused',
          pausedAtMs: state.pausedAtMs ?? event.nowMs,
        };
      }
      return state;
    }

    case 'resume': {
      if (state.status !== 'paused' && state.status !== 'retreatConfirm') {
        return state;
      }
      if (
        state.pausedAtMs !== null &&
        event.nowMs - state.pausedAtMs > BACKGROUND_TIMEOUT_MS
      ) {
        return {
          ...state,
          status: 'timedOut',
          currentHP: state.maxHP,
          pausedAtMs: null,
          lastTickAtMs: event.nowMs,
          undoableStrike: null,
          lockoutUntilMs: null,
          zenkaiEarned: state.strikesLogged >= ZENKAI_MIN_STRIKES,
        };
      }
      return {
        ...state,
        status: 'engaged',
        pausedAtMs: null,
        lastTickAtMs: event.nowMs,
      };
    }

    case 'retreat': {
      if (state.status === 'engaged') {
        const progressed = advanceEngagedTimers(state, event.nowMs);
        if (progressed.status !== 'engaged') {
          return progressed;
        }
        return {
          ...progressed,
          status: 'retreatConfirm',
          pausedAtMs: event.nowMs,
          lastTickAtMs: event.nowMs,
        };
      }
      if (state.status === 'paused') {
        return {
          ...state,
          status: 'retreatConfirm',
        };
      }
      return state;
    }

    case 'stay': {
      if (state.status !== 'retreatConfirm') {
        return state;
      }
      return {
        ...state,
        status: 'engaged',
        pausedAtMs: null,
        lastTickAtMs: event.nowMs,
      };
    }

    case 'leave': {
      if (state.status !== 'retreatConfirm' && state.status !== 'paused') {
        return state;
      }
      return {
        ...state,
        status: 'ready',
        currentHP: state.maxHP,
        pausedAtMs: null,
        lastTickAtMs: event.nowMs,
        regenElapsedMs: 0,
        idleElapsedMs: 0,
        lockoutUntilMs: null,
        undoableStrike: null,
        zenkaiEarned: state.strikesLogged >= ZENKAI_MIN_STRIKES,
        retreated: true,
      };
    }
  }
}

export function applyCombatOutcome(
  stats: UserStats,
  combatState: CombatState,
  nowIso?: string
): UserStats {
  const isRetreatOrTimeout = combatState.status === 'timedOut' || combatState.retreated;
  if (!isRetreatOrTimeout) {
    return stats;
  }

  // Retreating or timing out with fewer than 5 strikes exits cleanly with no Zenkai or XP penalty.
  if (combatState.strikesLogged < ZENKAI_MIN_STRIKES) {
    return stats;
  }

  const nextZenkai = Math.min(
    ZENKAI_MAX_PERCENT,
    stats.zenkai_damage_buff_percent + ZENKAI_STEP_PERCENT
  );
  const nextBossXP = Math.round(stats.dailyCap * 0.8);

  return {
    ...stats,
    bossXP: nextBossXP,
    bossEpochBaseXP: nextBossXP,
    bossEpochStartedAt: nowIso ?? stats.bossEpochStartedAt,
    zenkai_damage_buff_percent: nextZenkai,
    fatigueXpDrained: 0,
    updatedAt: nowIso ?? stats.updatedAt,
  };
}
