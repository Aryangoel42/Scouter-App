import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');

const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

const failures = [];
const fail = (msg) => failures.push(msg);

// Hard-coded cross-check from Scouter HUD — UX Spec.pdf (pp. 8-9)
const UX_ROSTER = [
  { level: 1, short: 'BASE', full: 'Base Form', boss: 'Nappa', backdrop: 'Rocky Wasteland', maxHP: 1000, regenPerMin: 15, xpCap: 500 },
  { level: 2, short: 'KAIOKEN', full: 'Kaioken', boss: 'Vegeta (Scouter)', backdrop: 'Gizard Wasteland', maxHP: 1400, regenPerMin: 20, xpCap: 600 },
  { level: 3, short: 'FSSJ', full: 'False SSJ', boss: 'Lord Slug', backdrop: 'Frozen West City', maxHP: 1900, regenPerMin: 20, xpCap: 750 },
  { level: 4, short: 'SSJ 1', full: 'Super Saiyan 1', boss: 'Frieza (Full Power)', backdrop: 'Dying Namek', maxHP: 2500, regenPerMin: 25, xpCap: 1000 },
  { level: 5, short: 'SSJ G2', full: 'SSJ Grade 2', boss: 'Perfect Cell', backdrop: 'Hyperbolic Time Chamber', maxHP: 3500, regenPerMin: 40, xpCap: 1500 },
  { level: 6, short: 'S-KAIO', full: 'Super Kaioken', boss: 'Pikkon', backdrop: 'Other World Arena', maxHP: 4500, regenPerMin: 50, xpCap: 1800 },
  { level: 7, short: 'SSJ 2', full: 'Super Saiyan 2', boss: 'Majin Vegeta', backdrop: 'Rocky Canyons', maxHP: 5500, regenPerMin: 60, xpCap: 2200 },
  { level: 8, short: 'SSJ 3', full: 'Super Saiyan 3', boss: 'Majin Buu (Fat)', backdrop: 'West City Skies', maxHP: 6500, regenPerMin: 75, xpCap: 2500 },
  { level: 9, short: 'SSJ 4', full: 'Super Saiyan 4', boss: 'Baby Vegeta', backdrop: 'New Planet Plant', maxHP: 7500, regenPerMin: 90, xpCap: 3200 },
  { level: 10, short: 'SSG', full: 'SSJ God', boss: 'Beerus', backdrop: "Earth's Stratosphere", maxHP: 8500, regenPerMin: 110, xpCap: 4000 },
  { level: 11, short: 'SSB', full: 'SSJ Blue', boss: 'Golden Frieza', backdrop: 'Rocky Seashore', maxHP: 9500, regenPerMin: 130, xpCap: 5000 },
  { level: 12, short: 'SSB KK', full: 'SSB Kaioken', boss: 'Hit', backdrop: 'Nameless Planet Ring', maxHP: 10000, regenPerMin: 150, xpCap: 6000 },
  { level: 13, short: 'SSB EVO', full: 'SSB Evolution', boss: 'Merged Zamasu', backdrop: 'Ruined Future City', maxHP: 13000, regenPerMin: 180, xpCap: 7500 },
  { level: 14, short: 'UI SIGN', full: 'UI Sign', boss: 'Kefla', backdrop: 'Tournament Arena (Intact)', maxHP: 16500, regenPerMin: 220, xpCap: 9000 },
  { level: 15, short: 'MUI', full: 'Mastered UI', boss: 'Jiren', backdrop: 'Tournament Arena (Shattered)', maxHP: 20000, regenPerMin: 260, xpCap: 11000 },
  { level: 16, short: 'PUI', full: 'Perfected UI', boss: 'Planet-Eater Moro', backdrop: 'Destroyed Earth Crater', maxHP: 25000, regenPerMin: 300, xpCap: 15000 },
];

const levelsData = readJson('content/levels.json');
const levelsSchema = readJson('content/schema/levels.schema.json');
const calibrationData = readJson('content/calibration.json');
const calibrationSchema = readJson('content/schema/calibration.schema.json');

// 1. JSON Schema validation
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });

const validateLevels = ajv.compile(levelsSchema);
if (!validateLevels(levelsData)) {
  for (const err of validateLevels.errors ?? []) {
    fail(`levels.json schema error at ${err.instancePath || '/'}: ${err.message}`);
  }
}

