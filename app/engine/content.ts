import levelsJson from '../content/levels.json';
import calibrationJson from '../content/calibration.json';
import type {
  CalibrationConfig,
  Level,
  LevelNumber,
  LevelsFile,
  SagaTier,
  StrikeBundle,
  WeeklySchedule,
} from './types';

const LEVELS_DATA = levelsJson as unknown as LevelsFile;
const CALIBRATION_DATA = calibrationJson as unknown as CalibrationConfig;

if (LEVELS_DATA.levels.length !== 16) {
  throw new Error(
    `Expected exactly 16 levels in content/levels.json, found ${LEVELS_DATA.levels.length}.`
  );
}

function assertValidLevel(n: number): asserts n is LevelNumber {
  if (!Number.isInteger(n) || n < 1 || n > 16) {
    throw new RangeError(`Level must be an integer between 1 and 16 (received ${String(n)}).`);
  }
}

function assertValidTier(tier: number): asserts tier is SagaTier {
  if (!Number.isInteger(tier) || tier < 1 || tier > 4) {
    throw new RangeError(`Tier must be an integer between 1 and 4 (received ${String(tier)}).`);
  }
}

export function getAllLevels(): readonly Level[] {
  return LEVELS_DATA.levels;
}

export function getLevel(n: number): Level {
  assertValidLevel(n);
  const found = LEVELS_DATA.levels[n - 1];
  if (!found || found.level !== n) {
    throw new RangeError(`Level ${n} not found in content/levels.json.`);
  }
  return found;
}

export function getTier(n: number): SagaTier {
  assertValidLevel(n);
  return Math.ceil(n / 4) as SagaTier;
}

export function getFormName(n: number, variant: 'short' | 'full' = 'short'): string {
  const level = getLevel(n);
  return variant === 'full' ? level.form.full : level.form.short;
}

export function getStrikeBundles(tier: number): readonly StrikeBundle[] {
  assertValidTier(tier);
  const key = String(tier) as '1' | '2' | '3' | '4';
  return LEVELS_DATA.strikeBundles[key];
}

export function getWeeklySchedule(): WeeklySchedule {
  return LEVELS_DATA.weekly;
}

export function getCalibrationConfig(): CalibrationConfig {
  return CALIBRATION_DATA;
}
