import React from 'react';
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async () => null,
  setItem: async () => undefined,
  removeItem: async () => undefined,
}));
import { HomeScreen } from '../HomeScreen';
import { HomeIsometricModal } from '../HomeIsometricModal';
import { HomeRunCard } from '../HomeRunCard';
import { HomeStopwatchHeader } from '../HomeStopwatchHeader';
import { ThreatAlertModal } from '../ThreatAlertModal';
import { createAppStore, type AppStoreDeps } from '../../store/appStore';
import { getLevel, type CalibrationInput, type SetLog, type UserStats } from '../../engine';

type AnyEl = React.ReactElement<Record<string, unknown>>;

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

function findByTestID(root: React.ReactNode, id: string): AnyEl | undefined {
  return flattenElements(root).find((el) => el.props.testID === id);
}

interface DispatcherLike {
  useState: (initial: unknown) => [unknown, (next: unknown) => void];
  useCallback: <T>(fn: T) => T;
  useRef: (initial: unknown) => { current: unknown };
  useEffect: (fn: () => void | (() => void), deps?: ReadonlyArray<unknown>) => void;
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

function depsEqual(
  a: ReadonlyArray<unknown> | undefined,
  b: ReadonlyArray<unknown> | undefined
): boolean {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (!Object.is(a[i], b[i])) return false;
  }
  return true;
}

function createHarness(renderFn: () => React.ReactNode): {
  render: () => AnyEl;
  cleanup: () => void;
} {
  const states: unknown[] = [];
  const refs: Array<{ current: unknown }> = [];
  const effects: Array<{ deps: ReadonlyArray<unknown> | undefined; cleanup?: () => void }> = [];

  const render = (): AnyEl => {
    let stateIdx = 0;
    let refIdx = 0;
    let effectIdx = 0;
    const slot = (React as unknown as ReactInternals)
      .__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
    const prev = slot.current;

    slot.current = {
      useState: (initial: unknown) => {
        const idx = stateIdx++;
        if (!(idx in states)) {
          states[idx] =
            typeof initial === 'function' ? (initial as () => unknown)() : initial;
        }
        const setState = (next: unknown) => {
          states[idx] =
            typeof next === 'function'
              ? (next as (p: unknown) => unknown)(states[idx])
              : next;
        };
        return [states[idx], setState];
      },
      useCallback: <T,>(fn: T): T => fn,
      useRef: (initial: unknown) => {
        const idx = refIdx++;
        if (!(idx in refs)) {
          refs[idx] = { current: initial };
        }
        return refs[idx] as { current: unknown };
      },
      useEffect: (fn: () => void | (() => void), deps?: ReadonlyArray<unknown>) => {
        const idx = effectIdx++;
        const existing = effects[idx];
        if (!existing || !depsEqual(existing.deps, deps)) {
          existing?.cleanup?.();
          const res = fn();
          effects[idx] = {
            deps,
            cleanup: typeof res === 'function' ? res : undefined,
          };
        }
      },
      useSyncExternalStore: <T,>(
        _subscribe: (onStoreChange: () => void) => () => void,
        getSnapshot: () => T
      ): T => getSnapshot(),
      useDebugValue: () => undefined,
    };

    try {
      return renderFn() as AnyEl;
    } finally {
      slot.current = prev;
    }
  };

  const cleanup = (): void => {
    for (let i = effects.length - 1; i >= 0; i -= 1) {
      effects[i]?.cleanup?.();
    }
    effects.length = 0;
  };

  return { render, cleanup };
}

type StorageDep = NonNullable<AppStoreDeps['storage']>;
type RepoDep = NonNullable<AppStoreDeps['repository']>;

function createMemoryStorage(): StorageDep {
  const map = new Map<string, string>();
  return {
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => {
      map.set(k, v);
    },
    removeItem: async (k) => {
      map.delete(k);
    },
  };
}