const validateCalibration = ajv.compile(calibrationSchema);
if (!validateCalibration(calibrationData)) {
  for (const err of validateCalibration.errors ?? []) {
    fail(`calibration.json schema error at ${err.instancePath || '/'}: ${err.message}`);
  }
}

// 2. Exactly 16 levels, index match, tier formula
if (levelsData.levels.length !== 16) {
  fail(`Expected 16 levels, got ${levelsData.levels.length}`);
}

const seenIds = new Set();
let totalExercises = 0;

const checkExercise = (ex, ctx) => {
  totalExercises += 1;
  if (seenIds.has(ex.id)) {
    fail(`Duplicate exercise id "${ex.id}" (${ctx})`);
  }
  seenIds.add(ex.id);

  const hasReps = Object.prototype.hasOwnProperty.call(ex, 'reps');
  const hasSeconds = Object.prototype.hasOwnProperty.call(ex, 'seconds');
  if (hasReps === hasSeconds) {
    fail(`Exercise "${ex.id}" must have exactly one of reps or seconds (${ctx})`);
  }
  if (!Number.isInteger(ex.sets) || ex.sets < 1) {
    fail(`Exercise "${ex.id}" must have sets >= 1 (${ctx})`);
  }
  if (Object.prototype.hasOwnProperty.call(ex, 'lastSetReps') && ex.column !== 'rope') {
    fail(`Exercise "${ex.id}" has lastSetReps outside rope column`);
  }
  if (Object.prototype.hasOwnProperty.call(ex, 'tier1Substitute') && ex.column !== 'ladder') {
    fail(`Exercise "${ex.id}" has tier1Substitute outside ladder column`);
  }
};

for (const ex of levelsData.weekly.warmup) checkExercise(ex, 'weekly.warmup');
for (const ex of levelsData.weekly.thursdayLadder) checkExercise(ex, 'weekly.thursdayLadder');

