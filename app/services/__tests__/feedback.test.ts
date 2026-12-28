jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_CUE_NAMES,
  CUE_TABLE,
  DEFAULT_USER_SETTINGS,
  HapticsService,
  MAX_CONCURRENT_VOICES,
  MotionService,
  SETTINGS_STORAGE_KEY,
  SettingsService,
  SoundService,
  createFeedbackDispatcher,
  resolveCueFilename,
  resolveReducedMotion,
  type AudioConfig,
  type AudioPlaybackRequest,
  type AudioPlayerAdapter,
  type HapticKind,
  type HapticsAdapter,
  type KeyValueStorage,
  type MotionAdapter,
  type ReducedMotionOverride,
} from '../index';

const AUDIO_DIR = path.resolve(__dirname, '../../assets/audio');

function createFakeAudioAdapter() {
  const configs: AudioConfig[] = [];
  const started: Array<{ req: AudioPlaybackRequest; onFinish: () => void }> = [];
  const stoppedVoiceIds: number[] = [];
  let stopAllCount = 0;

  const adapter: AudioPlayerAdapter = {
    configure(config) {
      configs.push(config);
    },
    start(req, onFinish) {
      started.push({ req, onFinish });
    },
    stop(voiceId) {
      stoppedVoiceIds.push(voiceId);
    },
    stopAll() {
      stopAllCount += 1;
    },
  };

  return {
    adapter,
    configs,
    started,
    stoppedVoiceIds,
    getStopAllCount: () => stopAllCount,
  };
}

function createFakeHapticsAdapter() {
  const triggered: Array<Exclude<HapticKind, 'none'>> = [];
  const adapter: HapticsAdapter = {
    trigger(kind) {
      triggered.push(kind);
    },
  };
  return { adapter, triggered };
}

function createFakeStorage(): KeyValueStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    async getItem(key) {
      return map.get(key) ?? null;
    },
    async setItem(key, value) {
      map.set(key, value);
    },
  };
}

describe('Phase 4 · Audio WAV assets', () => {
  it('contains all 31 valid 16-bit PCM mono 44.1 kHz WAV files', () => {
    const files = fs.readdirSync(AUDIO_DIR).filter((f) => f.endsWith('.wav')).sort();
    expect(files).toHaveLength(31);

    const expected = new Set<string>();
    for (const cue of ALL_CUE_NAMES) {
      if (cue === 'calibration_tick') {
        for (let lv = 1; lv <= 16; lv++) {
          expected.add(resolveCueFilename(cue, lv));
        }
      } else {
        expected.add(resolveCueFilename(cue));
      }
    }
    expect(files).toEqual([...expected].sort());

    for (const file of files) {
      const buf = fs.readFileSync(path.join(AUDIO_DIR, file));
      expect(buf.length).toBeGreaterThan(44);
      expect(buf.toString('ascii', 0, 4)).toBe('RIFF');
      expect(buf.toString('ascii', 8, 12)).toBe('WAVE');
      expect(buf.toString('ascii', 12, 16)).toBe('fmt ');
      expect(buf.readUInt16LE(20)).toBe(1); // PCM
      expect(buf.readUInt16LE(22)).toBe(1); // mono
      expect(buf.readUInt32LE(24)).toBe(44100);
      expect(buf.readUInt16LE(34)).toBe(16);
      expect(buf.toString('ascii', 36, 40)).toBe('data');
      const dataSize = buf.readUInt32LE(40);
      expect(dataSize).toBeGreaterThan(0);
      expect(buf.length).toBe(44 + dataSize);
    }
  });

  it('clamps calibration tick filenames to levels 1..16', () => {
    expect(resolveCueFilename('calibration_tick', 0)).toBe('cal-tick-01.wav');
    expect(resolveCueFilename('calibration_tick', 8)).toBe('cal-tick-08.wav');
    expect(resolveCueFilename('calibration_tick', 25)).toBe('cal-tick-16.wav');
  });
});