function createFakeRepo(): RepoDep {
  let stats: UserStats | null = null;
  let sets: SetLog[] = [];
  let seq = 0;
  let activeFight: Awaited<ReturnType<RepoDep['loadActiveFight']>> = null;
  const listeners = new Set<(snapshot: { stats: UserStats | null; sets: readonly SetLog[]; hasPendingWrites: boolean }) => void>();

  const emit = (): void => {
    for (const l of listeners) {
      l({ stats, sets, hasPendingWrites: false });
    }
  };

  return {
    loadStats: async () => stats,
    saveStats: async (next) => {
      stats = next;
      emit();
    },
    listSets: async (dayKey) =>
      dayKey ? sets.filter((s) => s.dayKey === dayKey && !s.deleted) : sets.filter((s) => !s.deleted),
    appendSet: async (input) => {
      seq += 1;
      const saved: SetLog = { ...input, id: input.id ?? `set-${seq}` };
      sets = [...sets, saved];
      emit();
      return saved;
    },
    updateSet: async (updated) => {
      sets = sets.map((s) => (s.id === updated.id ? updated : s));
      emit();
      return updated;
    },
    removeSet: async (id, nowMs) => {
      let removed: SetLog | null = null;
      sets = sets.map((s) => {
        if (s.id === id) {
          removed = { ...s, deleted: true, updatedAt: new Date(nowMs).toISOString() };
          return removed;
        }
        return s;
      });
      emit();
      return removed;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    hasPendingWrites: () => false,
    syncNow: async () => ({
      stats,
      sets,
      hasPendingWrites: false,
      syncedAtMs: 0,
    }),
    saveActiveFight: async (snapshot) => {
      activeFight = snapshot;
    },
    loadActiveFight: async () => activeFight,
    clearActiveFight: async () => {
      activeFight = null;
    },
    reset: async () => {
      stats = null;
      sets = [];
      activeFight = null;
      emit();
    },
  };
}

const LV8_CAL_INPUT: CalibrationInput = {
  push: { tier: 2, value: 24, secondValue: 12 },
  pull: { tier: 2, value: 12 },
  legs: { tier: 2, value: 32, secondValue: 24 },
  core: { tier: 2, value: 50 },
};

async function flushPromises(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe('HomeScreen (Phase 6B)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('handles main day: Day 1 banner at 0 XP, full set +10, untick -10, partial 7/10 +7, final primary LB sheet', async () => {
    // 2026-12-28 is a Monday (main day)
    const monMs = Date.UTC(2026, 11, 28, 12, 0, 0);
    const storage = createMemoryStorage();
    const repo = createFakeRepo();
    const store = createAppStore({
      repository: repo,
      storage,
      now: () => monMs,
      utcOffsetMinutes: () => 0,
      feedback: () => ({ soundPlayed: false, hapticTriggered: false }),
    });

    await store.getState().acceptConsent(false);
    await store.getState().completeCalibration(LV8_CAL_INPUT);

    const h = createHarness(() => HomeScreen({ store, reducedMotion: true }));
    let tree = h.render();

    // Day 1 banner visible at 0 XP
    expect(findByTestID(tree, 'day1-banner')).toBeDefined();

    // Tap first set of Push-ups -> +10 XP
    const pushChecklist = findByTestID(tree, 'exercise-lv8-push-ups');
    expect(pushChecklist).toBeDefined();
    (pushChecklist?.props.onFull as (idx: number) => void)(0);
    await flushPromises();
    expect(store.getState().stats?.bossXP).toBe(10);

    // Untick set 0 -> back to 0 XP
    tree = h.render();
    const pushAfter = findByTestID(tree, 'exercise-lv8-push-ups');
    (pushAfter?.props.onClear as (idx: number) => void)(0);
    await flushPromises();
    expect(store.getState().stats?.bossXP).toBe(0);

    // Log partial 7/10 on Pull-ups (LV 8 pull-ups target is 10) -> +7 XP
    tree = h.render();
    const pullChecklist = findByTestID(tree, 'exercise-lv8-pull-ups');
    (pullChecklist?.props.onPartial as (idx: number, reps: number) => void)(0, 7);
    await flushPromises();
    expect(store.getState().stats?.bossXP).toBe(7);

    // Final set of Push-ups (primary, zero partials) opens Limit Break sheet
    tree = h.render();
    const pushFinal = findByTestID(tree, 'exercise-lv8-push-ups');
    (pushFinal?.props.onFull as (idx: number) => void)(9);
    tree = h.render();
    expect(findByTestID(tree, 'limit-break-sheet')?.props.visible).toBe(true);
    h.cleanup();
  });

  it('handles HomeIsometricModal 3s prep + countdown to 00:00 and Stop Early partial', () => {
    let fakeNow = 1_000_000;
    const onComplete = jest.fn();
    const onPartial = jest.fn();
    const onCancel = jest.fn();

    const h = createHarness(() =>
      HomeIsometricModal({
        visible: true,
        exerciseName: 'Plank',
        setNumber: 1,
        totalSets: 3,
        targetSeconds: 10,
        prepSeconds: 3,
        now: () => fakeNow,
        onFeedback: jest.fn(),
        onComplete,
        onPartial,
        onCancel,
      })
    );

    let tree = h.render();
    expect(findByTestID(tree, 'iso-prep-count')?.props.children).toBe('3');

    // Advance 3s prep -> enters holding
    fakeNow += 3_000;
    jest.advanceTimersByTime(500);
    tree = h.render();
    expect(findByTestID(tree, 'iso-time-display')?.props.seconds).toBe(10);

    // Stop early at 4s held
    fakeNow += 4_000;
    (findByTestID(tree, 'iso-stop-early-btn')?.props.onPress as () => void)();
    expect(onPartial).toHaveBeenCalledWith(4);
    h.cleanup();

    // Fresh modal runs to completion (00:00)
    let fakeNow2 = 2_000_000;
    const onComplete2 = jest.fn();
    const h2 = createHarness(() =>
      HomeIsometricModal({
        visible: true,
        exerciseName: 'Plank',
        setNumber: 2,
        totalSets: 3,
        targetSeconds: 5,
        prepSeconds: 3,
        now: () => fakeNow2,
        onFeedback: jest.fn(),
        onComplete: onComplete2,
        onPartial: jest.fn(),
        onCancel: jest.fn(),
      })
    );
    h2.render();
    fakeNow2 += 8_000;
    jest.advanceTimersByTime(500);
    expect(onComplete2).toHaveBeenCalledWith(5);
    h2.cleanup();
  });

  it('supports Tuesday rope toggle, Thursday stopwatch gate, Sunday run validation, and Saturday Recovery Pod', async () => {
    // Tuesday 2026-12-29
    const tueMs = Date.UTC(2026, 11, 29, 12, 0, 0);
    const tueStorage = createMemoryStorage();
    const tueStore = createAppStore({
      repository: createFakeRepo(),
      storage: tueStorage,
      now: () => tueMs,
      utcOffsetMinutes: () => 0,
      feedback: () => ({ soundPlayed: false, hapticTriggered: false }),
    });
    await tueStore.getState().acceptConsent(false);
    await tueStore.getState().completeCalibration(LV8_CAL_INPUT);
    const tueH = createHarness(() => HomeScreen({ store: tueStore, reducedMotion: true }));
    const tueTree = tueH.render();
    expect(findByTestID(tueTree, 'rope-workout-card')).toBeDefined();
    expect(findByTestID(tueTree, 'rope-toggle-0')).toBeDefined();
    expect(findByTestID(tueTree, 'rope-toggle-1')).toBeDefined();
    tueH.cleanup();

    // Thursday 2026-12-31
    const thuMs = Date.UTC(2026, 11, 31, 12, 0, 0);
    const thuStorage = createMemoryStorage();
    const thuStore = createAppStore({
      repository: createFakeRepo(),
      storage: thuStorage,
      now: () => thuMs,
      utcOffsetMinutes: () => 0,
      feedback: () => ({ soundPlayed: false, hapticTriggered: false }),
    });
    await thuStore.getState().acceptConsent(false);
    await thuStore.getState().completeCalibration(LV8_CAL_INPUT);
    const thuH = createHarness(() => HomeScreen({ store: thuStore, reducedMotion: true }));
    const thuTree = thuH.render();
    // Before START, ticking burpee box logs nothing
    const burpee = findByTestID(thuTree, 'exercise-ladder-burpees');
    (burpee?.props.onFull as (idx: number) => void)(0);
    await flushPromises();
    expect(thuStore.getState().todaySets).toHaveLength(0);
    thuH.cleanup();

    // Sunday run card disables Save at 0 km, enables at 5.0 km / 30 min
    const onSaveRun = jest.fn();
    const runH = createHarness(() =>
      HomeRunCard({
        sundayConfig: getLevel(8).sunday,
        savedRun: null,
        onSaveRun,
      })
    );
    let runTree = runH.render();
    expect(findByTestID(runTree, 'run-save-btn')?.props.disabled).toBe(true);
    (findByTestID(runTree, 'run-km-input')?.props.onChangeText as (v: string) => void)('5.0');
    (findByTestID(runTree, 'run-min-input')?.props.onChangeText as (v: string) => void)('30');
    runTree = runH.render();
    expect(findByTestID(runTree, 'run-save-btn')?.props.disabled).toBe(false);
    (findByTestID(runTree, 'run-save-btn')?.props.onPress as () => void)();
    expect(onSaveRun).toHaveBeenCalledWith(5.0, 30);
    runH.cleanup();

    // Saturday 2027-01-02 Recovery Pod + mobility (+25 XP once)
    const satMs = Date.UTC(2027, 0, 2, 12, 0, 0);
    const satStorage = createMemoryStorage();
    const satStore = createAppStore({
      repository: createFakeRepo(),
      storage: satStorage,
      now: () => satMs,
      utcOffsetMinutes: () => 0,
      feedback: () => ({ soundPlayed: false, hapticTriggered: false }),
    });
    await satStore.getState().acceptConsent(false);
    await satStore.getState().completeCalibration(LV8_CAL_INPUT);
    const satH = createHarness(() => HomeScreen({ store: satStore, reducedMotion: true }));
    const satTree = satH.render();
    expect(findByTestID(satTree, 'recovery-pod-card')).toBeDefined();
    (findByTestID(satTree, 'log-mobility-btn')?.props.onPress as () => void)();
    await flushPromises();
    expect(satStore.getState().stats?.bossXP).toBe(25);
    satH.cleanup();
  });

  it('handles fatigue flow (bean_offered -> accept, fatigued -> cardio -> cleared) and ThreatAlertModal dismiss', async () => {
    const monMs = Date.UTC(2026, 11, 28, 12, 0, 0);
    const storage = createMemoryStorage();
    const store = createAppStore({
      repository: createFakeRepo(),
      storage,
      now: () => monMs,
      utcOffsetMinutes: () => 0,
      feedback: () => ({ soundPlayed: false, hapticTriggered: false }),
    });
    await store.getState().acceptConsent(false);
    await store.getState().completeCalibration(LV8_CAL_INPUT);

    // bean_offered -> accept
    const baseStats = store.getState().stats;
    if (!baseStats) throw new Error('Expected stats');
    store.setState({
      stats: { ...baseStats, senzuBeans: 1, fatigueState: 'bean_offered', missedDayKeys: ['2026-12-27'] },
    });
    const h = createHarness(() => HomeScreen({ store, reducedMotion: true }));
    let tree = h.render();
    expect(findByTestID(tree, 'bean-offer-card')).toBeDefined();
    (findByTestID(tree, 'use-bean-btn')?.props.onPress as () => void)();
    await flushPromises();
    expect(store.getState().stats?.fatigueState).toBe('none');

    // fatigued -> LOG 20M CARDIO -> cleared
    const afterBean = store.getState().stats;
    if (!afterBean) throw new Error('Expected stats');
    store.setState({
      stats: { ...afterBean, fatigueState: 'fatigued', fatigueXpDrained: 125 },
    });
    tree = h.render();
    expect(findByTestID(tree, 'fatigue-banner')).toBeDefined();
    (findByTestID(tree, 'clear-fatigue-cardio-btn')?.props.onPress as () => void)();
    await flushPromises();
    expect(store.getState().stats?.fatigueState).toBe('cleared');
    tree = h.render();
    expect(findByTestID(tree, 'fatigue-cleared-banner')).toBeDefined();

    // Threat alert shows when unlocked and LATER dismisses it
    const unlockedStats = store.getState().stats;
    if (!unlockedStats) throw new Error('Expected stats');
    store.setState({
      stats: {
        ...unlockedStats,
        fatigueState: 'none',
        bossXP: unlockedStats.dailyCap,
        consecutive_limit_breaks: 2,
      },
      threatDeferredThisSession: false,
    });
    tree = h.render();
    const threatEl = flattenElements(tree).find((el) => el.type === ThreatAlertModal);
    expect(threatEl?.props.visible).toBe(true);
    (threatEl?.props.onLater as () => void)();
    expect(store.getState().threatDeferredThisSession).toBe(true);
    h.cleanup();
  });

  it('renders HomeStopwatchHeader new PB banner when beaten', () => {
    const tree = HomeStopwatchHeader({
      running: false,
      stopped: true,
      elapsedSeconds: 420,
      pbSeconds: 480,
      isNewPb: true,
      onStart: jest.fn(),
    });
    expect(findByTestID(tree, 'ladder-new-pb-banner')).toBeDefined();
  });
});
