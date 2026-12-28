import React, { useEffect, useState } from 'react';
import {
  DarkTheme,
  NavigationContainer,
  type Theme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  createBottomTabNavigator,
  type BottomTabNavigationOptions,
} from '@react-navigation/bottom-tabs';
import type { ViewStyle } from 'react-native';
import { colors, strokes, textStyles } from '../components/theme';
import {
  ArenaScreen,
  CalibrationScreen,
  ConsentScreen,
  HomeScreen,
  ScouterScreen,
  SettingsScreen,
} from '../screens';
import { getHasCompletedOnboarding } from './firstRunStorage';
import {
  TabBarVisibilityProvider,
  useTabBarVisibility,
} from './TabBarVisibilityContext';
import type {
  FirstRunStackParamList,
  MainTabParamList,
  ScouterStackParamList,
} from './types';

const FirstRunStack = createNativeStackNavigator<FirstRunStackParamList>();
const ScouterStack = createNativeStackNavigator<ScouterStackParamList>();
const MainTabs = createBottomTabNavigator<MainTabParamList>();

export const scouterNavigationTheme: Theme = {
  ...DarkTheme,
  dark: true,
  colors: {
    ...DarkTheme.colors,
    primary: colors['saiyan-gold'],
    background: colors.obsidian,
    card: colors.slate,
    text: colors.ink,
    border: colors['scouter-green-dim'],
    notification: colors['kaioken-crimson'],
  },
};

export function buildTabBarStyle(tabBarVisible: boolean): ViewStyle {
  if (!tabBarVisible) {
    return { display: 'none' };
  }
  return {
    backgroundColor: colors['slate-glass'],
    borderTopColor: colors['scouter-green-dim'],
    borderTopWidth: strokes.hair,
  };
}

export function FirstRunStackNavigator(): React.JSX.Element {
  return (
    <FirstRunStack.Navigator
      initialRouteName="Consent"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.obsidian },
      }}
    >
      <FirstRunStack.Screen name="Consent" component={ConsentScreen} />
      <FirstRunStack.Screen name="Calibration" component={CalibrationScreen} />
    </FirstRunStack.Navigator>
  );
}

export function ScouterStackNavigator(): React.JSX.Element {
  return (
    <ScouterStack.Navigator
      initialRouteName="ScouterMain"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.obsidian },
      }}
    >
      <ScouterStack.Screen name="ScouterMain" component={ScouterScreen} />
      <ScouterStack.Screen name="Settings" component={SettingsScreen} />
    </ScouterStack.Navigator>
  );
}

export function MainTabsNavigator(): React.JSX.Element {
  const { tabBarVisible } = useTabBarVisibility();

  const screenOptions: BottomTabNavigationOptions = {
    headerShown: false,
    tabBarActiveTintColor: colors['nav-active'],
    tabBarInactiveTintColor: colors['nav-idle'],
    tabBarLabelStyle: {
      fontFamily: textStyles.pixelMicro.style.fontFamily,
      fontSize: textStyles.pixelMicro.style.fontSize,
    },
    tabBarAllowFontScaling: false,
    tabBarStyle: buildTabBarStyle(tabBarVisible),
  };

  return (
    <MainTabs.Navigator
      initialRouteName="Home"
      screenOptions={screenOptions}
    >
      <MainTabs.Screen name="Home" component={HomeScreen} />
      <MainTabs.Screen name="Arena" component={ArenaScreen} />
      <MainTabs.Screen name="Scouter" component={ScouterStackNavigator} />
    </MainTabs.Navigator>
  );
}

export interface RootNavigatorProps {
  /**
   * Optional override for tests so navigation gating can be verified synchronously.
   * When omitted, reads `scouter:has_completed_onboarding` from AsyncStorage.
   */
  initialHasCompletedOnboarding?: boolean;
}

export function RootNavigator({
  initialHasCompletedOnboarding,
}: RootNavigatorProps): React.JSX.Element | null {
  const [hasCompleted, setHasCompleted] = useState<boolean | null>(
    initialHasCompletedOnboarding ?? null
  );

  useEffect(() => {
    if (initialHasCompletedOnboarding !== undefined) return;
    let cancelled = false;
    void getHasCompletedOnboarding().then((done) => {
      if (!cancelled) setHasCompleted(done);
    });
    return () => {
      cancelled = true;
    };
  }, [initialHasCompletedOnboarding]);

  if (hasCompleted === null) {
    return null;
  }

  return (
    <TabBarVisibilityProvider>
      <NavigationContainer theme={scouterNavigationTheme}>
        {hasCompleted ? <MainTabsNavigator /> : <FirstRunStackNavigator />}
      </NavigationContainer>
    </TabBarVisibilityProvider>
  );
}