describe('Phase 4 · SoundService (Stage 4.1)', () => {
  it('configures silent-switch respect and blocks playback before first user gesture', () => {
    const fake = createFakeAudioAdapter();
    const sound = new SoundService({ adapter: fake.adapter });

    expect(fake.configs).toEqual([{ playsInSilentMode: false }]);
    expect(sound.play('set_ticked')).toBe(false);
    expect(fake.started).toHaveLength(0);

    sound.unlockFromGesture();
    expect(sound.play('set_ticked')).toBe(true);
    expect(fake.started).toHaveLength(1);
    expect(fake.started[0]?.req.filename).toBe('set-ticked.wav');
  });

  it('mutes and respects silent switch immediately', () => {
    const fake = createFakeAudioAdapter();
    const sound = new SoundService({ adapter: fake.adapter });
    sound.unlockFromGesture();

    expect(sound.play('engage')).toBe(true);
    sound.setMuted(true);
    expect(sound.getActiveVoiceCount()).toBe(0);
    expect(fake.getStopAllCount()).toBe(1);
    expect(sound.play('victory')).toBe(false);

    sound.setMuted(false);
    sound.setSilentSwitchSilent(true);
    expect(sound.play('victory')).toBe(false);
  });

  it('enforces 3-voice cap and preempts lowest-priority voice for priority-1 cues', () => {
    let t = 1000;
    const fake = createFakeAudioAdapter();
    const sound = new SoundService({ adapter: fake.adapter, now: () => (t += 10) });
    sound.unlockFromGesture();

    expect(MAX_CONCURRENT_VOICES).toBe(3);
    expect(sound.play('set_ticked')).toBe(true); // P3, voice 1
    expect(sound.play('set_unticked')).toBe(true); // P4, voice 2
    expect(sound.play('workout_complete')).toBe(true); // P2, voice 3
    expect(sound.getActiveVoiceCount()).toBe(3);

    // Non-priority-1 cue is dropped when full
    expect(sound.play('engage')).toBe(false);
    expect(fake.stoppedVoiceIds).toEqual([]);

    // Priority-1 cuts the P4 voice (voiceId 2)
    expect(sound.play('strike_contact')).toBe(true);
    expect(fake.stoppedVoiceIds).toEqual([2]);
    expect(sound.getActiveVoiceCount()).toBe(3);

    // Fill remaining slots with P1 so all 3 are P1
    expect(sound.play('victory')).toBe(true); // cuts P3 (voice 1)
    expect(sound.play('boss_timeout')).toBe(true); // cuts P2 (voice 3)
    expect(sound.getActiveVoiceCount()).toBe(3);
    expect(sound.play('threat_appears')).toBe(false); // all 3 are P1
  });

  it('suspends and stops active voices on background and never replays on resume', () => {
    const fake = createFakeAudioAdapter();
    const sound = new SoundService({ adapter: fake.adapter });
    sound.unlockFromGesture();

    expect(sound.play('engage')).toBe(true);
    sound.handleAppStateChange('background');
    expect(sound.isSuspended()).toBe(true);
    expect(sound.getActiveVoiceCount()).toBe(0);
    expect(sound.play('strike_contact')).toBe(false);

    const startedCountBeforeResume = fake.started.length;
    sound.handleAppStateChange('active');
    expect(sound.isSuspended()).toBe(false);
    expect(fake.started).toHaveLength(startedCountBeforeResume);
  });
});

describe('Phase 4 · Haptics, Motion, Settings & unified feedback (Stage 4.2)', () => {
  it('maps every cue in CUE_TABLE to the architecture haptic kind', () => {
    const fake = createFakeHapticsAdapter();
    const haptics = new HapticsService({ adapter: fake.adapter });

    expect(haptics.triggerForCue('boss_regen_tick')).toBe(false);
    expect(haptics.triggerForCue('regen_warning_10s')).toBe(false);
    expect(haptics.triggerForCue('strike_contact')).toBe(true);
    expect(haptics.triggerForCue('victory')).toBe(true);
    expect(haptics.triggerForCue('threat_appears')).toBe(true);
    expect(fake.triggered).toEqual([
      'impactHeavy',
      'notificationSuccess',
      'notificationWarning',
    ]);
    expect(CUE_TABLE.calibration_tick.haptic).toBe('selection');
  });

  it('evaluates full 3×2 reducedMotion truth table', () => {
    const cases: Array<[ReducedMotionOverride, boolean, boolean]> = [
      ['auto', false, false],
      ['auto', true, true],
      ['on', false, true],
      ['on', true, true],
      ['off', false, false],
      ['off', true, false],
    ];
    for (const [override, osValue, expected] of cases) {
      expect(resolveReducedMotion(override, osValue)).toBe(expected);
    }
  });

  it('subscribes to OS reduceMotion changes via MotionService', async () => {
    let listener: ((enabled: boolean) => void) | null = null;
    const adapter: MotionAdapter = {
      isReduceMotionEnabled: async () => false,
      subscribe(fn) {
        listener = fn;
        return () => {
          listener = null;
        };
      },
    };
    const motion = new MotionService({ adapter, override: 'auto' });
    const seen: boolean[] = [];
    motion.subscribe((val) => seen.push(val));

    await motion.init();
    expect(motion.reducedMotion).toBe(false);
    if (listener) {
      (listener as (enabled: boolean) => void)(true);
    }
    expect(motion.reducedMotion).toBe(true);
    motion.setOverride('off');
    expect(motion.reducedMotion).toBe(false);
    expect(seen).toEqual([true, false]);
    motion.dispose();
  });

  it('fires both sound and haptic even when reducedMotion is true', () => {
    const fakeAudio = createFakeAudioAdapter();
    const fakeHaptics = createFakeHapticsAdapter();
    const sound = new SoundService({ adapter: fakeAudio.adapter });
    const haptics = new HapticsService({ adapter: fakeHaptics.adapter });
    const dispatch = createFeedbackDispatcher({ sound, haptics });

    sound.unlockFromGesture();
    const result = dispatch('strike_contact', { reducedMotion: true });
    expect(result).toEqual({ soundPlayed: true, hapticTriggered: true });
    expect(fakeAudio.started).toHaveLength(1);
    expect(fakeHaptics.triggered).toEqual(['impactHeavy']);
  });

  it('persists and restores settings round-trip and recovers from malformed JSON', async () => {
    const storage = createFakeStorage();
    const settings = new SettingsService(storage);

    expect(await settings.load()).toEqual(DEFAULT_USER_SETTINGS);

    const updated = await settings.update({
      soundEnabled: false,
      reducedMotion: 'on',
      restDay: 'WED',
      reminderEnabled: true,
      reminderTime: '18:15',
    });
    expect(storage.map.has(SETTINGS_STORAGE_KEY)).toBe(true);

    const reloaded = new SettingsService(storage);
    expect(await reloaded.load()).toEqual(updated);

    storage.map.set(SETTINGS_STORAGE_KEY, '{not-json');
    expect(await reloaded.load()).toEqual(DEFAULT_USER_SETTINGS);
  });
});
