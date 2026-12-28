import AsyncStorage from '@react-native-async-storage/async-storage';

export const ONBOARDING_COMPLETE_KEY = 'scouter:has_completed_onboarding';

export async function getHasCompletedOnboarding(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(ONBOARDING_COMPLETE_KEY);
    return raw === 'true';
  } catch {
    return false;
  }
}

export async function setHasCompletedOnboarding(completed: boolean): Promise<void> {
  await AsyncStorage.setItem(ONBOARDING_COMPLETE_KEY, completed ? 'true' : 'false');
}
