import { CUE_TABLE, resolveCueFilename, type CueName, type CuePriority } from './cues';

export const MAX_CONCURRENT_VOICES = 3;

export type AppLifecycleState = 'active' | 'inactive' | 'background';

export interface AudioConfig {
  /** Must remain false so hardware silent switch suppresses playback (T5). */
  readonly playsInSilentMode: boolean;
}

export interface AudioPlaybackRequest {
  readonly voiceId: number;
  readonly cueName: CueName;
  readonly filename: string;
  readonly priority: CuePriority;
  readonly durationMs: number;
}

export interface AudioPlayerAdapter {
  configure(config: AudioConfig): void;
  start(request: AudioPlaybackRequest, onFinish: () => void): void;
  stop(voiceId: number): void;
  stopAll(): void;
}

interface ActiveVoice {
  readonly voiceId: number;
  readonly cueName: CueName;
  readonly priority: CuePriority;
  readonly startedAt: number;
}

export class NoopAudioPlayerAdapter implements AudioPlayerAdapter {
  configure(): void {}
  start(): void {}
  stop(): void {}
  stopAll(): void {}
}

export interface SoundServiceOptions {
  readonly adapter?: AudioPlayerAdapter;
  readonly now?: () => number;
}

export class SoundService {
  private readonly adapter: AudioPlayerAdapter;
  private readonly now: () => number;
  private unlocked = false;
  private muted = false;
  private silentSwitchSilent = false;
  private suspended = false;
  private nextVoiceId = 1;
  private activeVoices: ActiveVoice[] = [];

  constructor(options: SoundServiceOptions = {}) {
    this.adapter = options.adapter ?? new NoopAudioPlayerAdapter();
    this.now = options.now ?? (() => Date.now());
    this.adapter.configure({ playsInSilentMode: false });
  }

  /**
   * Call on the first user gesture before any cue is allowed to play (T5).
   */
  unlockFromGesture(): void {
    this.unlocked = true;
  }

  isUnlocked(): boolean {
    return this.unlocked;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopAllVoices();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setSilentSwitchSilent(silent: boolean): void {
    this.silentSwitchSilent = silent;
    if (silent) {
      this.stopAllVoices();
    }
  }

  isSuspended(): boolean {
    return this.suspended;
  }

  getActiveVoiceCount(): number {
    return this.activeVoices.length;
  }

  handleAppStateChange(state: AppLifecycleState): void {
    if (state === 'background' || state === 'inactive') {
      this.suspended = true;
      this.stopAllVoices();
    } else {
      // Never replay queued cues on resume (T5).
      this.suspended = false;
    }
  }

  play(cueName: CueName, calibrationLevel?: number): boolean {
    if (!this.unlocked || this.muted || this.silentSwitchSilent || this.suspended) {
      return false;
    }

    const spec = CUE_TABLE[cueName];
    const incomingPriority = spec.priority;

    if (this.activeVoices.length >= MAX_CONCURRENT_VOICES) {
      if (incomingPriority !== 1) {
        return false;
      }

      // Priority-1 cues preempt the lowest-priority active voice (largest numeric priority value).
      let victimIndex = -1;
      let worstPriority: CuePriority = 1;
      let oldestStart = Number.POSITIVE_INFINITY;

      for (let i = 0; i < this.activeVoices.length; i++) {
        const voice = this.activeVoices[i];
        if (!voice) continue;
        if (voice.priority > worstPriority || (voice.priority === worstPriority && voice.startedAt < oldestStart)) {
          victimIndex = i;
          worstPriority = voice.priority;
          oldestStart = voice.startedAt;
        }
      }

      // Do not cut an active priority-1 voice if all 3 slots are already priority-1.
      if (victimIndex === -1 || worstPriority === 1) {
        return false;
      }

      const victim = this.activeVoices[victimIndex];
      if (victim) {
        this.activeVoices.splice(victimIndex, 1);
        this.adapter.stop(victim.voiceId);
      }
    }

    const voiceId = this.nextVoiceId++;
    const filename = resolveCueFilename(cueName, calibrationLevel);
    const voice: ActiveVoice = {
      voiceId,
      cueName,
      priority: incomingPriority,
      startedAt: this.now(),
    };

    this.activeVoices.push(voice);

    this.adapter.start(
      {
        voiceId,
        cueName,
        filename,
        priority: incomingPriority,
        durationMs: spec.durationMs,
      },
      () => {
        this.activeVoices = this.activeVoices.filter((v) => v.voiceId !== voiceId);
      },
    );

    return true;
  }

  private stopAllVoices(): void {
    this.activeVoices = [];
    this.adapter.stopAll();
  }
}

export const defaultSoundService = new SoundService();
