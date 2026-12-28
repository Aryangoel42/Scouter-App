import {
  ALLOWED_TELEMETRY_EVENTS,
  TelemetryService,
  type AnalyticsAdapter,
  type CrashAdapter,
  type SanitizedCrashReport,
  type TelemetryEventName,
} from '../telemetry';
import {
  REMINDER_BODY,
  REMINDER_DENIED_REASON,
  REMINDER_TITLE,
  ReminderNotificationService,
  parseTimeHHMM,
  type NotificationSchedulerAdapter,
  type ReminderScheduleRequest,
} from '../notifications';

function createFakeAnalytics(): {
  adapter: AnalyticsAdapter;
  events: Array<{ name: TelemetryEventName; params: Record<string, number | string> }>;
  collectionStates: boolean[];
} {
  const events: Array<{ name: TelemetryEventName; params: Record<string, number | string> }> = [];
  const collectionStates: boolean[] = [];
  return {
    events,
    collectionStates,
    adapter: {
      setCollectionEnabled: (enabled) => {
        collectionStates.push(enabled);
      },
      logEvent: (name, params) => {
        events.push({ name, params });
      },
    },
  };
}

function createFakeCrash(): {
  adapter: CrashAdapter;
  reports: SanitizedCrashReport[];
  enabledStates: boolean[];
} {
  const reports: SanitizedCrashReport[] = [];
  const enabledStates: boolean[] = [];
  return {
    reports,
    enabledStates,
    adapter: {
      setEnabled: (enabled) => {
        enabledStates.push(enabled);
      },
      recordError: (report) => {
        reports.push(report);
      },
    },
  };
}

function createFakeScheduler(permissionResult: boolean): {
  adapter: NotificationSchedulerAdapter;
  requests: ReminderScheduleRequest[];
  permissionCalls: number;
  cancelCalls: number;
} {
  const requests: ReminderScheduleRequest[] = [];
  const tracker = {
    requests,
    permissionCalls: 0,
    cancelCalls: 0,
    adapter: {
      requestPermission: async () => {
        tracker.permissionCalls += 1;
        return permissionResult;
      },
      scheduleDaily: async (req: ReminderScheduleRequest) => {
        requests.push(req);
      },
      cancelAll: async () => {
        tracker.cancelCalls += 1;
      },
    },
  };
  return tracker;
}

describe('TelemetryService (Stage 7.3)', () => {
  it('blocks all analytics events when not opted in (OFF by default)', () => {
    const analytics = createFakeAnalytics();
    const crash = createFakeCrash();
    const service = new TelemetryService({
      analyticsAdapter: analytics.adapter,
      crashAdapter: crash.adapter,
    });

    expect(service.isAnalyticsOptedIn()).toBe(false);
    expect(service.isCrashEnabled()).toBe(true);
    expect(analytics.collectionStates).toEqual([false]);
    expect(crash.enabledStates).toEqual([true]);

    const sent = service.logEvent('consent_accepted', { analytics_opt_in: 0 });
    expect(sent).toBe(false);
    expect(analytics.events).toHaveLength(0);
  });

  it('fires all 16 allowed events once opted in', () => {
    const analytics = createFakeAnalytics();
    const service = new TelemetryService({ analyticsAdapter: analytics.adapter });

    service.setAnalyticsOptIn(true);
    expect(service.isAnalyticsOptedIn()).toBe(true);

    service.logEvent('consent_accepted', { analytics_opt_in: 1 });
    service.logEvent('calibration_completed', { starting_level: 8, tier: 2 });
    service.logEvent('workout_started', { day_mode: 'main', level: 8 });
    service.logEvent('set_logged', { source: 'home', is_partial: 0, xp_awarded: 10 });
    service.logEvent('day_completed', { day_mode: 'main', streak: 12 });
    service.logEvent('limit_break_achieved', { level: 8, counter: 2 });
    service.logEvent('boss_engaged', { level: 8, zenkai_pct: 10, assist_on: 0 });
    service.logEvent('boss_victory', { level: 8, clear_count: 1, strikes: 28 });
    service.logEvent('boss_retreat', { level: 8, strikes: 6, zenkai_gained: 1 });
    service.logEvent('boss_timeout', { level: 8, strikes: 5, zenkai_gained: 1 });
    service.logEvent('fatigue_triggered', { missed_days: 1 });
    service.logEvent('fatigue_cleared', { method: 'cardio' });
    service.logEvent('senzu_bean_used', { beans_remaining: 1 });
    service.logEvent('recalibration_completed', { prev_level: 8, new_level: 6 });
    service.logEvent('account_linked', { provider: 'google', had_conflict: 0 });
    service.logEvent('account_deleted', {});

    const loggedNames = analytics.events.map((e) => e.name);
    expect(loggedNames).toHaveLength(16);
    expect(new Set(loggedNames)).toEqual(new Set(ALLOWED_TELEMETRY_EVENTS));
  });

  it('sanitizes crash reports and strips string/PII fields', () => {
    const crash = createFakeCrash();
    const service = new TelemetryService({ crashAdapter: crash.adapter });

    const recorded = service.recordError(
      new TypeError('sensitive user@example.com uid-123'),
      {
        email: 'user@example.com',
        uid: 'uid-123',
        note: 'free text',
        level: 8,
        offline: true,
        badNum: Number.NaN,
      },
      'sync_error'
    );

    expect(recorded).toBe(true);
    expect(crash.reports).toEqual([
      {
        name: 'TypeError',
        code: 'sync_error',
        context: {
          level: 8,
          offline: true,
        },
      },
    ]);
  });
});

