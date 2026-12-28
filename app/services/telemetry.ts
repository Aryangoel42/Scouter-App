export type TelemetryDayMode = 'main' | 'rope' | 'ladder' | 'run';
export type TelemetrySetSource = 'home' | 'arena' | 'makeup';
export type TelemetryFatigueMethod = 'cardio' | 'makeup';
export type TelemetryLinkProvider = 'google' | 'apple';

export interface TelemetryEventMap {
  consent_accepted: {
    analytics_opt_in: 0 | 1;
  };
  calibration_completed: {
    starting_level: number;
    tier: 1 | 2 | 3 | 4;
  };
  workout_started: {
    day_mode: TelemetryDayMode;
    level: number;
  };
  set_logged: {
    source: TelemetrySetSource;
    is_partial: 0 | 1;
    xp_awarded: number;
  };
  day_completed: {
    day_mode: TelemetryDayMode;
    streak: number;
  };
  limit_break_achieved: {
    level: number;
    counter: 1 | 2;
  };
  boss_engaged: {
    level: number;
    zenkai_pct: number;
    assist_on: 0 | 1;
  };
  boss_victory: {
    level: number;
    clear_count: number;
    strikes: number;
  };
  boss_retreat: {
    level: number;
    strikes: number;
    zenkai_gained: 0 | 1;
  };
  boss_timeout: {
    level: number;
    strikes: number;
    zenkai_gained: 0 | 1;
  };
  fatigue_triggered: {
    missed_days: 1 | 2 | 3;
  };
  fatigue_cleared: {
    method: TelemetryFatigueMethod;
  };
  senzu_bean_used: {
    beans_remaining: 0 | 1 | 2;
  };
  recalibration_completed: {
    prev_level: number;
    new_level: number;
  };
  account_linked: {
    provider: TelemetryLinkProvider;
    had_conflict: 0 | 1;
  };
  account_deleted: Record<string, never>;
}

export type TelemetryEventName = keyof TelemetryEventMap;

export const ALLOWED_TELEMETRY_EVENTS: ReadonlyArray<TelemetryEventName> = [
  'consent_accepted',
  'calibration_completed',
  'workout_started',
  'set_logged',
  'day_completed',
  'limit_break_achieved',
  'boss_engaged',
  'boss_victory',
  'boss_retreat',
  'boss_timeout',
  'fatigue_triggered',
  'fatigue_cleared',
  'senzu_bean_used',
  'recalibration_completed',
  'account_linked',
  'account_deleted',
];

export interface SanitizedCrashReport {
  name: string;
  code: string;
  context: Record<string, number | boolean>;
}

export interface CrashAdapter {
  setEnabled(enabled: boolean): void;
  recordError(report: SanitizedCrashReport): void;
}

export interface AnalyticsAdapter {
  setCollectionEnabled(enabled: boolean): void;
  logEvent(
    eventName: TelemetryEventName,
    params: Record<string, number | string>
  ): void;
}

export class NoopCrashAdapter implements CrashAdapter {
  setEnabled(): void {
    // No-op in headless/test environments.
  }
  recordError(): void {
    // No-op in headless/test environments.
  }
}

export class NoopAnalyticsAdapter implements AnalyticsAdapter {
  setCollectionEnabled(): void {
    // No-op in headless/test environments.
  }
  logEvent(): void {
    // No-op in headless/test environments.
  }
}

export function sanitizeCrashContext(
  raw?: Record<string, unknown>
): Record<string, number | boolean> {
  const safe: Record<string, number | boolean> = {};
  if (!raw) return safe;

  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      safe[key] = value;
    } else if (typeof value === 'boolean') {
      safe[key] = value;
    }
    // Intentionally strip all strings, objects, arrays, emails, UIDs, and free text.
  }
  return safe;
}

export function sanitizeCrashError(
  error: unknown,
  context?: Record<string, unknown>,
  code = 'runtime_error'
): SanitizedCrashReport {
  const name =
    error instanceof Error && error.name.trim().length > 0
      ? error.name
      : 'Error';
  return {
    name,
    code,
    context: sanitizeCrashContext(context),
  };
}

export interface TelemetryServiceOptions {
  crashAdapter?: CrashAdapter;
  analyticsAdapter?: AnalyticsAdapter;
  crashEnabled?: boolean;
  analyticsOptIn?: boolean;
}

export class TelemetryService {
  private readonly crashAdapter: CrashAdapter;
  private readonly analyticsAdapter: AnalyticsAdapter;
  private crashEnabled: boolean;
  private analyticsOptIn: boolean;

  constructor(options: TelemetryServiceOptions = {}) {
    this.crashAdapter = options.crashAdapter ?? new NoopCrashAdapter();
    this.analyticsAdapter =
      options.analyticsAdapter ?? new NoopAnalyticsAdapter();
    this.crashEnabled = options.crashEnabled ?? true;
    this.analyticsOptIn = options.analyticsOptIn ?? false;

    this.crashAdapter.setEnabled(this.crashEnabled);
    this.analyticsAdapter.setCollectionEnabled(this.analyticsOptIn);
  }

  isCrashEnabled(): boolean {
    return this.crashEnabled;
  }

  setCrashEnabled(enabled: boolean): void {
    this.crashEnabled = enabled;
    this.crashAdapter.setEnabled(enabled);
  }

  isAnalyticsOptedIn(): boolean {
    return this.analyticsOptIn;
  }

  setAnalyticsOptIn(optedIn: boolean): void {
    this.analyticsOptIn = optedIn;
    this.analyticsAdapter.setCollectionEnabled(optedIn);
  }

  logEvent<K extends TelemetryEventName>(
    eventName: K,
    params: TelemetryEventMap[K]
  ): boolean {
    if (!this.analyticsOptIn) {
      return false;
    }
    const serialized: Record<string, number | string> = {};
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === 'number' || typeof value === 'string') {
        serialized[key] = value;
      }
    }
    this.analyticsAdapter.logEvent(eventName, serialized);
    return true;
  }

  recordError(
    error: unknown,
    context?: Record<string, unknown>,
    code = 'runtime_error'
  ): boolean {
    if (!this.crashEnabled) {
      return false;
    }
    const sanitized = sanitizeCrashError(error, context, code);
    this.crashAdapter.recordError(sanitized);
    return true;
  }
}

export const defaultTelemetryService = new TelemetryService();
