import { weekdayOf } from '../engine';
import type {
  DayKey,
  FatigueState,
  LifetimeStats,
  PendingRestDay,
  ReducedMotionSetting,
  SetColumn,
  SetLog,
  SetSource,
  ThursdayLadderPBs,
  UserSettings,
  UserStats,
  VectorLevels,
  Weekday,
} from '../engine';

const DAY_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const EXERCISE_ID_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const VALID_WEEKDAYS: ReadonlySet<string> = new Set([
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
  'SUN',
]);
const VALID_FATIGUE_STATES: ReadonlySet<string> = new Set([
  'none',
  'bean_offered',
  'fatigued',
  'cleared',
]);
const VALID_MOTION: ReadonlySet<string> = new Set(['auto', 'on', 'off']);
const VALID_SET_SOURCES: ReadonlySet<string> = new Set(['home', 'arena', 'makeup']);
const VALID_SET_COLUMNS: ReadonlySet<string> = new Set([
  'push1',
  'push2',
  'pull',
  'legs',
  'core',
  'rope',
  'warmup',
  'ladder',
  'run',
  'mobility',
  'cardio',
]);

export class ConversionError extends Error {
  readonly field: string;

  constructor(field: string, message: string) {
    super(`Invalid Firestore field "${field}": ${message}`);
    this.name = 'ConversionError';
    this.field = field;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireRecord(value: unknown, field: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new ConversionError(field, 'expected a plain object');
  }
  return value;
}

function requireInt(
  value: unknown,
  field: string,
  min?: number,
  max?: number
): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new ConversionError(field, `expected integer, received ${String(value)}`);
  }
  if (min !== undefined && value < min) {
    throw new ConversionError(field, `expected >= ${min}, received ${value}`);
  }
  if (max !== undefined && value > max) {
    throw new ConversionError(field, `expected <= ${max}, received ${value}`);
  }
  return value;
}

function requireBoolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw new ConversionError(field, `expected boolean, received ${String(value)}`);
  }
  return value;
}

function requireNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new ConversionError(field, 'expected non-empty string');
  }
  return value;
}

function requireDayKey(value: unknown, field: string): DayKey {
  if (typeof value !== 'string' || !DAY_KEY_REGEX.test(value)) {
    throw new ConversionError(field, `expected YYYY-MM-DD DayKey, received ${String(value)}`);
  }
  try {
    weekdayOf(value);
  } catch {
    throw new ConversionError(field, `invalid calendar date "${value}"`);
  }
  return value;
}

function requireWeekday(value: unknown, field: string): Weekday {
  if (typeof value !== 'string' || !VALID_WEEKDAYS.has(value)) {
    throw new ConversionError(field, `expected Weekday MON..SUN, received ${String(value)}`);
  }
  return value as Weekday;
}

function requireTimestampIso(value: unknown, field: string): string {
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    if (!Number.isFinite(ms)) {
      throw new ConversionError(field, `invalid ISO timestamp "${value}"`);
    }
    return new Date(ms).toISOString();
  }
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) {
      throw new ConversionError(field, 'invalid Date instance');
    }
    return value.toISOString();
  }
  if (isRecord(value)) {
    if (typeof value.toDate === 'function') {
      const date = (value.toDate as () => unknown)();
      if (date instanceof Date && Number.isFinite(date.getTime())) {
        return date.toISOString();
      }
    }
    if (typeof value.seconds === 'number' && Number.isFinite(value.seconds)) {
      const nanos = typeof value.nanoseconds === 'number' ? value.nanoseconds : 0;
      const ms = value.seconds * 1000 + Math.floor(nanos / 1_000_000);
      return new Date(ms).toISOString();
    }
  }
  throw new ConversionError(field, 'expected Firestore Timestamp or ISO-8601 string');
}

function parseVectorLevels(raw: unknown): VectorLevels {
  const obj = requireRecord(raw, 'vectorLevels');
  return {
    push: requireInt(obj.push, 'vectorLevels.push', 1, 16),
    pull: requireInt(obj.pull, 'vectorLevels.pull', 1, 16),
    legs: requireInt(obj.legs, 'vectorLevels.legs', 1, 16),
    core: requireInt(obj.core, 'vectorLevels.core', 1, 16),
  };
}

