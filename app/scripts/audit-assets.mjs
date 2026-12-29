/* global console, process */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(appDir, '..');

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

const assetsTs = fs.readFileSync(path.join(appDir, 'components', 'assets.ts'), 'utf8');
const cuesTs = fs.readFileSync(path.join(appDir, 'services', 'cues.ts'), 'utf8');
const appJsonText = fs.readFileSync(path.join(appDir, 'app.json'), 'utf8');
const legalMd = fs.readFileSync(path.join(repoRoot, 'docs', 'legal.md'), 'utf8');

const artDir = path.join(appDir, 'assets', 'art');
const audioDir = path.join(appDir, 'assets', 'audio');
const brandingDir = path.join(appDir, 'assets', 'branding');

const unreferenced = [];

// 1. Every art file under app/assets/art/** must be imported in app/components/assets.ts
const artFiles = walkFiles(artDir);
for (const file of artFiles) {
  const rel = path.relative(artDir, file).replace(/\\/g, '/');
  if (!assetsTs.includes(rel)) {
    unreferenced.push(`assets/art/${rel}`);
  }
}

// 2. Every audio cue WAV under app/assets/audio/** must be referenced by app/services/cues.ts
const audioFiles = walkFiles(audioDir);
for (const file of audioFiles) {
  const name = path.basename(file);
  const isCalTick = /^cal-tick-(0[1-9]|1[0-6])\.wav$/.test(name);
  const referenced = isCalTick
    ? cuesTs.includes('cal-tick-')
    : cuesTs.includes(name);
  if (!referenced) {
    unreferenced.push(`assets/audio/${name}`);
  }
}

// 3. Every branding asset under app/assets/branding/** must be referenced in app.json
//    (or explicitly documented master/store icons in branding/)
const APPROVED_BRANDING_EXTRAS = new Set([
  'scouter-app-icon-store-1024.png',
  'scouter-symbol.svg',
]);
const brandingFiles = walkFiles(brandingDir);
for (const file of brandingFiles) {
  const name = path.basename(file);
  if (!appJsonText.includes(name) && !APPROVED_BRANDING_EXTRAS.has(name)) {
    unreferenced.push(`assets/branding/${name}`);
  }
}

// 4. Confirm L1 release decision in docs/legal.md
const isPersonalBuild = /personal build for now/i.test(legalMd);
if (!isPersonalBuild) {
  console.warn('WARNING: docs/legal.md does not record "Personal build for now" (L1).');
}

if (unreferenced.length > 0) {
  console.error('Unused assets found in app/assets/:');
  for (const item of unreferenced) console.error(`  - ${item}`);
  process.exit(1);
}

console.log(
  `ASSET_AUDIT_OK: art=${artFiles.length}, audio=${audioFiles.length}, branding=${brandingFiles.length}, unused=0, l1_personal_build=${isPersonalBuild}`
);
