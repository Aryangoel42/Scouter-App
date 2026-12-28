import { AccessibilityInfo } from 'react-native';

export type ReducedMotionOverride = 'auto' | 'on' | 'off';

/**
 * Pure 3×2 resolution table combining user Settings override with OS preference.
 */
export function resolveReducedMotion(
  override: ReducedMotionOverride,
  osReducedMotion: boolean,
): boolean {
  if (override === 'on') return true;
  if (override === 'off') return false;
  return osReducedMotion;
}

export interface MotionAdapter {
  isReduceMotionEnabled(): Promise<boolean>;
  subscribe(listener: (enabled: boolean) => void): () => void;
}

export const reactNativeMotionAdapter: MotionAdapter = {
  isReduceMotionEnabled: () => AccessibilityInfo.isReduceMotionEnabled(),
  subscribe: (listener) => {
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', listener);
    return () => {
      sub.remove();
    };
  },
};

export interface MotionServiceOptions {
  readonly adapter?: MotionAdapter;
  readonly override?: ReducedMotionOverride;
  readonly osReducedMotion?: boolean;
}

export class MotionService {
  private readonly adapter: MotionAdapter;
  private override: ReducedMotionOverride;
  private osReducedMotion: boolean;
  private listeners = new Set<(reducedMotion: boolean) => void>();
  private unsubscribeOs: (() => void) | null = null;

  constructor(options: MotionServiceOptions = {}) {
    this.adapter = options.adapter ?? reactNativeMotionAdapter;
    this.override = options.override ?? 'auto';
    this.osReducedMotion = options.osReducedMotion ?? false;
  }

  get reducedMotion(): boolean {
    return resolveReducedMotion(this.override, this.osReducedMotion);
  }

  getOverride(): ReducedMotionOverride {
    return this.override;
  }

  setOverride(override: ReducedMotionOverride): void {
    const prev = this.reducedMotion;
    this.override = override;
    if (this.reducedMotion !== prev) {
      this.emit();
    }
  }

  setOsReducedMotion(enabled: boolean): void {
    const prev = this.reducedMotion;
    this.osReducedMotion = enabled;
    if (this.reducedMotion !== prev) {
      this.emit();
    }
  }

  async init(): Promise<boolean> {
    const enabled = await this.adapter.isReduceMotionEnabled();
    this.setOsReducedMotion(enabled);
    if (!this.unsubscribeOs) {
      this.unsubscribeOs = this.adapter.subscribe((next) => {
        this.setOsReducedMotion(next);
      });
    }
    return this.reducedMotion;
  }

  dispose(): void {
    if (this.unsubscribeOs) {
      this.unsubscribeOs();
      this.unsubscribeOs = null;
    }
  }

  subscribe(listener: (reducedMotion: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const current = this.reducedMotion;
    for (const listener of this.listeners) {
      listener(current);
    }
  }
}

export const defaultMotionService = new MotionService();
