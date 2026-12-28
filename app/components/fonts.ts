import { useFonts } from 'expo-font';
import { PressStart2P_400Regular } from '@expo-google-fonts/press-start-2p';
import { SpaceMono_400Regular } from '@expo-google-fonts/space-mono';
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';
import { fontFamilies } from './theme';

export const scouterFontMap = {
  [fontFamilies.pixel]: PressStart2P_400Regular,
  [fontFamilies.body]: SpaceMono_400Regular,
  [fontFamilies.telemetryRegular]: JetBrainsMono_400Regular,
  [fontFamilies.telemetryMedium]: JetBrainsMono_500Medium,
  [fontFamilies.telemetryBold]: JetBrainsMono_700Bold,
};

export function useScouterFonts(): [boolean, Error | null] {
  return useFonts(scouterFontMap);
}