function parseClearedLevels(raw: unknown): readonly number[] {
  if (!Array.isArray(raw) || raw.length > 16) {
    throw new ConversionError('clearedLevels', 'expected array of length 0..16');
  }
  const seen = new Set<number>();
  const result: number[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const lvl = requireInt(raw[i], `clearedLevels[${i}]`, 1, 16);
    if (seen.has(lvl)) {
      throw new ConversionError(`clearedLevels[${i}]`, `duplicate level ${lvl}`);
    }
    seen.add(lvl);
    result.push(lvl);
  }
  return result;
}

function parseDayKeyArray(raw: unknown, field: string): readonly DayKey[] {
  if (!Array.isArray(raw)) {
    throw new ConversionError(field, 'expected array of DayKeys');
  }
  return raw.map((item, i) => requireDayKey(item, `${field}[${i}]`));
}

function parsePendingRestDay(raw: unknown): PendingRestDay | null {
  if (raw === null) {
    return null;
  }
  const obj = requireRecord(raw, 'pendingRestDay');
  return {
    day: requireWeekday(obj.day, 'pendingRestDay.day'),
    effectiveFromDayKey: requireDayKey(
      obj.effectiveFromDayKey,
      'pendingRestDay.effectiveFromDayKey'
    ),
  };
}

function parseLadderPBs(raw: unknown): ThursdayLadderPBs {
  const obj = requireRecord(raw, 'thursday_ladder_pb_seconds');
  const parseSlot = (key: '1' | '2' | '3' | '4'): number | null => {
    const val = obj[key];
    if (val === null) {
      return null;
    }
    return requireInt(val, `thursday_ladder_pb_seconds.${key}`, 1);
  };
  return {
    '1': parseSlot('1'),
    '2': parseSlot('2'),
    '3': parseSlot('3'),
    '4': parseSlot('4'),
  };
}

function parseLifetimeStats(raw: unknown): LifetimeStats {
  const obj = requireRecord(raw, 'lifetime_stats');
  return {
    push: requireInt(obj.push, 'lifetime_stats.push', 0),
    pull: requireInt(obj.pull, 'lifetime_stats.pull', 0),
    squat: requireInt(obj.squat, 'lifetime_stats.squat', 0),
    rope: requireInt(obj.rope, 'lifetime_stats.rope', 0),
  };
}

function parseSettings(raw: unknown): UserSettings {
  const obj = requireRecord(raw, 'settings');
  const reducedMotion = obj.reducedMotion;
  if (typeof reducedMotion !== 'string' || !VALID_MOTION.has(reducedMotion)) {
    throw new ConversionError(
      'settings.reducedMotion',
      `expected 'auto' | 'on' | 'off', received ${String(reducedMotion)}`
    );
  }
  const reminderTime = obj.reminderTime;
  if (
    reminderTime !== null &&
    (typeof reminderTime !== 'string' || !TIME_HHMM_REGEX.test(reminderTime))
  ) {
    throw new ConversionError(
      'settings.reminderTime',
      `expected null or HH:mm, received ${String(reminderTime)}`
    );
  }
  return {
    soundEnabled: requireBoolean(obj.soundEnabled, 'settings.soundEnabled'),
    hapticsEnabled: requireBoolean(obj.hapticsEnabled, 'settings.hapticsEnabled'),
    reducedMotion: reducedMotion as ReducedMotionSetting,
    combatAssist: requireBoolean(obj.combatAssist, 'settings.combatAssist'),
    reminderEnabled: requireBoolean(obj.reminderEnabled, 'settings.reminderEnabled'),
    reminderTime,
  };
}

