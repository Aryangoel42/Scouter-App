import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'content/levels.json'), 'utf8'));

const padL = (s, n) => String(s).padStart(n);
const padR = (s, n) => String(s).padEnd(n);

const header = [
  padR('LV', 3),
  padR('T', 2),
  padR('Boss', 20),
  padL('MaxHP', 7),
  padL('Regen/m', 8),
  padL('PUSH', 6),
  padL('DIP', 6),
  padL('PULL', 6),
  padL('ROPE', 6),
].join(' ');

console.log(header);
console.log('-'.repeat(header.length));

for (const lv of data.levels) {
  const buttons = data.strikeBundles[String(lv.tier)];
  const byLabel = Object.fromEntries(buttons.map((b) => [b.label, b]));
  const strikes = (label) => Math.ceil(lv.boss.maxHP / byLabel[label].damage);

  const row = [
    padR(lv.level, 3),
    padR(`T${lv.tier}`, 2),
    padR(lv.boss.name, 20),
    padL(lv.boss.maxHP.toLocaleString('en-US'), 7),
    padL(`+${lv.boss.regenPerMin}`, 8),
    padL(strikes('PUSH'), 6),
    padL(strikes('DIP'), 6),
    padL(strikes('PULL'), 6),
    padL(strikes('ROPE'), 6),
  ].join(' ');
  console.log(row);
}

console.log('');
console.log('Note: After LV 16, each clear re-arms Planet-Eater Moro with +10% HP per clear (no regen assumed above).');
