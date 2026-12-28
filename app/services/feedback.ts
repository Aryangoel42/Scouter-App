import type { CueName } from './cues';
import { defaultHapticsService, type HapticsService } from './haptics';
import { defaultSoundService, type SoundService } from './sound';

export interface FeedbackOptions {
  readonly calibrationLevel?: number;
  readonly reducedMotion?: boolean;
}

export interface FeedbackResult {
  readonly soundPlayed: boolean;
  readonly hapticTriggered: boolean;
}

export interface FeedbackDispatcherOptions {
  readonly sound?: SoundService;
  readonly haptics?: HapticsService;
}

export function createFeedbackDispatcher(options: FeedbackDispatcherOptions = {}) {
  const sound = options.sound ?? defaultSoundService;
  const haptics = options.haptics ?? defaultHapticsService;

  /**
   * Trigger sound and haptic feedback together for a cue.
   * Under reducedMotion, visual motion stops while sound and haptics still fire.
   */
  return function dispatchFeedback(
    cueName: CueName,
    feedbackOptions: FeedbackOptions = {},
  ): FeedbackResult {
    const soundPlayed = sound.play(cueName, feedbackOptions.calibrationLevel);
    const hapticTriggered = haptics.triggerForCue(cueName);
    return { soundPlayed, hapticTriggered };
  };
}

export const feedback = createFeedbackDispatcher();