export function fromFirestoreUserStats(raw: unknown): UserStats {
  const doc = requireRecord(raw, 'user_stats');

  const schemaVersion = requireInt(doc.schemaVersion, 'schemaVersion', 1, 1);
  const powerLevel = requireInt(doc.powerLevel, 'powerLevel', 1, 16);
  const vectorLevels = parseVectorLevels(doc.vectorLevels);
  const calibratedStartingLevel = requireInt(
    doc.calibratedStartingLevel,
    'calibratedStartingLevel',
    1,
    16
  );
  const clearedLevels = parseClearedLevels(doc.clearedLevels);
  const dailyCap = requireInt(doc.dailyCap, 'dailyCap', 500, 15000);
  const bossXP = requireInt(doc.bossXP, 'bossXP', 0, dailyCap);
  const lifetimeXP = requireInt(doc.lifetimeXP, 'lifetimeXP', 0);
  const bossEpochStartedAt = requireTimestampIso(
    doc.bossEpochStartedAt,
    'bossEpochStartedAt'
  );
  const bossEpochBaseXP = requireInt(doc.bossEpochBaseXP, 'bossEpochBaseXP', 0, dailyCap);
  const limitBreakEpochStartedAt = requireTimestampIso(
    doc.limitBreakEpochStartedAt,
    'limitBreakEpochStartedAt'
  );
  const streak = requireInt(doc.streak, 'streak', 0);
  const lastLoggedDate =
    doc.lastLoggedDate === null
      ? null
      : requireDayKey(doc.lastLoggedDate, 'lastLoggedDate');

  if (typeof doc.fatigueState !== 'string' || !VALID_FATIGUE_STATES.has(doc.fatigueState)) {
    throw new ConversionError(
      'fatigueState',
      `expected valid FatigueState, received ${String(doc.fatigueState)}`
    );
  }
  const fatigueState = doc.fatigueState as FatigueState;
  const fatigueXpDrained = requireInt(doc.fatigueXpDrained, 'fatigueXpDrained', 0);
  const missedDayKeys = parseDayKeyArray(doc.missedDayKeys, 'missedDayKeys');
  const excusedDayKeys = parseDayKeyArray(doc.excusedDayKeys, 'excusedDayKeys');

  if (!Array.isArray(doc.restDays) || doc.restDays.length !== 1) {
    throw new ConversionError('restDays', 'expected array of length 1');
  }
  const restDays: readonly Weekday[] = [requireWeekday(doc.restDays[0], 'restDays[0]')];
  const pendingRestDay = parsePendingRestDay(doc.pendingRestDay);
  const senzuBeans = requireInt(doc.senzuBeans, 'senzuBeans', 0, 3);
  const lastBeanStreakMilestone = requireInt(
    doc.lastBeanStreakMilestone,
    'lastBeanStreakMilestone',
    0
  );
  if (lastBeanStreakMilestone % 14 !== 0) {
    throw new ConversionError(
      'lastBeanStreakMilestone',
      `must be a multiple of 14, received ${lastBeanStreakMilestone}`
    );
  }

  const zenkai = requireInt(
    doc.zenkai_damage_buff_percent,
    'zenkai_damage_buff_percent',
    0,
    25
  );
  if (zenkai % 5 !== 0) {
    throw new ConversionError(
      'zenkai_damage_buff_percent',
      `must be a multiple of 5, received ${zenkai}`
    );
  }

  const consecutiveLimitBreaks = requireInt(
    doc.consecutive_limit_breaks,
    'consecutive_limit_breaks',
    0,
    2
  );
  const bossesDefeated = requireInt(doc.bossesDefeated, 'bossesDefeated', 0);
  const lv16Clears = requireInt(doc.lv16Clears, 'lv16Clears', 0, bossesDefeated);
  const bossHP = requireInt(doc.bossHP, 'bossHP', 1000);
  const bossRegen = requireInt(doc.bossRegen, 'bossRegen', 15, 300);
  const ladderPBs = parseLadderPBs(doc.thursday_ladder_pb_seconds);
  const lifetimeStats = parseLifetimeStats(doc.lifetime_stats);
  const lastRecalibratedAt =
    doc.lastRecalibratedAt === null
      ? null
      : requireTimestampIso(doc.lastRecalibratedAt, 'lastRecalibratedAt');
  const consentAcceptedAt = requireTimestampIso(doc.consentAcceptedAt, 'consentAcceptedAt');
  const analyticsOptIn = requireBoolean(doc.analyticsOptIn, 'analyticsOptIn');
  const settings = parseSettings(doc.settings);
  const createdAt = requireTimestampIso(doc.createdAt, 'createdAt');
  const updatedAt = requireTimestampIso(doc.updatedAt, 'updatedAt');
  if (Date.parse(updatedAt) < Date.parse(createdAt)) {
    throw new ConversionError('updatedAt', 'must be >= createdAt');
  }

  return {
    schemaVersion: schemaVersion as 1,
    powerLevel,
    vectorLevels,
    calibratedStartingLevel,
    clearedLevels,
    bossXP,
    dailyCap,
    lifetimeXP,
    bossEpochStartedAt,
    bossEpochBaseXP,
    limitBreakEpochStartedAt,
    streak,
    lastLoggedDate,
    fatigueState,
    fatigueXpDrained,
    missedDayKeys,
    excusedDayKeys,
    restDays,
    pendingRestDay,
    senzuBeans,
    lastBeanStreakMilestone,
    zenkai_damage_buff_percent: zenkai,
    consecutive_limit_breaks: consecutiveLimitBreaks,
    bossesDefeated,
    lv16Clears,
    bossHP,
    bossRegen,
    thursday_ladder_pb_seconds: ladderPBs,
    lifetime_stats: lifetimeStats,
    lastRecalibratedAt,
    consentAcceptedAt,
    analyticsOptIn,
    settings,
    createdAt,
    updatedAt,
  };
}

