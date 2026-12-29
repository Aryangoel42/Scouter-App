import React, { useEffect, useState } from 'react';
import {
  DarkTheme,
  NavigationContainer,
  type Theme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
  type BottomTabNavigationOptions,
} from '@react-navigation/bottom-tabs';
import type { ViewStyle } from 'react-native';
import {
  NavBar,
  colors,
  strokes,
  type ArenaTabState,
  type NavTabKey,
} from '../components';
import { bossUnlocked, type CombatState, type UserStats } from '../engine';
import {
  ArenaScreen,
  CalibrationScreen,
  ConsentScreen,
  HomeScreen,
  ScouterScreen,
  SettingsScreen,
  VictoryScreen,
} from '../screens';
import { resolveReducedMotion } from '../services';
import { useAppStore } from '../store';
import { getHasCompletedOnboarding } from './firstRunStorage';
import {
  TabBarVisibilityProvider,
  useTabBarVisibility,
} from './TabBarVisibilityContext';
import type {
  ArenaStackParamList,
  FirstRunStackParamList,
  MainTabParamList,
  ScouterStackParamList,
} from './types';

const FirstRunStack = createNativeStackNavigator<FirstRunStackParamList>();
const ArenaStack = createNativeStackNavigator<ArenaStackParamList>();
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

export function resolveArenaTabState(
  stats: UserStats | null,
  combat: CombatState | null
): ArenaTabState {
  if (
    combat &&
    (combat.status === 'engaged' ||
      combat.status === 'paused' ||
      combat.status === 'retreatConfirm')
  ) {
    return 'active';
  }
  if (stats && bossUnlocked(stats)) {
    return 'ready';
  }
  return 'locked';
}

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

export function ArenaStackNavigator(): React.JSX.Element {
  return (
    <ArenaStack.Navigator
      initialRouteName="ArenaMain"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.obsidian },
      }}
    >
      <ArenaStack.Screen name="ArenaMain" component={ArenaScreen} />
      <ArenaStack.Screen name="Victory" component={VictoryScreen} />
    </ArenaStack.Navigator>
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
      <ScouterStack.Screen
        name="Calibration"
        component={CalibrationScreen}
        initialParams={{ mode: 'recalibrate' }}
      />
    </ScouterStack.Navigator>
  );
}

function mapRouteToTab(routeName: string): NavTabKey {
  if (routeName === 'Arena') return 'arena';
  if (routeName === 'Scouter') return 'scouter';
  return 'home';
}

function mapTabToRoute(tab: NavTabKey): keyof MainTabParamList {
  if (tab === 'arena') return 'Arena';
  if (tab === 'scouter') return 'Scouter';
  return 'Home';
}

export function ScouterTabBar({
  state,
  navigation,
}: Pick<BottomTabBarProps, 'state' | 'navigation'>): React.JSX.Element | null {
  const { tabBarVisible } = useTabBarVisibility();
  const stats = useAppStore((s) => s.stats);
  const combat = useAppStore((s) => s.combat);
  const reducedMotionSetting = useAppStore((s) => s.settings.reducedMotion);

  if (!tabBarVisible) {
    return null;
  }

  const activeRouteName = state.routes[state.index]?.name ?? 'Home';
  const activeTab = mapRouteToTab(activeRouteName);
  const arenaState = resolveArenaTabState(stats, combat);
  const reducedMotion = resolveReducedMotion(reducedMotionSetting, false);

  return (
    <NavBar
      activeTab={activeTab}
      arenaState={arenaState}
      reducedMotion={reducedMotion}
      onSelectTab={(tab) => {
        navigation.navigate(mapTabToRoute(tab));
      }}
    />
  );
}

export function MainTabsNavigator(): React.JSX.Element {
  const { tabBarVisible } = useTabBarVisibility();

  const screenOptions: BottomTabNavigationOptions = {
    headerShown: false,
    tabBarStyle: buildTabBarStyle(tabBarVisible),
  };

  return (
    <MainTabs.Navigator
      initialRouteName="Home"
      screenOptions={screenOptions}
      tabBar={(props) => (
        <ScouterTabBar state={props.state} navigation={props.navigation} />
      )}
    >
      <MainTabs.Screen name="Home" component={HomeScreen} />
      <MainTabs.Screen name="Arena" component={ArenaStackNavigator} />
      <MainTabs.Screen name="Scouter" component={ScouterStackNavigator} />
    </MainTabs.Navigator>
  );
}

export interface RootNavigatorProps {
  /**
   * Optional override for tests so navigation gating can be verified synchronously.
   * When omitted, reads live `useAppStore` state (and AsyncStorage fallback).
   */
  initialHasCompletedOnboarding?: boolean;
}

export function RootNavigator({
  initialHasCompletedOnboarding,
}: RootNavigatorProps): React.JSX.Element | null {
  const storeOnboarding = useAppStore((s) => s.hasCompletedOnboarding);
  const storeInitialized = useAppStore((s) => s.initialized);
  const [fallbackDone, setFallbackDone] = useState<boolean | null>(
    initialHasCompletedOnboarding ?? null
  );

  useEffect(() => {
    if (initialHasCompletedOnboarding !== undefined || storeInitialized) return;
    let cancelled = false;
    void getHasCompletedOnboarding().then((done) => {
      if (!cancelled) setFallbackDone(done);
    });
    return () => {
      cancelled = true;
    };
  }, [initialHasCompletedOnboarding, storeInitialized]);

  const hasCompleted =
    initialHasCompletedOnboarding !== undefined
      ? initialHasCompletedOnboarding
      : storeInitialized
        ? storeOnboarding
        : fallbackDone;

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
