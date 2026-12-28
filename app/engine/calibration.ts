import { getCalibrationConfig } from './content';
import type { CalibrationVectorInput, SagaTier, VectorKey, VectorLevels } from './types';

export type CalibrationInput = Record<VectorKey, CalibrationVectorInput>;

export interface CalibrationEvaluation {
  readonly vectorLevels: VectorLevels;
  readonly startingLevel: number;
  readonly power: number;
}

function clamp(min: number, max: number, value: number): number {
  return Math.min(max, Math.max(min, value));
}

export function vectorLevel(tier: SagaTier, value: number, cap: number): number {
  if (!Number.isInteger(tier) || tier < 1 || tier > 4) {
    throw new RangeError(`Tier must be an integer between 1 and 4 (received ${String(tier)}).`);
  }
  if (!Number.isFinite(cap) || cap <= 0) {
    throw new RangeError(`Cap must be a positive finite number (received ${String(cap)}).`);
  }
  if (!Number.isFinite(value)) {
    throw new RangeError(`Value must be a finite number (received ${String(value)}).`);
  }
  const sub = clamp(1, 4, Math.ceil((value / cap) * 4));
  return (tier - 1) * 4 + sub;
}

export function twoMoveVectorLevel(
  tier: SagaTier,
  a: number,
  capA: number,
  b: number,
  capB: number
): number {
  return Math.min(vectorLevel(tier, a, capA), vectorLevel(tier, b, capB));
}

export function startingLevel(vectors: VectorLevels): number {
  return Math.min(vectors.push, vectors.pull, vectors.legs, vectors.core);
}

export function power(level: number, vectorLevels: VectorLevels, lifetimeXP: number): number {
  const vectorSum =
    vectorLevels.push + vectorLevels.pull + vectorLevels.legs + vectorLevels.core;
  const safeLifetimeXP = Math.max(0, Math.round(lifetimeXP));
  return Math.round(level * 1150 + vectorSum * 65 + safeLifetimeXP);
}

function scoreVectorFromConfig(vector: VectorKey, input: CalibrationVectorInput): number {
  const config = getCalibrationConfig();
  const vectorConfig = config.vectors[vector];
  const tierConfig = vectorConfig.tiers.find((item) => item.tier === input.tier);
  if (!tierConfig) {
    throw new RangeError(`Invalid calibration tier ${String(input.tier)} for vector ${vector}.`);
  }
  if (tierConfig.twoMove !== null) {
    const secondValue = input.secondValue ?? 0;
    return twoMoveVectorLevel(
      input.tier,
      input.value,
      tierConfig.twoMove.moveA.cap,
      secondValue,
      tierConfig.twoMove.moveB.cap
    );
  }
  return vectorLevel(input.tier, input.value, vectorConfig.cap);
}

export function evaluateCalibration(input: CalibrationInput): CalibrationEvaluation {
  const vectorLevels: VectorLevels = {
    push: scoreVectorFromConfig('push', input.push),
    pull: scoreVectorFromConfig('pull', input.pull),
    legs: scoreVectorFromConfig('legs', input.legs),
    core: scoreVectorFromConfig('core', input.core),
  };
  const level = startingLevel(vectorLevels);
  return {
    vectorLevels,
    startingLevel: level,
    power: power(level, vectorLevels, 0),
  };
}