levelsData.levels.forEach((lv, idx) => {
  const expectedLevel = idx + 1;
  const expectedTier = Math.ceil(expectedLevel / 4);
  if (lv.level !== expectedLevel) {
    fail(`Level at index ${idx} has level=${lv.level}, expected ${expectedLevel}`);
  }
  if (lv.tier !== expectedTier) {
    fail(`LV ${lv.level} has tier=${lv.tier}, expected ${expectedTier}`);
  }

  // 3. UX Spec roster cross-check
  const ref = UX_ROSTER[idx];
  if (ref) {
    const checks = [
      ['form.short', lv.form.short, ref.short],
      ['form.full', lv.form.full, ref.full],
      ['boss.name', lv.boss.name, ref.boss],
      ['boss.maxHP', lv.boss.maxHP, ref.maxHP],
      ['boss.regenPerMin', lv.boss.regenPerMin, ref.regenPerMin],
      ['xpCap', lv.xpCap, ref.xpCap],
      ['backdrop', lv.backdrop, ref.backdrop],
    ];
    for (const [field, actual, expected] of checks) {
      if (actual !== expected) {
        fail(`LV ${lv.level} ${field} mismatch: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
      }
    }
  }

  // 4. Exercises & unique ids
  for (const ex of lv.main) checkExercise(ex, `LV ${lv.level} main`);
  for (const ex of lv.tuesday.rope) checkExercise(ex, `LV ${lv.level} tuesday.rope`);

  // 5. Primary rules
  for (const col of ['push1', 'pull', 'legs']) {
    const inCol = lv.main.filter((x) => x.column === col);
    const primaries = inCol.filter((x) => x.primary);
    const firstRep = inCol.find((x) => Object.prototype.hasOwnProperty.call(x, 'reps'));
    if (primaries.length !== 1) {
      fail(`LV ${lv.level} column ${col} must have exactly 1 primary, got ${primaries.length}`);
    } else if (!firstRep || primaries[0].id !== firstRep.id) {
      fail(`LV ${lv.level} column ${col} primary "${primaries[0].id}" is not the first rep-based exercise ("${firstRep?.id ?? 'none'}")`);
    }
  }
  for (const ex of lv.main) {
    if (ex.primary && !['push1', 'pull', 'legs'].includes(ex.column)) {
      fail(`LV ${lv.level} exercise "${ex.id}" in column ${ex.column} must not be primary`);
    }
  }
  for (const ex of lv.tuesday.rope) {
    if (ex.primary) {
      fail(`LV ${lv.level} rope exercise "${ex.id}" must not be primary`);
    }
  }

  // 6. Tuesday halfVolume and rope options
  const expectedHalf = ['push1', 'push2', 'pull', 'legs'].map((col) => {
    const first = lv.main.find((x) => x.column === col);
    return first?.id ?? null;
  });
  if (expectedHalf.some((id) => !id)) {
    fail(`LV ${lv.level} is missing one of push1/push2/pull/legs for tuesday.halfVolume`);
  } else if (JSON.stringify(lv.tuesday.halfVolume) !== JSON.stringify(expectedHalf)) {
    fail(`LV ${lv.level} tuesday.halfVolume mismatch: got ${JSON.stringify(lv.tuesday.halfVolume)}, expected ${JSON.stringify(expectedHalf)}`);
  }

  if (lv.level === 8 && lv.tuesday.rope.length !== 2) {
    fail(`LV 8 must have exactly 2 rope options, got ${lv.tuesday.rope.length}`);
  } else if (lv.level !== 8 && lv.tuesday.rope.length !== 1) {
    fail(`LV ${lv.level} must have exactly 1 rope option, got ${lv.tuesday.rope.length}`);
  }
});

// 7. Strike damage math
for (const [tier, buttons] of Object.entries(levelsData.strikeBundles)) {
  for (const btn of buttons) {
    const expected = btn.reps * btn.dmgPerRep;
    if (btn.damage !== expected) {
      fail(`Strike bundle T${tier} ${btn.label} damage=${btn.damage}, expected ${expected} (${btn.reps} * ${btn.dmgPerRep})`);
    }
  }
}

// 8. Calibration formula checks
const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));
const vectorLevel = (tier, value, cap) => (tier - 1) * 4 + clamp(1, 4, Math.ceil((value / cap) * 4));
const twoMoveVectorLevel = (tier, a, capA, b, capB) => Math.min(vectorLevel(tier, a, capA), vectorLevel(tier, b, capB));
const computePower = (level, vecs, lifetimeXP = 0) => level * 1150 + vecs.reduce((s, v) => s + v, 0) * 65 + lifetimeXP;

const d = calibrationData.defaults;
const v = calibrationData.vectors;
const scoreVector = (key) => {
  const inp = d[key];
  const def = v[key];
  const tierEntry = def.tiers.find((t) => t.tier === inp.tier);
  if (!tierEntry) {
    fail(`Calibration default for ${key} references unknown tier ${inp.tier}`);
    return 1;
  }
  if (tierEntry.twoMove) {
    return twoMoveVectorLevel(inp.tier, inp.value, tierEntry.twoMove.moveA.cap, inp.secondValue ?? 0, tierEntry.twoMove.moveB.cap);
  }
  return vectorLevel(inp.tier, inp.value, def.cap);
};

const defaultScores = ['push', 'pull', 'legs', 'core'].map(scoreVector);
const defaultStartLevel = Math.min(...defaultScores);
const defaultPower = computePower(defaultStartLevel, defaultScores, 0);

if (defaultStartLevel !== 8) {
  fail(`Calibration defaults produced starting level ${defaultStartLevel} (scores=${JSON.stringify(defaultScores)}), expected 8`);
}
if (defaultPower !== 11280) {
  fail(`Calibration defaults produced power ${defaultPower}, expected 11280`);
}

// Push 24 with dips 0 at T2 -> push vector level 5
const pushT2 = v.push.tiers.find((t) => t.tier === 2);
if (!pushT2?.twoMove) {
  fail('Calibration push T2 must be a two-move tier');
} else {
  const pushDipZero = twoMoveVectorLevel(2, 24, pushT2.twoMove.moveA.cap, 0, pushT2.twoMove.moveB.cap);
  if (pushDipZero !== 5) {
    fail(`Calibration T2 push=24, dips=0 gave vector level ${pushDipZero}, expected 5`);
  }
}

if (failures.length > 0) {
  console.error(`VALIDATION FAILED (${failures.length} error(s)):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

console.log(`OK: 16 levels, ${totalExercises} exercises`);
