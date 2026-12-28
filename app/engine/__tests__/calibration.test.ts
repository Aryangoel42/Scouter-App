import {
  evaluateCalibration,
  power,
  startingLevel,
  twoMoveVectorLevel,
  vectorLevel,
} from '../calibration';
import { getCalibrationConfig } from '../content';

describe('Stage 2.2 · calibration and power', () => {
  it('matches UX Spec LV 8 / 11,280 example with default Tier 2 inputs', () => {
    const push = twoMoveVectorLevel(2, 24, 30, 12, 15);
    const pull = vectorLevel(2, 12, 15);
    const legs = twoMoveVectorLevel(2, 32, 40, 24, 30);
    const core = vectorLevel(2, 50, 60);

    expect({ push, pull, legs, core }).toEqual({
      push: 8,
      pull: 8,
      legs: 8,
      core: 8,
    });

    const vectors = { push, pull, legs, core };
    const lvl = startingLevel(vectors);
    expect(lvl).toBe(8);
    expect(power(lvl, vectors, 0)).toBe(11280);

    const evaluated = evaluateCalibration(getCalibrationConfig().defaults);
    expect(evaluated).toEqual({
      vectorLevels: { push: 8, pull: 8, legs: 8, core: 8 },
      startingLevel: 8,
      power: 11280,
    });
  });

  it('clamps value 0, negative values, and values above cap/slider max', () => {
    // Value 0 clamps to sub-level 1 of the tier
    expect(vectorLevel(1, 0, 30)).toBe(1);
    expect(vectorLevel(2, 0, 15)).toBe(5);
    expect(vectorLevel(3, 0, 40)).toBe(9);
    expect(vectorLevel(4, 0, 60)).toBe(13);

    // Negative values also clamp to sub-level 1
    expect(vectorLevel(2, -5, 30)).toBe(5);

    // Values above cap and above slider max clamp to sub-level 4
    expect(vectorLevel(1, 40, 30)).toBe(4);
    expect(vectorLevel(2, 999, 30)).toBe(8);
    expect(vectorLevel(4, 90, 60)).toBe(16);
  });

  it('takes the lower move score on two-move tiers (push-ups 25 + dips 0 -> LV 5)', () => {
    // 25/30 floor push-ups at T2 = LV 8; 0/15 dips at T2 = LV 5 -> min = 5
    expect(twoMoveVectorLevel(2, 25, 30, 0, 15)).toBe(5);

    const evaluated = evaluateCalibration({
      push: { tier: 2, value: 25, secondValue: 0 },
      pull: { tier: 2, value: 12 },
      legs: { tier: 2, value: 32, secondValue: 24 },
      core: { tier: 2, value: 50 },
    });
    expect(evaluated.vectorLevels.push).toBe(5);
    expect(evaluated.startingLevel).toBe(5);

    // Legs T1 Squat + Single-unders: 40 squats (LV 4) + 10 singles (LV 1) -> LV 1
    expect(twoMoveVectorLevel(1, 40, 40, 10, 100)).toBe(1);
  });

  it('computes weakest-link startingLevel and live power including lifetimeXP', () => {
    const vectors = { push: 12, pull: 4, legs: 10, core: 9 };
    expect(startingLevel(vectors)).toBe(4);

    // LV 8 Day 1 + 1 set (+10 XP) = 11,290
    expect(power(8, { push: 8, pull: 8, legs: 8, core: 8 }, 10)).toBe(11290);

    // LV 16 veteran with 94,240 lifetimeXP = 116,800
    expect(power(16, { push: 16, pull: 16, legs: 16, core: 16 }, 94240)).toBe(116800);
  });

  it('throws RangeError on invalid cap or tier', () => {
    expect(() => vectorLevel(1, 10, 0)).toThrow(RangeError);
    expect(() => vectorLevel(1, 10, -10)).toThrow(RangeError);
    expect(() => vectorLevel(1, Number.NaN, 30)).toThrow(RangeError);
  });
});