export function toFirestoreUserStats(stats: UserStats): Record<string, unknown> {
  // Validate invariants before serialization so invalid state never reaches Firestore.
  const validated = fromFirestoreUserStats(stats);
  return {
    schemaVersion: validated.schemaVersion,
    powerLevel: validated.powerLevel,
    vectorLevels: { ...validated.vectorLevels },
    calibratedStartingLevel: validated.calibratedStartingLevel,
    clearedLevels: [...validated.clearedLevels],
    bossXP: validated.bossXP,
    dailyCap: validated.dailyCap,
    lifetimeXP: validated.lifetimeXP,
    bossEpochStartedAt: validated.bossEpochStartedAt,
    bossEpochBaseXP: validated.bossEpochBaseXP,
    limitBreakEpochStartedAt: validated.limitBreakEpochStartedAt,
    streak: validated.streak,
    lastLoggedDate: validated.lastLoggedDate,
    fatigueState: validated.fatigueState,
    fatigueXpDrained: validated.fatigueXpDrained,
    missedDayKeys: [...validated.missedDayKeys],
    excusedDayKeys: [...validated.excusedDayKeys],
    restDays: [...validated.restDays],
    pendingRestDay: validated.pendingRestDay ? { ...validated.pendingRestDay } : null,
    senzuBeans: validated.senzuBeans,
    lastBeanStreakMilestone: validated.lastBeanStreakMilestone,
    zenkai_damage_buff_percent: validated.zenkai_damage_buff_percent,
    consecutive_limit_breaks: validated.consecutive_limit_breaks,
    bossesDefeated: validated.bossesDefeated,
    lv16Clears: validated.lv16Clears,
    bossHP: validated.bossHP,
    bossRegen: validated.bossRegen,
    thursday_ladder_pb_seconds: { ...validated.thursday_ladder_pb_seconds },
    lifetime_stats: { ...validated.lifetime_stats },
    lastRecalibratedAt: validated.lastRecalibratedAt,
    consentAcceptedAt: validated.consentAcceptedAt,
    analyticsOptIn: validated.analyticsOptIn,
    settings: { ...validated.settings },
    createdAt: validated.createdAt,
    updatedAt: validated.updatedAt,
  };
}

