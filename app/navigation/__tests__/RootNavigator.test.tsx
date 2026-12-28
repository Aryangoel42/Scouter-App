import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  FirstRunStackNavigator,
  MainTabsNavigator,
  ONBOARDING_COMPLETE_KEY,
  RootNavigator,
  ScouterStackNavigator,
  TabBarVisibilityProvider,
  buildTabBarStyle,
  getHasCompletedOnboarding,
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
} from '../../screens';
import { colors } from '../../components/theme';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (key: string) => store.get(key) ?? null),
      setItem: jest.fn(async (key: string, value: string) => {
        store.set(key, value);
      }),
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

type AnyEl = React.ReactElement<Record<string, unknown>>;

interface DispatcherLike {
  useState: (initial: unknown) => [unknown, (next: unknown) => void];
  useEffect: (effect: () => void | (() => void)) => void;
  useMemo: <T>(factory: () => T) => T;
  useContext: <T>(ctx: React.Context<T>) => T;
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
    useContext:
      overrides.useContext ??
      (<V,>() => ({ tabBarVisible: true, setTabBarVisible: jest.fn() }) as unknown as V),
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

describe('RootNavigator first-run gate', () => {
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

  it('renders MainTabsNavigator (Home, Arena, Scouter->Settings) and excludes FirstRunStack when onboarding is true', () => {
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
      ArenaScreen,
      ScouterStackNavigator,
    ]);

    const scouterTree = ScouterStackNavigator();
    const scouterScreens = collectElements(scouterTree).filter(
      (el) => el.props.name !== undefined
    );
    expect(scouterScreens.map((s) => s.props.name)).toEqual([
      'ScouterMain',
      'Settings',
    ]);
    expect(scouterScreens.map((s) => s.props.component)).toEqual([
      ScouterScreen,
      SettingsScreen,
    ]);
  });
});

describe('TabBarVisibilityContext and hiding', () => {
  it('hides the tab bar when setTabBarVisible(false) is called', () => {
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

    const hiddenTabsTree = runWithDispatcher(() => MainTabsNavigator(), {
      useContext: (<V,>() =>
        ({ tabBarVisible: false, setTabBarVisible: jest.fn() }) as unknown as V),
    }) as AnyEl;
    const screenOptions = hiddenTabsTree.props.screenOptions as {
      tabBarStyle?: { display?: string };
    };
    expect(screenOptions.tabBarStyle).toEqual({ display: 'none' });
  });
});
