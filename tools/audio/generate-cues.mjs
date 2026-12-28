import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.resolve(__dirname, '../../app/assets/audio');

const SAMPLE_RATE = 44100;
const CHANNELS = 1;
const BITS_PER_SAMPLE = 16;
const AMPLITUDE = 0.25;

/**
 * Render one or more sequential square-wave note frequencies across totalMs
 * into a 16-bit PCM mono 44.1 kHz RIFF/WAVE Buffer.
 */
function renderSquareWav(freqs, totalMs) {
  const totalSamples = Math.max(1, Math.round((SAMPLE_RATE * totalMs) / 1000));
  const dataSize = totalSamples * CHANNELS * (BITS_PER_SAMPLE / 8);
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // fmt sub-chunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  buffer.writeUInt16LE(CHANNELS, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * CHANNELS * (BITS_PER_SAMPLE / 8), 28);
  buffer.writeUInt16LE(CHANNELS * (BITS_PER_SAMPLE / 8), 32);
  buffer.writeUInt16LE(BITS_PER_SAMPLE, 34);

  // data sub-chunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  const noteCount = freqs.length;
  const samplesPerNote = totalSamples / noteCount;
  const fadeSamples = Math.min(88, Math.floor(samplesPerNote * 0.1)); // <= 2ms click guard

  let phase = 0;
  for (let i = 0; i < totalSamples; i++) {
    const noteIndex = Math.min(noteCount - 1, Math.floor(i / samplesPerNote));
    const freq = freqs[noteIndex];
    const localPos = i - noteIndex * samplesPerNote;

    phase += freq / SAMPLE_RATE;
    const raw = (phase - Math.floor(phase)) < 0.5 ? 1 : -1;

    // Gentle short fade in/out per note to prevent clicks
    let env = 1;
    if (localPos < fadeSamples) {
      env = localPos / fadeSamples;
    } else if (samplesPerNote - localPos < fadeSamples) {
      env = Math.max(0, (samplesPerNote - localPos) / fadeSamples);
    }

    const sample = Math.max(-1, Math.min(1, raw * env * AMPLITUDE));
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }

  return buffer;
}

const CUE_SPECS = [
  { file: 'set-ticked.wav', freqs: [988], ms: 70 },
  { file: 'set-unticked.wav', freqs: [440], ms: 50 },
  { file: 'workout-complete.wav', freqs: [1319], ms: 160 },
  ...Array.from({ length: 16 }, (_, idx) => {
    const level = idx + 1;
    const padded = String(level).padStart(2, '0');
    return {
      file: `cal-tick-${padded}.wav`,
      freqs: [440 + level * 40],
      ms: 40,
    };
  }),
  { file: 'calibration-lock.wav', freqs: [1175], ms: 160 },
  { file: 'engage.wav', freqs: [523], ms: 120 },
  { file: 'strike-contact.wav', freqs: [196], ms: 90 },
  { file: 'strike-undo.wav', freqs: [260, 196], ms: 80 },
  { file: 'boss-regen-tick.wav', freqs: [165, 131], ms: 80 },
  { file: 'regen-warning-10s.wav', freqs: [880], ms: 40 },
  { file: 'boss-timeout.wav', freqs: [300, 150], ms: 250 },
  { file: 'victory.wav', freqs: [1568], ms: 300 },
  { file: 'threat-appears.wav', freqs: [784, 587, 784, 587], ms: 400 },
  { file: 'fatigue-alert.wav', freqs: [330, 220], ms: 200 },
  { file: 'fatigue-cleared.wav', freqs: [1175], ms: 160 },
  { file: 'hold-complete.wav', freqs: [1175], ms: 160 },
];

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const spec of CUE_SPECS) {
  const buf = renderSquareWav(spec.freqs, spec.ms);
  fs.writeFileSync(path.join(OUT_DIR, spec.file), buf);
}
console.log(`Generated ${CUE_SPECS.length} WAV files in ${OUT_DIR}`);
