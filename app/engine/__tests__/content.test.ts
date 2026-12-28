import {
  getAllLevels,
  getCalibrationConfig,
  getFormName,
  getLevel,
  getStrikeBundles,
  getTier,
  getWeeklySchedule,
} from '../content';

const EXPECTED_FORMS: ReadonlyArray<readonly [number, string, string]> = [
  [1, 'BASE', 'Base Form'],
  [2, 'KAIOKEN', 'Kaioken'],
  [3, 'FSSJ', 'False SSJ'],
  [4, 'SSJ 1', 'Super Saiyan 1'],
  [5, 'SSJ G2', 'SSJ Grade 2'],
  [6, 'S-KAIO', 'Super Kaioken'],
  [7, 'SSJ 2', 'Super Saiyan 2'],
  [8, 'SSJ 3', 'Super Saiyan 3'],
  [9, 'SSJ 4', 'Super Saiyan 4'],
  [10, 'SSG', 'SSJ God'],
  [11, 'SSB', 'SSJ Blue'],
  [12, 'SSB KK', 'SSB Kaioken'],
  [13, 'SSB EVO', 'SSB Evolution'],
  [14, 'UI SIGN', 'UI Sign'],
  [15, 'MUI', 'Mastered UI'],
  [16, 'PUI', 'Perfected UI'],
];

describe('Stage 2.1 · content loader', () => {
  it('loads all 16 levels with exact form names, tiers, and bosses', () => {
    const all = getAllLevels();
    expect(all).toHaveLength(16);

    for (const [n, expectedShort, expectedFull] of EXPECTED_FORMS) {
      const level = getLevel(n);
      expect(level.level).toBe(n);
      expect(getTier(n)).toBe(Math.ceil(n / 4));
      expect(level.tier).toBe(getTier(n));
      expect(getFormName(n, 'short')).toBe(expectedShort);
      expect(getFormName(n, 'full')).toBe(expectedFull);
      expect(level.main.length).toBeGreaterThan(0);
      expect(level.boss.maxHP).toBeGreaterThanOrEqual(1000);
      expect(level.xpCap).toBeGreaterThanOrEqual(500);
    }

    expect(getLevel(1).boss.name).toBe('Nappa');
    expect(getLevel(8).boss.name).toBe('Majin Buu (Fat)');
    expect(getLevel(8).boss.maxHP).toBe(6500);
    expect(getLevel(8).xpCap).toBe(2500);
    expect(getLevel(16).boss.name).toBe('Planet-Eater Moro');
    expect(getLevel(16).boss.maxHP).toBe(25000);
    expect(getLevel(16).xpCap).toBe(15000);
  });

  it('throws RangeError for levels outside 1–16 or non-integers', () => {
    for (const invalid of [0, 17, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => getLevel(invalid)).toThrow(RangeError);
      expect(() => getTier(invalid)).toThrow(RangeError);
      expect(() => getFormName(invalid, 'short')).toThrow(RangeError);
      expect(() => getFormName(invalid, 'full')).toThrow(RangeError);
    }
  });

  it('exposes strike bundles for tiers 1–4 and throws outside 1–4', () => {
    expect(getStrikeBundles(1)).toHaveLength(4);
    expect(getStrikeBundles(2).map((b) => b.damage)).toEqual([250, 250, 125, 50]);
    expect(getStrikeBundles(4).map((b) => b.damage)).toEqual([500, 500, 300, 150]);

    expect(() => getStrikeBundles(0)).toThrow(RangeError);
    expect(() => getStrikeBundles(5)).toThrow(RangeError);
    expect(() => getStrikeBundles(2.5)).toThrow(RangeError);
  });

  it('exposes weekly schedule and calibration config', () => {
    const weekly = getWeeklySchedule();
    expect(weekly.restDayDefault).toBe('SAT');
    expect(weekly.warmupBonusXP).toBe(25);
    expect(weekly.mobilityXP).toBe(25);
    expect(weekly.ladderPbBonusXP).toBe(150);
    expect(weekly.warmup).toHaveLength(3);
    expect(weekly.thursdayLadder).toHaveLength(6);

    const calibration = getCalibrationConfig();
    expect(calibration.version).toBe(1);
    expect(calibration.vectors.push.cap).toBe(30);
    expect(calibration.vectors.pull.cap).toBe(15);
    expect(calibration.vectors.legs.cap).toBe(40);
    expect(calibration.vectors.core.cap).toBe(60);
  });
});
