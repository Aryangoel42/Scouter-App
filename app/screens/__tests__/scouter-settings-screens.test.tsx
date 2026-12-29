jest.mock('expo-font', () => ({
  useFonts: () => [true, null],
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
    multiRemove: jest.fn(async () => undefined),
    getAllKeys: jest.fn(async () => []),
  },
}));

import React from 'react';
import { ScouterScreen } from '../ScouterScreen';
import { SettingsScreen } from '../SettingsScreen';
import {
  Badge,
  BossRadar,
  LevelRoadmap,
  PowerReading,
  type RoadmapLevelItem,
} from '../../components';
import type { UserSettings, UserStats } from '../../engine';

type AnyEl = React.ReactElement<Record<string, unknown>>;

interface DispatcherLike {
  useState: (initial: unknown) => [unknown, (next: unknown) => void];
  useCallback: <T>(fn: T) => T;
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

function runWithState<T>(
  fn: () => T,
  initialStates: ReadonlyArray<unknown> = []
): T {
  const slot = (React as unknown as ReactInternals)
    .__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
  const prev = slot.current;
  let idx = 0;
  slot.current = {
    useState: (init: unknown) => {
      const value = idx < initialStates.length ? initialStates[idx] : init;
      idx += 1;
      return [value, jest.fn()];
    },
    useCallback: <V,>(cb: V): V => cb,
    useSyncExternalStore: <V,>(
      _sub: (onStoreChange: () => void) => () => void,
      getSnap: () => V
    ): V => getSnap(),
    useDebugValue: () => undefined,
  };
  try {
    return fn();
  } finally {
    slot.current = prev;
  }
}

function flatten(node: React.ReactNode, out: AnyEl[] = []): AnyEl[] {
  if (!node) return out;
  if (Array.isArray(node)) {
    for (const c of node) flatten(c, out);
    return out;
  }
  if (React.isValidElement(node)) {
    const el = node as AnyEl;
    out.push(el);
    flatten(el.props.rightSlot as React.ReactNode, out);
    flatten(el.props.children as React.ReactNode, out);
  }
  return out;
}

const BASE_SETTINGS: UserSettings = {
  soundEnabled: true,
  hapticsEnabled: true,
  reducedMotion: 'auto',
  combatAssist: false,
  reminderEnabled: false,
  reminderTime: '07:00',
};

function makeLv8Stats(overrides: Partial<UserStats> = {}): UserStats {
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
    lifetime_stats: { push: 120, pull: 40, squat: 200, rope: 500 },
    lastRecalibratedAt: null,
    consentAcceptedAt: '2026-12-28T00:00:00.000Z',
    analyticsOptIn: false,
    settings: BASE_SETTINGS,
    createdAt: '2026-12-28T00:00:00.000Z',
    updatedAt: '2026-12-28T00:00:00.000Z',
    ...overrides,
  };
}

