jest.mock('expo-font', () => ({
  useFonts: jest.fn(() => [true, null]),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

const mockSetTabBarVisible = jest.fn();

jest.mock('../../navigation/TabBarVisibilityContext', () => ({
  useTabBarVisibility: () => ({
    tabBarVisible: true,
    setTabBarVisible: mockSetTabBarVisible,
  }),
}));

import React from 'react';
import {
  getLevel,
  type DayKey,
  type SetLog,
  type UserStats,
} from '../../engine';
import {
  NoopAnalyticsAdapter,
  NoopCrashAdapter,
  NoopNotificationSchedulerAdapter,
  ReminderNotificationService,
  TelemetryService,
} from '../../services';
import { createAppStore, type AppStoreDeps } from '../../store';
import { ArenaScreen, type VictoryTransitionPayload } from '../ArenaScreen';
import { VictoryScreen } from '../VictoryScreen';

type AnyEl = React.ReactElement<Record<string, unknown>>;
type TestRepository = NonNullable<AppStoreDeps['repository']>;
type TestStorage = NonNullable<AppStoreDeps['storage']>;
type ActiveFightSnapshot = Awaited<ReturnType<TestRepository['loadActiveFight']>>;
type NewSetInput = Parameters<TestRepository['appendSet']>[0];
type RepositoryListener = Parameters<TestRepository['subscribe']>[0];

interface DispatcherLike {
  useState: (initial: unknown) => [unknown, (next: unknown) => void];
  useCallback: <T>(fn: T) => T;
  useMemo: <T>(fn: () => T) => T;
  useRef: (initial: unknown) => { current: unknown };
  useEffect: (fn: () => void | (() => void), deps?: ReadonlyArray<unknown>) => void;
  useSyncExternalStore: <T>(
    subscribe: (cb: () => void) => () => void,
    getSnapshot: () => T
  ) => T;
  useDebugValue: (value: unknown) => void;
  useContext: <T>(ctx: { _currentValue: T }) => T;
}

interface ReactInternals {
  __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: {
    ReactCurrentDispatcher: { current: DispatcherLike | null };
  };
}

function createHarness(renderFn: () => React.ReactNode) {
  const states: unknown[] = [];
  const refs: Array<{ current: unknown }> = [];
  const prevEffectDeps: Array<ReadonlyArray<unknown> | undefined> = [];
  const cleanups: Array<(() => void) | undefined> = [];

  const render = (): AnyEl => {
    let stateIdx = 0;
    let refIdx = 0;
    let effectIdx = 0;
    const pendingEffects: Array<{ idx: number; fn: () => void | (() => void) }> = [];

    const slot = (React as unknown as ReactInternals)
      .__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
    const prev = slot.current;

    slot.current = {
      useState: (initial: unknown) => {
        const idx = stateIdx++;
        if (idx >= states.length) {
          states.push(typeof initial === 'function' ? (initial as () => unknown)() : initial);
        }
        const setter = (next: unknown) => {
          states[idx] =
            typeof next === 'function'
              ? (next as (prevVal: unknown) => unknown)(states[idx])
              : next;
        };
        return [states[idx], setter];
      },
      useCallback: <T,>(fn: T): T => fn,
      useMemo: <T,>(fn: () => T): T => fn(),
      useRef: (initial: unknown) => {
        const idx = refIdx++;
        if (idx >= refs.length) {
          refs.push({ current: initial });
        }
        return refs[idx]!;
      },
      useEffect: (fn, deps) => {
        const idx = effectIdx++;
        const prevDeps = prevEffectDeps[idx];
        const changed =
          prevDeps === undefined ||
          deps === undefined ||
          deps.length !== prevDeps.length ||
          deps.some((d, i) => !Object.is(d, prevDeps[i]));
        if (changed) {
          prevEffectDeps[idx] = deps;
          pendingEffects.push({ idx, fn });
        }
      },
      useSyncExternalStore: (_sub, getSnapshot) => getSnapshot(),
      useDebugValue: () => undefined,
      useContext: (ctx) => ctx._currentValue,
    };

    let tree: React.ReactNode;
    try {
      tree = renderFn();
    } finally {
      slot.current = prev;
    }

    for (const item of pendingEffects) {
      cleanups[item.idx]?.();
      const cleanup = item.fn();
      cleanups[item.idx] = typeof cleanup === 'function' ? cleanup : undefined;
    }

    return tree as AnyEl;
  };

  const cleanup = () => {
    for (const fn of cleanups) {
      fn?.();
    }
  };

  return { render, cleanup };
}

function flattenElements(node: React.ReactNode, out: AnyEl[] = []): AnyEl[] {
  if (!node) return out;
  if (Array.isArray(node)) {
    for (const child of node) flattenElements(child, out);
    return out;
  }
  if (React.isValidElement(node)) {
    const el = node as AnyEl;
    out.push(el);
    flattenElements(el.props.children as React.ReactNode, out);
  }
  return out;
}

function collectStrings(node: React.ReactNode, out: string[] = []): string[] {
  if (typeof node === 'string' || typeof node === 'number') {
    out.push(String(node));
    return out;
  }
  if (Array.isArray(node)) {
    for (const child of node) collectStrings(child, out);
    return out;
  }
  if (React.isValidElement(node)) {
    const props = (node as AnyEl).props;
    for (const key of ['title', 'body', 'label', 'name', 'message', 'actionLabel', 'eyebrow']) {
      const val = props[key];
      if (typeof val === 'string') out.push(val);
    }
    collectStrings(props.children as React.ReactNode, out);
  }
  return out;
}

function findByTestID(root: React.ReactNode, id: string): AnyEl | undefined {
  return flattenElements(root).find((el) => el.props.testID === id);
}

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 8; i += 1) {
    await Promise.resolve();
  }
}

class MemoryStorage implements TestStorage {
  readonly map = new Map<string, string>();
  async getItem(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
  async removeItem(key: string): Promise<void> {
    this.map.delete(key);
  }
}

class FakeRepository implements TestRepository {
  stats: UserStats | null = null;
  sets: SetLog[] = [];
  activeFight: ActiveFightSnapshot = null;
  private listeners = new Set<RepositoryListener>();
  private idSeq = 0;

  async loadStats(): Promise<UserStats | null> {
    return this.stats;
  }
  async saveStats(stats: UserStats): Promise<void> {
    this.stats = stats;
    this.emit();
  }
  async listSets(dayKey?: DayKey): Promise<SetLog[]> {
    return dayKey ? this.sets.filter((s) => s.dayKey === dayKey) : [...this.sets];
  }
  async appendSet(input: NewSetInput): Promise<SetLog> {
    this.idSeq += 1;
    const set: SetLog = { ...input, id: input.id ?? `arena-set-${this.idSeq}` };
    this.sets = [...this.sets, set];
    this.emit();
    return set;
  }
  async updateSet(set: SetLog): Promise<SetLog> {
    this.sets = this.sets.map((s) => (s.id === set.id ? set : s));
    this.emit();
    return set;
  }
  async removeSet(id: string, nowMs: number): Promise<SetLog | null> {
    const found = this.sets.find((s) => s.id === id);
    if (!found) return null;
    const tombstoned: SetLog = {
      ...found,
      deleted: true,
      updatedAt: new Date(nowMs).toISOString(),
    };
    this.sets = this.sets.map((s) => (s.id === id ? tombstoned : s));
    this.emit();
    return tombstoned;
  }
  subscribe(listener: RepositoryListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  hasPendingWrites(): boolean {
    return false;
  }
  async syncNow() {
    return { stats: this.stats, sets: [...this.sets] };
  }
  async saveActiveFight(snapshot: NonNullable<ActiveFightSnapshot>): Promise<void> {
    this.activeFight = snapshot;
  }
  async loadActiveFight(): Promise<ActiveFightSnapshot> {
    return this.activeFight;
  }
  async clearActiveFight(): Promise<void> {
    this.activeFight = null;
  }
  async reset(): Promise<void> {
    this.stats = null;
    this.sets = [];
    this.activeFight = null;
    this.emit();
  }
  private emit(): void {
    for (const l of this.listeners) {
      l({ stats: this.stats, sets: [...this.sets], hasPendingWrites: false });
    }
  }
}

function makeStats(level: number, overrides: Partial<UserStats> = {}): UserStats {
  const lvl = getLevel(level);
  return {
    schemaVersion: 1,
    powerLevel: level,
    vectorLevels: { push: level, pull: level, legs: level, core: level },
    calibratedStartingLevel: level,
    clearedLevels: [],
    bossXP: lvl.xpCap,
    dailyCap: lvl.xpCap,
    lifetimeXP: lvl.xpCap,
    bossEpochStartedAt: '2026-12-28T08:00:00.000Z',
    bossEpochBaseXP: 0,
    limitBreakEpochStartedAt: '2026-12-28T08:00:00.000Z',
    streak: 4,
    lastLoggedDate: '2026-12-28',
    fatigueState: 'none',
    fatigueXpDrained: 0,
    missedDayKeys: [],
    excusedDayKeys: [],
    restDays: ['SAT'],
    pendingRestDay: null,
    senzuBeans: 0,
    lastBeanStreakMilestone: 0,
    zenkai_damage_buff_percent: 0,
    consecutive_limit_breaks: 2,
    bossesDefeated: 0,
    lv16Clears: 0,
    bossHP: lvl.boss.maxHP,
    bossRegen: lvl.boss.regenPerMin,
    thursday_ladder_pb_seconds: { '1': null, '2': null, '3': null, '4': null },
    lifetime_stats: { push: 0, pull: 0, squat: 0, rope: 0 },
    lastRecalibratedAt: null,
    consentAcceptedAt: '2026-12-28T07:55:00.000Z',
    analyticsOptIn: false,
    settings: {
      soundEnabled: true,
      hapticsEnabled: true,
      reducedMotion: 'auto',
      combatAssist: false,
      reminderEnabled: false,
      reminderTime: null,
    },
    createdAt: '2026-12-28T08:00:00.000Z',
    updatedAt: '2026-12-28T08:00:00.000Z',
    ...overrides,
  };
}

function createTestStore(
  initialStats: UserStats,
  initialMs = Date.UTC(2026, 11, 28, 12, 0, 0)
) {
  let clockMs = initialMs;
  const repo = new FakeRepository();
  repo.stats = initialStats;
  const store = createAppStore({
    repository: repo,
    storage: new MemoryStorage(),
    now: () => clockMs,
    utcOffsetMinutes: () => 0,
    feedback: () => ({ soundPlayed: true, hapticTriggered: true }),
    telemetry: new TelemetryService({
      crashAdapter: new NoopCrashAdapter(),
      analyticsAdapter: new NoopAnalyticsAdapter(),
    }),
    notifications: new ReminderNotificationService({
      adapter: new NoopNotificationSchedulerAdapter(),
    }),
  });
  store.setState({ stats: initialStats, initialized: true, hasCompletedOnboarding: true });
  return {
    store,
    repo,
    advanceClock: (ms: number) => {
      clockMs += ms;
    },
  };
}

describe('Phase 6C · ArenaScreen and VictoryScreen (Stages 6.11–6.14)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockSetTabBarVisible.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders Locked Arena with boss info, XP remaining, and NO Engage button', () => {
    const { store } = createTestStore(
      makeStats(8, { bossXP: 1800, dailyCap: 2500, consecutive_limit_breaks: 1 })
    );

    const h = createHarness(() => ArenaScreen({ store, reducedMotion: true }));
    const tree = h.render();
    const strings = collectStrings(tree);

    expect(findByTestID(tree, 'arena-locked-view')).toBeDefined();
    expect(findByTestID(tree, 'arena-strike-grid')).toBeUndefined();
    expect(strings).toContain('Majin Buu (Fat)');
    expect(strings).toContain('700 XP');
    expect(strings).toContain('LIMIT BREAK 1/2');
    expect(mockSetTabBarVisible).toHaveBeenCalledWith(true);
    h.cleanup();
  });

  it('hides tab bar during fight, enforces 600ms lockout, supports Undo, and transitions cleanly to Victory once', async () => {
    const { store, advanceClock } = createTestStore(makeStats(1));
    const onVictory = jest.fn<void, [VictoryTransitionPayload]>();

    const h = createHarness(() =>
      ArenaScreen({ store, onVictory, reducedMotion: true })
    );
    let tree = h.render();

    // Engage via StrikeGrid onEngage -> tab bar hides
    const gridBefore = findByTestID(tree, 'arena-strike-grid')!;
    (gridBefore.props.onEngage as () => void)();
    await flushMicrotasks();
    tree = h.render();

    expect(store.getState().combat?.status).toBe('engaged');
    expect(mockSetTabBarVisible).toHaveBeenLastCalledWith(false);

    // First PUSH strike (-100 HP -> 900 HP) and Undo pill appears
    const gridEngaged = findByTestID(tree, 'arena-strike-grid')!;
    const pushBundle = (gridEngaged.props.bundles as Array<{ move: string; label: string; name: string; reps: number; damage: number }>)[0]!;
    (gridEngaged.props.onStrike as (b: typeof pushBundle) => void)(pushBundle);
    await flushMicrotasks();
    tree = h.render();

    expect(store.getState().combat?.currentHP).toBe(900);
    expect(findByTestID(tree, 'arena-undo-pill')).toBeDefined();
    expect(findByTestID(tree, 'arena-strike-grid')?.props.locked).toBe(true);

    // Immediate double-tap inside 600ms lockout is ignored
    advanceClock(200);
    (findByTestID(tree, 'arena-strike-grid')!.props.onStrike as (b: typeof pushBundle) => void)(
      pushBundle
    );
    await flushMicrotasks();
    expect(store.getState().combat?.currentHP).toBe(900);
    expect(store.getState().combat?.strikesLogged).toBe(1);

    // Tap UNDO restores HP to 1000
    advanceClock(500);
    jest.advanceTimersByTime(600);
    tree = h.render();
    (findByTestID(tree, 'arena-undo-pill')!.props.onAction as () => void)();
    await flushMicrotasks();
    tree = h.render();
    expect(store.getState().combat?.currentHP).toBe(1000);
    expect(store.getState().combat?.strikesLogged).toBe(0);

    // Land 10 strikes spaced 1000ms apart to defeat Nappa (1,000 HP)
    for (let i = 0; i < 10; i += 1) {
      advanceClock(1000);
      jest.advanceTimersByTime(1000);
      tree = h.render();
      const grid = findByTestID(tree, 'arena-strike-grid')!;
      (grid.props.onStrike as (b: typeof pushBundle) => void)(pushBundle);
      await flushMicrotasks();
    }

    // Re-render triggers win effect -> claimVictory runs ONCE, undo pill is absent, onVictory fires with LV 2
    tree = h.render();
    await flushMicrotasks();
    tree = h.render();

    expect(findByTestID(tree, 'arena-undo-pill')).toBeUndefined();
    expect(store.getState().stats?.powerLevel).toBe(2);
    expect(store.getState().stats?.bossesDefeated).toBe(1);
    expect(onVictory).toHaveBeenCalledTimes(1);
    expect(onVictory).toHaveBeenCalledWith({
      previousLevel: 1,
      newLevel: 2,
      wasLv16Clear: false,
      lv16Clears: 0,
    });
    h.cleanup();
  });

  it('handles Pause -> Resume, Retreat -> Stay, Leave Arena -> Home, and Timed Out banner', async () => {
    const onNavigateHome = jest.fn();
    const { store, advanceClock } = createTestStore(makeStats(8));

    const h = createHarness(() =>
      ArenaScreen({ store, onNavigateHome, reducedMotion: true })
    );
    let tree = h.render();

    // Engage
    (findByTestID(tree, 'arena-strike-grid')!.props.onEngage as () => void)();
    await flushMicrotasks();
    tree = h.render();

    // Pause -> clock frozen overlay visible
    (findByTestID(tree, 'arena-pause-btn')!.props.onPress as () => void)();
    await flushMicrotasks();
    tree = h.render();
    expect(findByTestID(tree, 'arena-paused-overlay')?.props.visible).toBe(true);
    expect(collectStrings(tree)).toContain('COMBAT PAUSED — CLOCK FROZEN');

    // Resume keeps regen clock frozen during pause
    advanceClock(10_000);
    (findByTestID(tree, 'arena-resume-btn')!.props.onPress as () => void)();
    await flushMicrotasks();
    tree = h.render();
    expect(store.getState().combat?.status).toBe('engaged');
    expect(store.getState().combat?.regenElapsedMs).toBe(0);

    // Pause -> Retreat -> Stay keeps fight alive
    (findByTestID(tree, 'arena-pause-btn')!.props.onPress as () => void)();
    await flushMicrotasks();
    tree = h.render();
    (findByTestID(tree, 'arena-open-retreat-btn')!.props.onPress as () => void)();
    await flushMicrotasks();
    tree = h.render();
    expect(findByTestID(tree, 'arena-retreat-overlay')?.props.visible).toBe(true);
    expect(collectStrings(tree)).toContain(
      'RETREAT FROM ARENA? BOSS HP WILL RESET. YOU GAIN +5% ZENKAI DMG.'
    );
    (findByTestID(tree, 'arena-stay-btn')!.props.onPress as () => void)();
    await flushMicrotasks();
    tree = h.render();
    expect(store.getState().combat?.status).toBe('engaged');

    // Leave Arena resets fight and returns Home
    (findByTestID(tree, 'arena-pause-btn')!.props.onPress as () => void)();
    await flushMicrotasks();
    tree = h.render();
    (findByTestID(tree, 'arena-open-retreat-btn')!.props.onPress as () => void)();
    await flushMicrotasks();
    tree = h.render();
    (findByTestID(tree, 'arena-leave-btn')!.props.onPress as () => void)();
    await flushMicrotasks();
    expect(onNavigateHome).toHaveBeenCalledTimes(1);

    // Re-engage and trigger 180s idle timeout -> shows BOSS ESCAPED banner
    tree = h.render();
    (findByTestID(tree, 'arena-strike-grid')!.props.onEngage as () => void)();
    await flushMicrotasks();
    advanceClock(181_000);
    await store.getState().tickCombat();
    tree = h.render();
    expect(findByTestID(tree, 'arena-timeout-banner')).toBeDefined();
    expect(collectStrings(tree)).toContain('BOSS ESCAPED — +5% ZENKAI BUFF APPLIED');
    h.cleanup();
  });

  it('renders VictoryScreen for LV 2 evolution and for LV 16 clear counter', () => {
    const onReturn = jest.fn();
    const hLv2 = createHarness(() =>
      VictoryScreen({
        level: 2,
        wasLv16Clear: false,
        onReturnToChamber: onReturn,
        reducedMotion: true,
      })
    );
    const lv2Tree = hLv2.render();
    const lv2Strings = collectStrings(lv2Tree);
    expect(lv2Strings).toContain('LIMIT BREAK');
    expect(lv2Strings).toContain('LV 2 · KAIOKEN');
    expect(lv2Strings).toContain('Floor Push-ups');
    (findByTestID(lv2Tree, 'victory-return-btn')!.props.onPress as () => void)();
    expect(onReturn).toHaveBeenCalledTimes(1);
    hLv2.cleanup();

    const hLv16 = createHarness(() =>
      VictoryScreen({
        level: 16,
        wasLv16Clear: true,
        lv16Clears: 2,
        reducedMotion: true,
      })
    );
    const lv16Tree = hLv16.render();
    const lv16Strings = collectStrings(lv16Tree);
    expect(lv16Strings).toContain('BOSS CLEARED · CLEAR #2');
    expect(lv16Strings).toContain('LV 16 · PUI');
    expect(lv16Strings).toContain('Planche Push-ups');
    hLv16.cleanup();
  });
});
