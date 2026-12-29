jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-font', () => ({
  useFonts: () => [true, null],
}));

import React from 'react';
import { ConsentScreen } from '../ConsentScreen';
import { CalibrationScreen } from '../CalibrationScreen';
import { useAppStore } from '../../store';

type AnyEl = React.ReactElement<Record<string, unknown>>;

interface DispatcherLike {
  useState: <T>(init: T | (() => T)) => [T, (next: T | ((prev: T) => T)) => void];
  useCallback: <T extends (...args: never[]) => unknown>(fn: T) => T;
  useMemo: <T>(fn: () => T, deps?: readonly unknown[]) => T;
  useEffect: (effect: () => void | (() => void), deps?: readonly unknown[]) => void;
  useRef: <T>(init: T) => { current: T };
  useSyncExternalStore: <T>(
    subscribe: (onStoreChange: () => void) => () => void,
    getSnapshot: () => T,
  ) => T;
  useDebugValue: () => void;
}

interface ReactInternals {
  __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: {
    ReactCurrentDispatcher: { current: DispatcherLike | null };
  };
}

function createHarness() {
  const states: unknown[] = [];
  const refs: Array<{ current: unknown }> = [];
  const memos: Array<{ value: unknown; deps: readonly unknown[] | undefined }> = [];
  let cursor = 0;

  function depsEqual(
    prev: readonly unknown[] | undefined,
    next: readonly unknown[] | undefined,
  ): boolean {
    if (!prev || !next || prev.length !== next.length) return false;
    return prev.every((item, idx) => Object.is(item, next[idx]));
  }

  function render<T>(fn: () => T): T {
    cursor = 0;
    let stateIdx = 0;
    let refIdx = 0;
    let memoIdx = 0;

    const dispatcher: DispatcherLike = {
      useState<S>(init: S | (() => S)) {
        const i = stateIdx++;
        cursor += 1;
        if (!(i in states)) {
          states[i] = typeof init === 'function' ? (init as () => S)() : init;
        }
        const setState = (next: S | ((prev: S) => S)) => {
          const prev = states[i] as S;
          states[i] =
            typeof next === 'function' ? (next as (p: S) => S)(prev) : next;
        };
        return [states[i] as S, setState];
      },
      useCallback<F extends (...args: never[]) => unknown>(fnArg: F): F {
        cursor += 1;
        return fnArg;
      },
      useMemo<M>(fnArg: () => M, deps?: readonly unknown[]): M {
        const i = memoIdx++;
        cursor += 1;
        const existing = memos[i];
        if (!existing || !depsEqual(existing.deps, deps)) {
          memos[i] = { value: fnArg(), deps };
        }
        return memos[i]?.value as M;
      },
      useEffect() {
        cursor += 1;
      },
      useRef<R>(init: R): { current: R } {
        const i = refIdx++;
        cursor += 1;
        if (!refs[i]) {
          refs[i] = { current: init };
        }
        return refs[i] as { current: R };
      },
      useSyncExternalStore<S>(
        _subscribe: (onStoreChange: () => void) => () => void,
        getSnapshot: () => S,
      ): S {
        cursor += 1;
        return getSnapshot();
      },
      useDebugValue() {},
    };

    const internals = (React as unknown as ReactInternals)
      .__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
    const prev = internals.ReactCurrentDispatcher.current;
    internals.ReactCurrentDispatcher.current = dispatcher;
    try {
      void cursor;
      return fn();
    } finally {
      internals.ReactCurrentDispatcher.current = prev;
    }
  }

  return { render };
}

function collectElements(node: unknown, predicate: (el: AnyEl) => boolean): AnyEl[] {
  const results: AnyEl[] = [];
  function visit(n: unknown): void {
    if (!n || typeof n === 'string' || typeof n === 'number' || typeof n === 'boolean') {
      return;
    }
    if (Array.isArray(n)) {
      for (const child of n) visit(child);
      return;
    }
    if (React.isValidElement(n)) {
      const el = n as AnyEl;
      if (predicate(el)) results.push(el);
      visit(el.props.children);
    }
  }
  visit(node);
  return results;
}

function findByTestID(root: unknown, id: string): AnyEl | undefined {
  return collectElements(root, (el) => el.props.testID === id)[0];
}

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join('');
  if (React.isValidElement(node)) {
    return collectText((node as AnyEl).props.children);
  }
  return '';
}