describe('ReminderNotificationService (Stage 7.4)', () => {
  it('defaults to OFF and does not request permission until enabled', async () => {
    const scheduler = createFakeScheduler(true);
    const service = new ReminderNotificationService({ adapter: scheduler.adapter });

    expect(service.isEnabled()).toBe(false);
    expect(scheduler.permissionCalls).toBe(0);

    const res = await service.scheduleForDay({
      enabled: false,
      timeHHMM: '18:30',
      isRestDay: false,
      isDayComplete: false,
    });
    expect(res).toEqual({ scheduled: false, reason: 'disabled' });
    expect(scheduler.permissionCalls).toBe(0);
    expect(scheduler.requests).toHaveLength(0);
  });

  it('turns toggle back OFF with explanation when OS denies permission', async () => {
    const scheduler = createFakeScheduler(false);
    const service = new ReminderNotificationService({ adapter: scheduler.adapter });

    const res = await service.enableReminder('07:30');
    expect(scheduler.permissionCalls).toBe(1);
    expect(res.enabled).toBe(false);
    expect(res.reason).toBe(REMINDER_DENIED_REASON);
    expect(service.isEnabled()).toBe(false);
    expect(scheduler.cancelCalls).toBe(1);
  });

  it('skips scheduling on rest days and when today is already complete', async () => {
    const scheduler = createFakeScheduler(true);
    const service = new ReminderNotificationService({ adapter: scheduler.adapter });

    await service.enableReminder('19:15');
    expect(service.isEnabled()).toBe(true);

    const restRes = await service.scheduleForDay({
      enabled: true,
      timeHHMM: '19:15',
      isRestDay: true,
      isDayComplete: false,
    });
    expect(restRes).toEqual({ scheduled: false, reason: 'rest_day' });

    const doneRes = await service.scheduleForDay({
      enabled: true,
      timeHHMM: '19:15',
      isRestDay: false,
      isDayComplete: true,
    });
    expect(doneRes).toEqual({ scheduled: false, reason: 'day_complete' });
    expect(scheduler.requests).toHaveLength(0);
  });

  it('schedules daily reminder with Scouter tactical copy on active incomplete training day', async () => {
    const scheduler = createFakeScheduler(true);
    const service = new ReminderNotificationService({ adapter: scheduler.adapter });

    const enabled = await service.enableReminder('06:45');
    expect(enabled).toEqual({ enabled: true, timeHHMM: '06:45' });

    const res = await service.scheduleForDay({
      enabled: true,
      timeHHMM: '06:45',
      isRestDay: false,
      isDayComplete: false,
    });
    expect(res).toEqual({ scheduled: true, reason: 'scheduled' });
    expect(scheduler.requests).toEqual([
      {
        title: REMINDER_TITLE,
        body: REMINDER_BODY,
        hour: 6,
        minute: 45,
      },
    ]);
  });

  it('validates HH:MM format strictly', () => {
    expect(parseTimeHHMM('00:00')).toEqual({ hour: 0, minute: 0 });
    expect(parseTimeHHMM('23:59')).toEqual({ hour: 23, minute: 59 });
    expect(() => parseTimeHHMM('24:00')).toThrow(RangeError);
    expect(() => parseTimeHHMM('9:05')).toThrow(RangeError);
  });
});
