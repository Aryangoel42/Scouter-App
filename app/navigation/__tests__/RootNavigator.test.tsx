jest.mock('expo-font', () => ({
  useFonts: () => [true, null],
}));

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (key: string) => store.get(key) ?? null),
      setItem: jest.fn(async (key: string, value: string) => {
        store.set(key, value);
      }),
      removeItem: jest.fn(async (key: string) => {
        store.delete(key);
      }),
      multiRemove: jest.fn(async (keys: ReadonlyArray<string>) => {
        for (const k of keys) store.delete(k);
      }),
      getAllKeys: jest.fn(async () => Array.from(store.keys())),
      clear: jest.fn(async () => {
        store.clear();
      }),
    },
  };
});

jest.mock('expo-screen-orientation', () => ({
  OrientationLock: { PORTRAIT_UP: 1 },
  lockAsync: jest.fn(async () => undefined),
}));

import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ArenaStackNavigator,
  FirstRunStackNavigator,
  MainTabsNavigator,
  ONBOARDING_COMPLETE_KEY,
  RootNavigator,
  ScouterStackNavigator,
  ScouterTabBar,
  TabBarVisibilityProvider,
  buildTabBarStyle,
  getHasCompletedOnboarding,
  resolveArenaTabState,
  setHasCompletedOnboarding,
  useTabBarVisibility,
} from '../index';
import {
  ArenaScreen,
  CalibrationScreen,
  ConsentScreen,
  HomeScreen,
  ScouterScreen,
  SettingsScreen,
  VictoryScreen,
} from '../../screens';
import { NavBar, colors } from '../../components';
import { createCombatState, type UserStats } from '../../engine';

type AnyEl = React.ReactElement<Record<string, unknown>>;

interface DispatcherLike {
  useState: (initial: unknown) => [unknown, (next: unknown) => void];
  useEffect: (effect: () => void | (() => void)) => void;
  useMemo: <T>(factory: () => T) => T;
  useCallback: <T>(fn: T) => T;
  useContext: <T>(ctx: React.Context<T>) => T;
  useSyncExternalStore: <T>(
    subscribe: (onStoreChange: () => void) => () => void,
    getSnapshot: () => T
  ) => T;
  useDebugValue: (value: unknown) => void;
}

interface ReactInternals {
  __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: {
    ReactCurrentDispatcher: { current: DispatcherLike | null };
  };
}

function runWithDispatcher<T>(
  fn: () => T,
  overrides: Partial<DispatcherLike> = {}
): T {
  const slot = (React as unknown as ReactInternals)
    .__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
  const prev = slot.current;
  slot.current = {
    useState: overrides.useState ?? ((init: unknown) => [init, jest.fn()]),
    useEffect: overrides.useEffect ?? (() => undefined),
    useMemo: overrides.useMemo ?? (<V,>(factory: () => V): V => factory()),
    useCallback: overrides.useCallback ?? (<V,>(cb: V): V => cb),
    useContext:
      overrides.useContext ??
      (<V,>() => ({ tabBarVisible: true, setTabBarVisible: jest.fn() }) as unknown as V),
    useSyncExternalStore:
      overrides.useSyncExternalStore ??
      (<V,>(
        _sub: (onStoreChange: () => void) => () => void,
        getSnap: () => V
      ): V => getSnap()),
    useDebugValue: overrides.useDebugValue ?? (() => undefined),
  };
  try {
    return fn();
  } finally {
    slot.current = prev;
  }
}

function collectElements(node: React.ReactNode, out: AnyEl[] = []): AnyEl[] {
  if (!node) return out;
  if (Array.isArray(node)) {
    for (const c of node) collectElements(c, out);
    return out;
  }
  if (React.isValidElement(node)) {
    const el = node as AnyEl;
    out.push(el);
    collectElements(el.props.children as React.ReactNode, out);
  }
  return out;
}

function makeStats(overrides: Partial<UserStats> = {}): UserStats {
  return {
    schemaVersion: 1,
    powerLevel: 8,
    vectorLevels: { push: 8, pull: 8, legs: 8, core: 8 },
    calibratedStartingLevel: 8,
    clearedLevels: [],
    bossXP: 0,
    dailyCap: 2500,
    lifetimeXP: 0,
    bossEpochStartedAt: '2026-12-28T00:00:00.000Z',
    bossEpochBaseXP: 0,
    limitBreakEpochStartedAt: '2026-12-28T00:00:00.000Z',
    streak: 0,
    lastLoggedDate: null,
    fatigueState: 'none',
    fatigueXpDrained: 0,
    missedDayKeys: [],
    excusedDayKeys: [],
    restDays: ['SAT'],
    pendingRestDay: null,
    senzuBeans: 0,
    lastBeanStreakMilestone: 0,
    zenkai_damage_buff_percent: 0,
    consecutive_limit_breaks: 0,
    bossesDefeated: 0,
    lv16Clears: 0,
    bossHP: 6500,
    bossRegen: 75,
    thursday_ladder_pb_seconds: { '1': null, '2': null, '3': null, '4': null },
    lifetime_stats: { push: 0, pull: 0, squat: 0, rope: 0 },
    lastRecalibratedAt: null,
    consentAcceptedAt: '2026-12-28T00:00:00.000Z',
    analyticsOptIn: false,
    settings: {
      soundEnabled: true,
      hapticsEnabled: true,
      reducedMotion: 'auto',
      combatAssist: false,
      reminderEnabled: false,
      reminderTime: null,
    },
    createdAt: '2026-12-28T00:00:00.000Z',
    updatedAt: '2026-12-28T00:00:00.000Z',
    ...overrides,
  };
}