describe('Phase 6A · Onboarding Screens (Stages 6.1–6.3)', () => {
  const originalState = useAppStore.getState();

  afterEach(() => {
    useAppStore.setState(originalState, true);
    jest.restoreAllMocks();
  });

  describe('ConsentScreen (Stage 6.1)', () => {
    it('renders disclaimer/privacy, defaults analytics OFF, toggles ON, and calls acceptConsent', async () => {
      const acceptConsent = jest.fn().mockResolvedValue(undefined);
      const navigate = jest.fn();
      useAppStore.setState({ acceptConsent });

      const harness = createHarness();
      let tree = harness.render(() => ConsentScreen({ navigation: { navigate } }));

      const fullText = collectText(tree);
      expect(fullText).toContain(
        'Scouter tracks bodyweight workouts for informational and motivational use. It is not medical advice.',
      );
      expect(fullText).toContain(
        'Analytics are off by default; we do not sell your data or show ads.',
      );

      let toggle = findByTestID(tree, 'consent-analytics-toggle');
      expect(toggle?.props.accessibilityState).toEqual({ checked: false });
      expect(collectText(toggle)).toContain('OFF');

      // Toggle ON
      (toggle?.props.onPress as () => void)();
      tree = harness.render(() => ConsentScreen({ navigation: { navigate } }));
      toggle = findByTestID(tree, 'consent-analytics-toggle');
      expect(toggle?.props.accessibilityState).toEqual({ checked: true });
      expect(collectText(toggle)).toContain('ON');

      // Continue
      const btn = findByTestID(tree, 'consent-continue-button');
      (btn?.props.onPress as () => void)();
      await Promise.resolve();
      await Promise.resolve();

      expect(acceptConsent).toHaveBeenCalledTimes(1);
      expect(acceptConsent).toHaveBeenCalledWith(true);
      expect(navigate).toHaveBeenCalledWith('Calibration');
    });
  });

  describe('CalibrationScreen (Stages 6.2–6.3)', () => {
    it('renders defaults as LV 8 and power 11,280', () => {
      const harness = createHarness();
      const tree = harness.render(() => CalibrationScreen({ reducedMotion: true }));
      const visor = findByTestID(tree, 'calibration-screen')
        ? collectElements(tree, (el) => typeof el.props.powerValue === 'number')[0]
        : undefined;

      expect(visor?.props.powerValue).toBe(11280);
      expect(visor?.props.targetLevel).toBe(8);
      expect(visor?.props.formText).toBe('LV 8 · SSJ 3');
      expect(visor?.props.state).toBe('calibrating');
    });

    it('drops level to LV 4 when Pull switches to Tier 1', () => {
      const harness = createHarness();
      let tree = harness.render(() => CalibrationScreen({ reducedMotion: true }));
      const pullCard = findByTestID(tree, 'vector-card-pull');
      (pullCard?.props.onSelectTier as (tier: 1 | 2 | 3 | 4) => void)(1);

      tree = harness.render(() => CalibrationScreen({ reducedMotion: true }));
      const visor = collectElements(tree, (el) => typeof el.props.powerValue === 'number')[0];
      expect(visor?.props.targetLevel).toBe(4);
      expect(visor?.props.formText).toBe('LV 4 · SSJ 1');
    });

    it('limits Push T2 to LV 5 when push-ups are 25 and dips are 0', () => {
      const harness = createHarness();
      let tree = harness.render(() => CalibrationScreen({ reducedMotion: true }));
      const pushCard = findByTestID(tree, 'vector-card-push');
      const twoMove = pushCard?.props.twoMove as readonly [
        { onChange: (v: number) => void },
        { onChange: (v: number) => void },
      ];
      twoMove[0].onChange(25);
      twoMove[1].onChange(0);

      tree = harness.render(() => CalibrationScreen({ reducedMotion: true }));
      const updatedPush = findByTestID(tree, 'vector-card-push');
      const visor = collectElements(tree, (el) => typeof el.props.powerValue === 'number')[0];

      expect(updatedPush?.props.computedLevel).toBe(5);
      expect(visor?.props.targetLevel).toBe(5);
      expect(visor?.props.formText).toBe('LV 5 · SSJ G2');
    });

    it('saves nothing until Enter Time Chamber is pressed after lock/edit/lock', async () => {
      const completeCalibration = jest.fn().mockResolvedValue(undefined);
      const onComplete = jest.fn();
      useAppStore.setState({ completeCalibration });

      const harness = createHarness();
      let tree = harness.render(() =>
        CalibrationScreen({ reducedMotion: true, onComplete }),
      );

      // Lock #1
      (findByTestID(tree, 'cal-lock-button')?.props.onPress as () => void)();
      tree = harness.render(() =>
        CalibrationScreen({ reducedMotion: true, onComplete }),
      );
      let visor = collectElements(tree, (el) => typeof el.props.powerValue === 'number')[0];
      expect(visor?.props.state).toBe('locked');
      expect(findByTestID(tree, 'cal-edit-button')).toBeTruthy();
      expect(findByTestID(tree, 'cal-enter-button')).toBeTruthy();
      expect(completeCalibration).not.toHaveBeenCalled();

      // Edit values unlocks visor
      (findByTestID(tree, 'cal-edit-button')?.props.onPress as () => void)();
      tree = harness.render(() =>
        CalibrationScreen({ reducedMotion: true, onComplete }),
      );
      visor = collectElements(tree, (el) => typeof el.props.powerValue === 'number')[0];
      expect(visor?.props.state).toBe('calibrating');
      expect(completeCalibration).not.toHaveBeenCalled();

      // Lock #2
      (findByTestID(tree, 'cal-lock-button')?.props.onPress as () => void)();
      tree = harness.render(() =>
        CalibrationScreen({ reducedMotion: true, onComplete }),
      );
      visor = collectElements(tree, (el) => typeof el.props.powerValue === 'number')[0];
      expect(visor?.props.state).toBe('locked');
      expect(completeCalibration).not.toHaveBeenCalled();

      // Enter Time Chamber commits once
      (findByTestID(tree, 'cal-enter-button')?.props.onPress as () => void)();
      await Promise.resolve();
      await Promise.resolve();

      expect(completeCalibration).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledTimes(1);
    });
  });
});
