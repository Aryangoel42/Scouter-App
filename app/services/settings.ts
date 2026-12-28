import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ReducedMotionOverride } from './motion';

export const SETTINGS_STORAGE_KEY = 'scouter:settings_cache';

export type RestDay = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

export interface UserSettings {
  readonly soundEnabled: boolean;
  readonly hapticsEnabled: boolean;
  readonly reducedMotion: ReducedMotionOverride;
  readonly combatAssist: boolean;
  readonly restDay: RestDay;
  readonly reminderEnabled: boolean;
  /** 24-hour local HH:MM string (R18). */
  readonly reminderTime: string;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  soundEnabled: true,
  hapticsEnabled: true,
  reducedMotion: 'auto',
  combatAssist: false,
  restDay: 'SAT',
  reminderEnabled: false,
  reminderTime: '07:30',
};

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

const VALID_REST_DAYS: ReadonlySet<string> = new Set([
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
  'SUN',
]);

const VALID_MOTION_OVERRIDES: ReadonlySet<string> = new Set(['auto', 'on', 'off']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidTimeString(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function normalizeSettings(raw: unknown): UserSettings {
  if (!isRecord(raw)) {
    return { ...DEFAULT_USER_SETTINGS };
  }

  return {
    soundEnabled:
      typeof raw.soundEnabled === 'boolean'
        ? raw.soundEnabled
        : DEFAULT_USER_SETTINGS.soundEnabled,
    hapticsEnabled:
      typeof raw.hapticsEnabled === 'boolean'
        ? raw.hapticsEnabled
        : DEFAULT_USER_SETTINGS.hapticsEnabled,
    reducedMotion:
      typeof raw.reducedMotion === 'string' && VALID_MOTION_OVERRIDES.has(raw.reducedMotion)
        ? (raw.reducedMotion as ReducedMotionOverride)
        : DEFAULT_USER_SETTINGS.reducedMotion,
    combatAssist:
      typeof raw.combatAssist === 'boolean'
        ? raw.combatAssist
        : DEFAULT_USER_SETTINGS.combatAssist,
    restDay:
      typeof raw.restDay === 'string' && VALID_REST_DAYS.has(raw.restDay)
        ? (raw.restDay as RestDay)
        : DEFAULT_USER_SETTINGS.restDay,
    reminderEnabled:
      typeof raw.reminderEnabled === 'boolean'
        ? raw.reminderEnabled
        : DEFAULT_USER_SETTINGS.reminderEnabled,
    reminderTime: isValidTimeString(raw.reminderTime)
      ? raw.reminderTime
      : DEFAULT_USER_SETTINGS.reminderTime,
  };
}

export class SettingsService {
  private readonly storage: KeyValueStorage;
  private current: UserSettings = { ...DEFAULT_USER_SETTINGS };
  private listeners = new Set<(settings: UserSettings) => void>();

  constructor(storage: KeyValueStorage = AsyncStorage) {
    this.storage = storage;
  }

  get(): UserSettings {
    return this.current;
  }

  async load(): Promise<UserSettings> {
    const raw = await this.storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      this.current = { ...DEFAULT_USER_SETTINGS };
      this.emit();
      return this.current;
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      this.current = normalizeSettings(parsed);
    } catch {
      this.current = { ...DEFAULT_USER_SETTINGS };
    }
    this.emit();
    return this.current;
  }

  async save(next: UserSettings): Promise<UserSettings> {
    this.current = normalizeSettings(next);
    await this.storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.current));
    this.emit();
    return this.current;
  }

  async update(patch: Partial<UserSettings>): Promise<UserSettings> {
    return this.save({ ...this.current, ...patch });
  }

  subscribe(listener: (settings: UserSettings) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.current);
    }
  }
}

export const defaultSettingsService = new SettingsService();
