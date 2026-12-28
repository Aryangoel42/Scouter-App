import AsyncStorage from '@react-native-async-storage/async-storage';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const STORAGE_KEYS = {
  consent: 'scouter:consent',
  localProfile: 'scouter:local_profile',
  pendingLocalSets: 'scouter:pending_local_sets',
  localSetsCache: 'scouter:local_sets',
  pendingWriteIds: 'scouter:pending_write_ids',
  activeFight: 'scouter:active_fight',
  ladderStopwatch: 'scouter:ladder_stopwatch',
  settingsCache: 'scouter:settings_cache',
  onboardingComplete: 'scouter:has_completed_onboarding',
} as const;

export const ALL_LOCAL_STORAGE_KEYS: readonly string[] = Object.values(STORAGE_KEYS);

export const defaultKeyValueStorage: KeyValueStorage = {
  getItem: (key: string) => AsyncStorage.getItem(key),
  setItem: (key: string, value: string) => AsyncStorage.setItem(key, value),
  removeItem: (key: string) => AsyncStorage.removeItem(key),
};
