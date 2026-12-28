export const REMINDER_TITLE = 'TRAINING WINDOW OPEN';
export const REMINDER_BODY = "Log today's sets to charge ki.";
export const REMINDER_DENIED_REASON =
  'Notifications blocked in OS settings. Enable them to receive daily training reminders.';

export interface ReminderScheduleRequest {
  title: string;
  body: string;
  hour: number;
  minute: number;
}

export interface NotificationSchedulerAdapter {
  requestPermission(): Promise<boolean>;
  scheduleDaily(request: ReminderScheduleRequest): Promise<void>;
  cancelAll(): Promise<void>;
}

export class NoopNotificationSchedulerAdapter
  implements NotificationSchedulerAdapter
{
  async requestPermission(): Promise<boolean> {
    return false;
  }
  async scheduleDaily(): Promise<void> {
    // No-op in headless/test environments.
  }
  async cancelAll(): Promise<void> {
    // No-op in headless/test environments.
  }
}

export interface ParsedTimeHHMM {
  hour: number;
  minute: number;
}

export function parseTimeHHMM(value: string): ParsedTimeHHMM {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) {
    throw new RangeError(`Invalid reminder time "${value}". Expected HH:MM (24-hour).`);
  }
  return {
    hour: Number(match[1]),
    minute: Number(match[2]),
  };
}

export interface EnableReminderResult {
  enabled: boolean;
  timeHHMM: string;
  reason?: string;
}

export interface ScheduleForDayInput {
  enabled: boolean;
  timeHHMM: string;
  isRestDay: boolean;
  isDayComplete: boolean;
}

export interface ScheduleForDayResult {
  scheduled: boolean;
  reason: 'disabled' | 'rest_day' | 'day_complete' | 'scheduled';
}

export interface ReminderNotificationServiceOptions {
  adapter?: NotificationSchedulerAdapter;
  initialEnabled?: boolean;
  initialTimeHHMM?: string;
}

export class ReminderNotificationService {
  private readonly adapter: NotificationSchedulerAdapter;
  private enabled: boolean;
  private timeHHMM: string;

  constructor(options: ReminderNotificationServiceOptions = {}) {
    this.adapter = options.adapter ?? new NoopNotificationSchedulerAdapter();
    this.enabled = options.initialEnabled ?? false; // OFF by default per R18
    this.timeHHMM = options.initialTimeHHMM ?? '18:00';
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getTimeHHMM(): string {
    return this.timeHHMM;
  }

  async enableReminder(timeHHMM: string): Promise<EnableReminderResult> {
    const parsed = parseTimeHHMM(timeHHMM);
    const granted = await this.adapter.requestPermission();
    if (!granted) {
      this.enabled = false;
      await this.adapter.cancelAll();
      return {
        enabled: false,
        timeHHMM: this.timeHHMM,
        reason: REMINDER_DENIED_REASON,
      };
    }

    this.enabled = true;
    this.timeHHMM = `${parsed.hour < 10 ? '0' : ''}${parsed.hour}:${parsed.minute < 10 ? '0' : ''}${parsed.minute}`;
    return {
      enabled: true,
      timeHHMM: this.timeHHMM,
    };
  }

  async disableReminder(): Promise<EnableReminderResult> {
    this.enabled = false;
    await this.adapter.cancelAll();
    return {
      enabled: false,
      timeHHMM: this.timeHHMM,
    };
  }

  async scheduleForDay(
    input: ScheduleForDayInput
  ): Promise<ScheduleForDayResult> {
    if (!input.enabled) {
      await this.adapter.cancelAll();
      return { scheduled: false, reason: 'disabled' };
    }
    if (input.isRestDay) {
      await this.adapter.cancelAll();
      return { scheduled: false, reason: 'rest_day' };
    }
    if (input.isDayComplete) {
      await this.adapter.cancelAll();
      return { scheduled: false, reason: 'day_complete' };
    }

    const { hour, minute } = parseTimeHHMM(input.timeHHMM);
    await this.adapter.cancelAll();
    await this.adapter.scheduleDaily({
      title: REMINDER_TITLE,
      body: REMINDER_BODY,
      hour,
      minute,
    });
    return { scheduled: true, reason: 'scheduled' };
  }
}

export const defaultReminderNotificationService =
  new ReminderNotificationService();
