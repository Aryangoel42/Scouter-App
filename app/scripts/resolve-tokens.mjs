/* global console */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(appDir, '..');
const tokensPath = path.join(repoRoot, 'Scouter HUD', 'Scouter HUD', 'tokens.json');
const outPath = path.join(appDir, 'components', 'tokens.resolved.json');

const raw = JSON.parse(fs.readFileSync(tokensPath, 'utf8'));

function parsePx(value) {
  if (typeof value === 'number') return value;
  const trimmed = String(value).trim();
  if (trimmed === '0') return 0;
  const match = trimmed.match(/^(-?\d+(?:\.\d+)?)px$/);
  if (!match) throw new Error(`Expected px value, got "${value}"`);
  return Number(match[1]);
}

function parseNumber(value) {
  const n = Number(String(value).trim());
  if (Number.isNaN(n)) throw new Error(`Expected numeric value, got "${value}"`);
  return n;
}

// 1. Resolve color token aliases ({token-name}) deterministically
const rawColors = new Map(raw.color.tokens.map((t) => [t.name, t.value]));

function resolveColor(name, stack = []) {
  if (stack.includes(name)) {
    throw new Error(`Circular color token alias: ${[...stack, name].join(' -> ')}`);
  }
  const value = rawColors.get(name);
  if (value === undefined) {
    throw new Error(`Unknown color token alias: "${name}"`);
  }
  const aliasMatch = String(value).match(/^\{([^}]+)\}$/);
  if (aliasMatch) {
    return resolveColor(aliasMatch[1], [...stack, name]);
  }
  return value;
}

const colors = {};
for (const token of raw.color.tokens) {
  colors[token.name] = resolveColor(token.name);
}

// 2. Numeric scale groups
const mapPxGroup = (group) => {
  const out = {};
  for (const t of group.tokens) out[t.name] = parsePx(t.value);
  return out;
};

const spacing = mapPxGroup(raw.spacing);
const radius = mapPxGroup(raw.radius);
const bevels = mapPxGroup(raw.bevel);
const strokes = mapPxGroup(raw.stroke);
const scanline = mapPxGroup(raw.scanline);

const opacity = {};
for (const t of raw.opacity.tokens) {
  opacity[t.name] = parseNumber(t.value);
}

// 3. Glows / shadows (raw CSS strings preserved as metadata)
const shadow = {};
for (const t of raw.shadow.tokens) {
  shadow[t.name] = t.value;
}

// 4. Typography styles
const typeStyles = {};
for (const group of raw.type.groups) {
  for (const s of group.styles) {
    const entry = {
      family: group.family,
      fontSize: parsePx(s.fontSize),
      lineHeight: parsePx(s.lineHeight),
      fontWeight: String(s.fontWeight),
    };
    if (s.letterSpacing !== undefined) {
      entry.letterSpacing = parsePx(s.letterSpacing);
    }
    typeStyles[s.name] = entry;
  }
}

const resolved = {
  name: raw.name,
  version: raw.version,
  colors,
  spacing,
  radius,
  bevels,
  strokes,
  scanline,
  opacity,
  shadow,
  typeStyles,
};

fs.writeFileSync(outPath, `${JSON.stringify(resolved, null, 2)}\n`, 'utf8');
console.log(
  `Resolved ${Object.keys(colors).length} colors, ${Object.keys(typeStyles).length} type styles -> ${path.relative(repoRoot, outPath)}`
);
