import { getLevel, getWeeklySchedule } from './content';
import type {
  DayKey,
  DayMode,
  Exercise,
  Weekday,
  WorkoutExercise,
  WorkoutPlan,
} from './types';

const DAY_KEY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const ROLLOVER_OFFSET_MS = 4 * 60 * 60 * 1000;
const WEEKDAYS_BY_UTC_DAY: readonly Weekday[] = [
  'SUN',
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Converts a UTC epoch millisecond timestamp + local UTC offset (minutes ahead of UTC,
 * e.g. -300 for UTC-5, +330 for UTC+5:30) into a Scouter DayKey (`YYYY-MM-DD`)
 * using the 04:00 local rollover boundary (00:00–03:59 belongs to the previous day).
 */
export function dayKey(timestampMs: number, utcOffsetMinutes: number): DayKey {
  if (!Number.isFinite(timestampMs) || !Number.isFinite(utcOffsetMinutes)) {
    throw new RangeError('timestampMs and utcOffsetMinutes must be finite numbers.');
  }
  const localShiftedMs = timestampMs + utcOffsetMinutes * 60_000 - ROLLOVER_OFFSET_MS;
  const shiftedDate = new Date(localShiftedMs);
  const year = shiftedDate.getUTCFullYear();
  const month = shiftedDate.getUTCMonth() + 1;
  const day = shiftedDate.getUTCDate();
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

export function weekdayOf(key: DayKey): Weekday {
  const match = DAY_KEY_REGEX.exec(key);
  if (!match) {
    throw new RangeError(`Invalid DayKey "${key}". Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    throw new RangeError(`Invalid calendar date in DayKey "${key}".`);
  }
  const weekday = WEEKDAYS_BY_UTC_DAY[utcDate.getUTCDay()];
  if (!weekday) {
    throw new RangeError(`Could not determine weekday for DayKey "${key}".`);
  }
  return weekday;
}

function toWorkoutExercise(exercise: Exercise, optional: boolean): WorkoutExercise {
  return {
    ...exercise,
    optional,
  };
}

function resolveEffectiveWeekday(weekday: Weekday, restDay: Weekday): Weekday {
  if (weekday === restDay) {
    return 'SAT';
  }
  if (restDay !== 'SAT' && weekday === 'SAT') {
    return restDay;
  }
  return weekday;
}

function modeForEffectiveWeekday(effectiveWeekday: Weekday): DayMode {
  switch (effectiveWeekday) {
    case 'MON':
    case 'WED':
    case 'FRI':
      return 'main';
    case 'TUE':
      return 'rope';
    case 'THU':
      return 'ladder';
    case 'SAT':
      return 'rest';
    case 'SUN':
      return 'run';
  }
}

export function workoutFor(
  key: DayKey,
  level: number,
  restDay: Weekday = 'SAT'
): WorkoutPlan {
  const weekday = weekdayOf(key);
  const levelData = getLevel(level);
  const weekly = getWeeklySchedule();
  const effectiveWeekday = resolveEffectiveWeekday(weekday, restDay);
  const mode = modeForEffectiveWeekday(effectiveWeekday);

  const warmup =
    mode === 'main' || mode === 'rope' || mode === 'ladder'
      ? weekly.warmup.map((ex) => toWorkoutExercise(ex, true))
      : [];

  if (mode === 'main') {
    return {
      dayKey: key,
      weekday,
      effectiveWeekday,
      level: levelData.level,
      tier: levelData.tier,
      mode,
      warmup,
      exercises: levelData.main.map((ex) => toWorkoutExercise(ex, false)),
      ropeOptions: [],
      sunday: null,
    };
  }

  if (mode === 'rope') {
    const ropeOptions = levelData.tuesday.rope.map((ex) => toWorkoutExercise(ex, false));
    const mainById = new Map<string, Exercise>(levelData.main.map((ex) => [ex.id, ex]));
    const halfVolumeExercises: WorkoutExercise[] = levelData.tuesday.halfVolume.map((id) => {
      const base = mainById.get(id);
      if (!base) {
        throw new Error(`Missing halfVolume exercise "${id}" in LV ${levelData.level}.`);
      }
      return {
        ...base,
        sets: Math.ceil(base.sets / 2),
        optional: false,
      };
    });
    const defaultRope = ropeOptions[0];
    const exercises = defaultRope ? [defaultRope, ...halfVolumeExercises] : halfVolumeExercises;
    return {
      dayKey: key,
      weekday,
      effectiveWeekday,
      level: levelData.level,
      tier: levelData.tier,
      mode,
      warmup,
      exercises,
      ropeOptions,
      sunday: null,
    };
  }

  if (mode === 'ladder') {
    const ladderExercises: WorkoutExercise[] = weekly.thursdayLadder.map((ex) => {
      if (levelData.tier === 1 && ex.tier1Substitute) {
        return {
          ...ex,
          name: ex.tier1Substitute.name,
          reps: ex.tier1Substitute.reps,
          optional: false,
        };
      }
      return toWorkoutExercise(ex, false);
    });
    return {
      dayKey: key,
      weekday,
      effectiveWeekday,
      level: levelData.level,
      tier: levelData.tier,
      mode,
      warmup,
      exercises: ladderExercises,
      ropeOptions: [],
      sunday: null,
    };
  }

  if (mode === 'run') {
    return {
      dayKey: key,
      weekday,
      effectiveWeekday,
      level: levelData.level,
      tier: levelData.tier,
      mode,
      warmup: [],
      exercises: [],
      ropeOptions: [],
      sunday: levelData.sunday,
    };
  }

  return {
    dayKey: key,
    weekday,
    effectiveWeekday,
    level: levelData.level,
    tier: levelData.tier,
    mode: 'rest',
    warmup: [],
    exercises: [],
    ropeOptions: [],
    sunday: null,
  };
}