describe('firstRunStorage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('defaults to false when unset and persists boolean updates', async () => {
    expect(await getHasCompletedOnboarding()).toBe(false);
    await setHasCompletedOnboarding(true);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(ONBOARDING_COMPLETE_KEY, 'true');
    expect(await getHasCompletedOnboarding()).toBe(true);
    await setHasCompletedOnboarding(false);
    expect(await getHasCompletedOnboarding()).toBe(false);
  });
});

describe('resolveArenaTabState', () => {
  it('returns locked, ready, and active accurately', () => {
    expect(resolveArenaTabState(null, null)).toBe('locked');
    expect(resolveArenaTabState(makeStats(), null)).toBe('locked');
    expect(
      resolveArenaTabState(
        makeStats({ bossXP: 2500, dailyCap: 2500, consecutive_limit_breaks: 2 }),
        null
      )
    ).toBe('ready');

    const readyCombat = createCombatState({
      level: 8,
      zenkaiPercent: 0,
      assistMode: false,
      lv16Clears: 0,
    });
    const engagedCombat = { ...readyCombat, status: 'engaged' as const };
    expect(resolveArenaTabState(makeStats(), engagedCombat)).toBe('active');
  });
});

describe('RootNavigator first-run gate and stacks', () => {
  it('renders FirstRunStackNavigator (Consent -> Calibration, no tab bar) when onboarding is false', () => {
    const rootTree = runWithDispatcher(() =>
      RootNavigator({ initialHasCompletedOnboarding: false })
    ) as AnyEl;

    const rootEls = collectElements(rootTree);
    expect(rootEls.some((el) => el.type === FirstRunStackNavigator)).toBe(true);
    expect(rootEls.some((el) => el.type === MainTabsNavigator)).toBe(false);

    const firstRunTree = FirstRunStackNavigator();
    const screens = collectElements(firstRunTree).filter(
      (el) => el.props.name !== undefined
    );
    expect(screens.map((s) => s.props.name)).toEqual(['Consent', 'Calibration']);
    expect(screens.map((s) => s.props.component)).toEqual([
      ConsentScreen,
      CalibrationScreen,
    ]);
  });

  it('renders MainTabsNavigator (Home, ArenaStack->Victory, ScouterStack->Settings->Calibration) and excludes FirstRunStack', () => {
    const rootTree = runWithDispatcher(() =>
      RootNavigator({ initialHasCompletedOnboarding: true })
    ) as AnyEl;

    const rootEls = collectElements(rootTree);
    expect(rootEls.some((el) => el.type === MainTabsNavigator)).toBe(true);
    expect(rootEls.some((el) => el.type === FirstRunStackNavigator)).toBe(false);

    const tabsTree = runWithDispatcher(() => MainTabsNavigator()) as AnyEl;
    const tabs = collectElements(tabsTree).filter(
      (el) => el.props.name !== undefined
    );
    expect(tabs.map((t) => t.props.name)).toEqual(['Home', 'Arena', 'Scouter']);
    expect(tabs.map((t) => t.props.component)).toEqual([
      HomeScreen,
      ArenaStackNavigator,
      ScouterStackNavigator,
    ]);

    const arenaTree = ArenaStackNavigator();
    const arenaScreens = collectElements(arenaTree).filter(
      (el) => el.props.name !== undefined
    );
    expect(arenaScreens.map((s) => s.props.name)).toEqual(['ArenaMain', 'Victory']);
    expect(arenaScreens.map((s) => s.props.component)).toEqual([
      ArenaScreen,
      VictoryScreen,
    ]);

    const scouterTree = ScouterStackNavigator();
    const scouterScreens = collectElements(scouterTree).filter(
      (el) => el.props.name !== undefined
    );
    expect(scouterScreens.map((s) => s.props.name)).toEqual([
      'ScouterMain',
      'Settings',
      'Calibration',
    ]);
    expect(scouterScreens.map((s) => s.props.component)).toEqual(
      expect.arrayContaining([ScouterScreen, SettingsScreen])
    );
  });
});

describe('TabBarVisibilityContext and custom NavBar', () => {
  it('renders custom NavBar when visible and returns null when hidden', () => {
    const fakeState = {
      index: 0,
      routes: [{ name: 'Home', key: 'home-1' }],
    } as unknown as Parameters<typeof ScouterTabBar>[0]['state'];
    const fakeNav = {
      navigate: jest.fn(),
    } as unknown as Parameters<typeof ScouterTabBar>[0]['navigation'];

    const shown = runWithDispatcher(() =>
      ScouterTabBar({ state: fakeState, navigation: fakeNav })
    ) as AnyEl;
    expect(shown.type).toBe(NavBar);
    expect(shown.props.activeTab).toBe('home');

    const hidden = runWithDispatcher(
      () => ScouterTabBar({ state: fakeState, navigation: fakeNav }),
      {
        useContext: (<V,>() =>
          ({ tabBarVisible: false, setTabBarVisible: jest.fn() }) as unknown as V),
      }
    );
    expect(hidden).toBeNull();
  });

  it('hides tab bar style when setTabBarVisible(false) is called', () => {
    let visible = true;
    const setVisible = (next: unknown) => {
      visible = Boolean(next);
    };

    const providerTree = runWithDispatcher(
      () =>
        TabBarVisibilityProvider({
          initialVisible: true,
          children: null,
        }),
      {
        useState: () => [visible, setVisible],
      }
    ) as AnyEl;

    const initialValue = providerTree.props.value as ReturnType<
      typeof useTabBarVisibility
    >;
    expect(initialValue.tabBarVisible).toBe(true);
    expect(buildTabBarStyle(true)).toMatchObject({
      backgroundColor: colors['slate-glass'],
    });

    initialValue.setTabBarVisible(false);
    expect(visible).toBe(false);
    expect(buildTabBarStyle(visible)).toEqual({ display: 'none' });
  });
});