export function fromFirestoreSetLog(raw: unknown): SetLog {
  const doc = requireRecord(raw, 'set_log');

  const id = requireNonEmptyString(doc.id, 'id');
  const dayKey = requireDayKey(doc.dayKey, 'dayKey');
  const exerciseId = requireNonEmptyString(doc.exerciseId, 'exerciseId');
  if (!EXERCISE_ID_REGEX.test(exerciseId)) {
    throw new ConversionError('exerciseId', `must be kebab-case, received "${exerciseId}"`);
  }

  if (typeof doc.column !== 'string' || !VALID_SET_COLUMNS.has(doc.column)) {
    throw new ConversionError('column', `invalid SetColumn "${String(doc.column)}"`);
  }
  const column = doc.column as SetColumn;

  const setIndex =
    doc.setIndex === null ? null : requireInt(doc.setIndex, 'setIndex', 0, 99);
  const reps = doc.reps === null ? null : requireInt(doc.reps, 'reps', 1);
  const seconds = doc.seconds === null ? null : requireInt(doc.seconds, 'seconds', 1);
  const targetReps =
    doc.targetReps === null ? null : requireInt(doc.targetReps, 'targetReps', 1);
  const targetSeconds =
    doc.targetSeconds === null
      ? null
      : requireInt(doc.targetSeconds, 'targetSeconds', 1);

  if (reps !== null && seconds !== null) {
    throw new ConversionError('seconds', 'reps and seconds are mutually exclusive');
  }
  if (reps !== null && targetReps === null) {
    throw new ConversionError('targetReps', 'required when reps is non-null');
  }
  if (seconds !== null && targetSeconds === null) {
    throw new ConversionError('targetSeconds', 'required when seconds is non-null');
  }

  const isPartial = requireBoolean(doc.isPartial, 'isPartial');
  const isLimitBreak = requireBoolean(doc.isLimitBreak, 'isLimitBreak');
  if (isPartial && isLimitBreak) {
    throw new ConversionError('isLimitBreak', 'cannot be true when isPartial is true');
  }

  const xpAwarded = requireInt(doc.xpAwarded, 'xpAwarded', 0);

  if (typeof doc.source !== 'string' || !VALID_SET_SOURCES.has(doc.source)) {
    throw new ConversionError(
      'source',
      `expected 'home' | 'arena' | 'makeup', received ${String(doc.source)}`
    );
  }
  const source = doc.source as SetSource;

  const distanceKm =
    doc.distanceKm === null
      ? null
      : typeof doc.distanceKm === 'number' &&
          Number.isFinite(doc.distanceKm) &&
          doc.distanceKm > 0
        ? doc.distanceKm
        : (() => {
            throw new ConversionError('distanceKm', 'expected null or positive number');
          })();

  const durationMinutes =
    doc.durationMinutes === null
      ? null
      : typeof doc.durationMinutes === 'number' &&
          Number.isFinite(doc.durationMinutes) &&
          doc.durationMinutes > 0
        ? doc.durationMinutes
        : (() => {
            throw new ConversionError('durationMinutes', 'expected null or positive number');
          })();

  if (exerciseId === 'sunday-run' && (distanceKm === null || durationMinutes === null)) {
    throw new ConversionError(
      'distanceKm',
      'sunday-run requires positive distanceKm and durationMinutes'
    );
  }

  const ladderElapsedSeconds =
    doc.ladderElapsedSeconds === null
      ? null
      : requireInt(doc.ladderElapsedSeconds, 'ladderElapsedSeconds', 1);

  const makeupForDayKey =
    doc.makeupForDayKey === null
      ? null
      : requireDayKey(doc.makeupForDayKey, 'makeupForDayKey');

  const fightId =
    doc.fightId === null ? null : requireNonEmptyString(doc.fightId, 'fightId');

  const damageDealt =
    doc.damageDealt === null ? null : requireInt(doc.damageDealt, 'damageDealt', 1);

  const createdAt = requireTimestampIso(doc.createdAt, 'createdAt');
  const updatedAt = requireTimestampIso(doc.updatedAt, 'updatedAt');
  if (Date.parse(updatedAt) < Date.parse(createdAt)) {
    throw new ConversionError('updatedAt', 'must be >= createdAt');
  }
  const deleted = requireBoolean(doc.deleted, 'deleted');

  return {
    id,
    dayKey,
    exerciseId,
    column,
    setIndex,
    reps,
    seconds,
    targetReps,
    targetSeconds,
    isPartial,
    isLimitBreak,
    xpAwarded,
    source,
    distanceKm,
    durationMinutes,
    ladderElapsedSeconds,
    makeupForDayKey,
    fightId,
    damageDealt,
    createdAt,
    updatedAt,
    deleted,
  };
}

export function toFirestoreSetLog(set: SetLog): Record<string, unknown> {
  const validated = fromFirestoreSetLog(set);
  return {
    id: validated.id,
    dayKey: validated.dayKey,
    exerciseId: validated.exerciseId,
    column: validated.column,
    setIndex: validated.setIndex,
    reps: validated.reps,
    seconds: validated.seconds,
    targetReps: validated.targetReps,
    targetSeconds: validated.targetSeconds,
    isPartial: validated.isPartial,
    isLimitBreak: validated.isLimitBreak,
    xpAwarded: validated.xpAwarded,
    source: validated.source,
    distanceKm: validated.distanceKm,
    durationMinutes: validated.durationMinutes,
    ladderElapsedSeconds: validated.ladderElapsedSeconds,
    makeupForDayKey: validated.makeupForDayKey,
    fightId: validated.fightId,
    damageDealt: validated.damageDealt,
    createdAt: validated.createdAt,
    updatedAt: validated.updatedAt,
    deleted: validated.deleted,
  };
}
