export type CueName =
  | 'set_ticked'
  | 'set_unticked'
  | 'workout_complete'
  | 'calibration_tick'
  | 'calibration_lock'
  | 'engage'
  | 'strike_contact'
  | 'strike_undo'
  | 'boss_regen_tick'
  | 'regen_warning_10s'
  | 'boss_timeout'
  | 'victory'
  | 'threat_appears'
  | 'fatigue_alert'
  | 'fatigue_cleared'
  | 'hold_complete';

export type CuePriority = 1 | 2 | 3 | 4;

export type HapticKind =
  | 'impactLight'
  | 'impactMedium'
  | 'impactHeavy'
  | 'selection'
  | 'notificationSuccess'
  | 'notificationWarning'
  | 'none';

export interface CueSpec {
  readonly id: CueName;
  readonly filename: string;
  readonly durationMs: number;
  readonly priority: CuePriority;
  readonly haptic: HapticKind;
  readonly visualTwin: string;
}

export const CUE_TABLE: Readonly<Record<CueName, CueSpec>> = {
  set_ticked: {
    id: 'set_ticked',
    filename: 'set-ticked.wav',
    durationMs: 70,
    priority: 3,
    haptic: 'impactLight',
    visualTwin: 'Gold fill, +10 XP nudge',
  },
  set_unticked: {
    id: 'set_unticked',
    filename: 'set-unticked.wav',
    durationMs: 50,
    priority: 4,
    haptic: 'selection',
    visualTwin: 'Box clears, XP subtracts',
  },
  workout_complete: {
    id: 'workout_complete',
    filename: 'workout-complete.wav',
    durationMs: 160,
    priority: 2,
    haptic: 'notificationSuccess',
    visualTwin: 'Gold Workout complete banner',
  },
  calibration_tick: {
    id: 'calibration_tick',
    filename: 'cal-tick-01.wav',
    durationMs: 40,
    priority: 4,
    haptic: 'selection',
    visualTwin: 'Arrows step inward, readout updates',
  },
  calibration_lock: {
    id: 'calibration_lock',
    filename: 'calibration-lock.wav',
    durationMs: 160,
    priority: 2,
    haptic: 'notificationSuccess',
    visualTwin: 'Visor locks, ? to level',
  },
  engage: {
    id: 'engage',
    filename: 'engage.wav',
    durationMs: 120,
    priority: 2,
    haptic: 'impactMedium',
    visualTwin: 'Timer starts at 00:60, strike grid unlocks',
  },
  strike_contact: {
    id: 'strike_contact',
    filename: 'strike-contact.wav',
    durationMs: 90,
    priority: 1,
    haptic: 'impactHeavy',
    visualTwin: 'Damage number, sprite hit, shake',
  },
  strike_undo: {
    id: 'strike_undo',
    filename: 'strike-undo.wav',
    durationMs: 80,
    priority: 2,
    haptic: 'impactLight',
    visualTwin: 'HP restored, Set removed pill',
  },
  boss_regen_tick: {
    id: 'boss_regen_tick',
    filename: 'boss-regen-tick.wav',
    durationMs: 80,
    priority: 3,
    haptic: 'none',
    visualTwin: 'HP bar refills, crimson tick',
  },
  regen_warning_10s: {
    id: 'regen_warning_10s',
    filename: 'regen-warning-10s.wav',
    durationMs: 40,
    priority: 2,
    haptic: 'none',
    visualTwin: 'Timer turns crimson',
  },
  boss_timeout: {
    id: 'boss_timeout',
    filename: 'boss-timeout.wav',
    durationMs: 250,
    priority: 1,
    haptic: 'notificationWarning',
    visualTwin: 'Crimson BOSS ESCAPED banner',
  },
  victory: {
    id: 'victory',
    filename: 'victory.wav',
    durationMs: 300,
    priority: 1,
    haptic: 'notificationSuccess',
    visualTwin: 'White flash, VictoryScreen',
  },
  threat_appears: {
    id: 'threat_appears',
    filename: 'threat-appears.wav',
    durationMs: 400,
    priority: 1,
    haptic: 'notificationWarning',
    visualTwin: 'ThreatAlert opens, Arena tab glows',
  },
  fatigue_alert: {
    id: 'fatigue_alert',
    filename: 'fatigue-alert.wav',
    durationMs: 200,
    priority: 2,
    haptic: 'notificationWarning',
    visualTwin: 'Red pulse, crimson banner',
  },
  fatigue_cleared: {
    id: 'fatigue_cleared',
    filename: 'fatigue-cleared.wav',
    durationMs: 160,
    priority: 2,
    haptic: 'notificationSuccess',
    visualTwin: 'Green FATIGUE CLEARED banner',
  },
  hold_complete: {
    id: 'hold_complete',
    filename: 'hold-complete.wav',
    durationMs: 160,
    priority: 2,
    haptic: 'notificationSuccess',
    visualTwin: 'Timer done state, set marked',
  },
};

export const ALL_CUE_NAMES: readonly CueName[] = Object.keys(CUE_TABLE) as CueName[];

/**
 * Resolve the WAV filename for a cue. For `calibration_tick`, maps level 1..16
 * to `cal-tick-01.wav` .. `cal-tick-16.wav`.
 */
export function resolveCueFilename(cueName: CueName, calibrationLevel?: number): string {
  if (cueName === 'calibration_tick') {
    const clamped = Math.max(1, Math.min(16, Math.round(calibrationLevel ?? 1)));
    const padded = String(clamped).padStart(2, '0');
    return `cal-tick-${padded}.wav`;
  }
  return CUE_TABLE[cueName].filename;
}
