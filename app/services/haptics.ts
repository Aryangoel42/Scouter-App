import { CUE_TABLE, type CueName, type HapticKind } from './cues';

export interface HapticsAdapter {
  trigger(kind: Exclude<HapticKind, 'none'>): void;
}

export class NoopHapticsAdapter implements HapticsAdapter {
  trigger(): void {}
}

export interface HapticsServiceOptions {
  readonly adapter?: HapticsAdapter;
  readonly enabled?: boolean;
}

export class HapticsService {
  private readonly adapter: HapticsAdapter;
  private enabled: boolean;

  constructor(options: HapticsServiceOptions = {}) {
    this.adapter = options.adapter ?? new NoopHapticsAdapter();
    this.enabled = options.enabled ?? true;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  hapticKindFor(cueName: CueName): HapticKind {
    return CUE_TABLE[cueName].haptic;
  }

  triggerForCue(cueName: CueName): boolean {
    if (!this.enabled) {
      return false;
    }
    const kind = this.hapticKindFor(cueName);
    if (kind === 'none') {
      return false;
    }
    this.adapter.trigger(kind);
    return true;
  }
}

export const defaultHapticsService = new HapticsService();