describe('ScouterScreen (Stage 6.16)', () => {
  it('renders LV 8 calibrated user with 11,280 power, LV 1-7 SKIPPED, LV 8 CURRENT, totals, and gear nav', () => {
    const onOpenSettings = jest.fn();
    const tree = runWithState(() =>
      ScouterScreen({
        onOpenSettings,
        storeState: {
          stats: makeLv8Stats(),
          settings: BASE_SETTINGS,
          updateSettings: jest.fn(async () => undefined),
        },
      })
    ) as AnyEl;
    const els = flatten(tree);

    const reading = els.find((el) => el.type === PowerReading);
    expect(reading?.props.targetPower).toBe(11280);

    const roadmap = els.find((el) => el.type === LevelRoadmap);
    const levels = roadmap?.props.levels as ReadonlyArray<RoadmapLevelItem>;
    expect(levels).toHaveLength(16);
    for (let i = 0; i < 7; i++) {
      expect(levels[i]?.state).toBe('skipped');
    }
    expect(levels[7]?.state).toBe('current');
    for (let i = 8; i < 16; i++) {
      expect(levels[i]?.state).toBe('locked');
    }

    expect(els.find((el) => el.props.testID === 'total-push')?.props.children).toBe('120');
    expect(els.find((el) => el.props.testID === 'total-pull')?.props.children).toBe('40');
    expect(els.find((el) => el.props.testID === 'total-squat')?.props.children).toBe('200');
    expect(els.find((el) => el.props.testID === 'total-rope')?.props.children).toBe('500');

    const gearBtn = els.find((el) => el.props.testID === 'scouter-gear-btn');
    (gearBtn?.props.onPress as () => void)();
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('updates live power to 11,290 after +10 lifetimeXP', () => {
    const tree = runWithState(() =>
      ScouterScreen({
        storeState: {
          stats: makeLv8Stats({ lifetimeXP: 10, bossXP: 10 }),
          settings: BASE_SETTINGS,
          updateSettings: jest.fn(async () => undefined),
        },
      })
    ) as AnyEl;
    const reading = flatten(tree).find((el) => el.type === PowerReading);
    expect(reading?.props.targetPower).toBe(11290);
  });

  it('renders LV 16 user with 2 clears, CLEARS: 2 badge, and 30,000 Moro HP', () => {
    const lv16Stats = makeLv8Stats({
      powerLevel: 16,
      vectorLevels: { push: 16, pull: 16, legs: 16, core: 16 },
      calibratedStartingLevel: 1,
      clearedLevels: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      bossesDefeated: 17,
      lv16Clears: 2,
      bossHP: 30000,
    });
    const tree = runWithState(() =>
      ScouterScreen({
        storeState: {
          stats: lv16Stats,
          settings: BASE_SETTINGS,
          updateSettings: jest.fn(async () => undefined),
        },
      })
    ) as AnyEl;
    const els = flatten(tree);

    const clearsBadge = els.find(
      (el) => el.type === Badge && el.props.testID === 'scouter-clears-badge'
    );
    expect(clearsBadge?.props.label).toBe('CLEARS: 2');

    const radar = els.find((el) => el.type === BossRadar);
    expect(radar?.props.bossMaxHp).toBe(30000);
  });
});

describe('SettingsScreen (Stage 6.17)', () => {
  it('updates store settings across toggles, motion, rest day, and reminder', () => {
    const updateSettings = jest.fn(async () => undefined);
    const tree = runWithState(() =>
      SettingsScreen({
        storeState: {
          stats: makeLv8Stats(),
          settings: BASE_SETTINGS,
          hasPendingWrites: false,
          updateSettings,
          deleteAccount: jest.fn(async () => undefined),
        },
        nowMs: () => Date.parse('2026-12-29T12:00:00.000Z'),
      })
    ) as AnyEl;
    const els = flatten(tree);

    (els.find((el) => el.props.testID === 'toggle-sound')?.props.onToggle as () => void)();
    expect(updateSettings).toHaveBeenLastCalledWith({ soundEnabled: false });

    (els.find((el) => el.props.testID === 'toggle-haptics')?.props.onToggle as () => void)();
    expect(updateSettings).toHaveBeenLastCalledWith({ hapticsEnabled: false });

    (els.find((el) => el.props.testID === 'motion-on')?.props.onPress as () => void)();
    expect(updateSettings).toHaveBeenLastCalledWith({ reducedMotion: 'on' });

    (els.find((el) => el.props.testID === 'toggle-assist')?.props.onToggle as () => void)();
    expect(updateSettings).toHaveBeenLastCalledWith({ combatAssist: true });

    (els.find((el) => el.props.testID === 'rest-day-WED')?.props.onPress as () => void)();
    expect(updateSettings).toHaveBeenLastCalledWith({ restDay: 'WED' });

    (els.find((el) => el.props.testID === 'toggle-reminder')?.props.onToggle as () => void)();
    expect(updateSettings).toHaveBeenLastCalledWith({
      reminderEnabled: true,
      reminderTime: '07:00',
    });
  });

  it('disables recalibrate with days remaining during 30-day cooldown', () => {
    const tree = runWithState(() =>
      SettingsScreen({
        storeState: {
          stats: makeLv8Stats({
            lastRecalibratedAt: '2026-12-17T12:00:00.000Z',
          }),
          settings: BASE_SETTINGS,
          hasPendingWrites: false,
          updateSettings: jest.fn(async () => undefined),
          deleteAccount: jest.fn(async () => undefined),
        },
        nowMs: () => Date.parse('2026-12-29T12:00:00.000Z'),
      })
    ) as AnyEl;
    const els = flatten(tree);
    const recalBtn = els.find((el) => el.props.testID === 'settings-recalibrate-btn');
    expect(recalBtn?.props.disabled).toBe(true);
    expect(recalBtn?.props.label).toBe('18d left');
  });

  it('requires confirmation dialog before calling deleteAccount()', () => {
    const deleteAccount = jest.fn(async () => undefined);
    const treeClosed = runWithState(
      () =>
        SettingsScreen({
          storeState: {
            stats: makeLv8Stats(),
            settings: BASE_SETTINGS,
            hasPendingWrites: false,
            updateSettings: jest.fn(async () => undefined),
            deleteAccount,
          },
        }),
      [false, false, '07:00', null]
    ) as AnyEl;
    const closedOverlay = flatten(treeClosed).find(
      (el) => el.props.testID === 'delete-confirm-overlay'
    );
    expect(closedOverlay?.props.visible).toBe(false);
    expect(deleteAccount).not.toHaveBeenCalled();

    const treeOpen = runWithState(
      () =>
        SettingsScreen({
          storeState: {
            stats: makeLv8Stats(),
            settings: BASE_SETTINGS,
            hasPendingWrites: false,
            updateSettings: jest.fn(async () => undefined),
            deleteAccount,
          },
        }),
      [true, false, '07:00', null]
    ) as AnyEl;
    const confirmBtn = flatten(treeOpen).find(
      (el) => el.props.testID === 'confirm-delete-btn'
    );
    (confirmBtn?.props.onPress as () => void)();
    expect(deleteAccount).toHaveBeenCalledTimes(1);
  });
});
