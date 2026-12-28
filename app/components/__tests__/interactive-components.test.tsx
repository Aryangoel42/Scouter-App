import React from 'react';
import { SetChecklist, formatSetBoxLabel, type SetBoxItem } from '../SetChecklist';
import { RepStepper, previewPartialXP } from '../RepStepper';
import { NumberStepper, REPEAT_INTERVAL_MS } from '../NumberStepper';
import { Slider } from '../Slider';
import { VectorCard } from '../VectorCard';
import { StrikeGrid, type StrikeGridBundle } from '../StrikeGrid';
import { TimeDisplay, formatMMSS } from '../TimeDisplay';
import { PowerReading } from '../PowerReading';
import { LevelRoadmap, type RoadmapLevelItem } from '../LevelRoadmap';
import { ScouterVisor } from '../ScouterVisor';
import { BossRadar } from '../BossRadar';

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
}

interface ReactInternals {
  __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: {
    ReactCurrentDispatcher: { current: DispatcherLike | null };
  };
}

interface Harness {
  render: () => AnyEl;
  cleanup: () => void;
}

function createHarness(renderFn: () => React.ReactNode): Harness {
  const states: unknown[] = [];
  const refs: Array<{ current: unknown }> = [];
  const cleanups: Array<() => void> = [];

  const render = (): AnyEl => {
    let stateIdx = 0;
    let refIdx = 0;
    const slot = (React as unknown as ReactInternals)
      .__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
    const prev = slot.current;

    slot.current = {
      useState: (initial: unknown) => {
        const idx = stateIdx++;
        if (!(idx in states)) {
          states[idx] = typeof initial === 'function' ? (initial as () => unknown)() : initial;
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
      useEffect: (fn: () => void | (() => void)) => {
        const res = fn();
        if (typeof res === 'function') cleanups.push(res);
      },
    };

    try {
      return renderFn() as AnyEl;
    } finally {
      slot.current = prev;
    }
  };

  const cleanup = (): void => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      fn?.();
    }
  };

  return { render, cleanup };
}

describe('RepStepper and SetChecklist (Stage 5.5)', () => {
  it('computes proportional partial XP accurately', () => {
    expect(previewPartialXP(7, 10)).toBe(7);
    expect(previewPartialXP(1, 15)).toBe(1);
    expect(previewPartialXP(10, 15)).toBe(7);
    expect(previewPartialXP(5, 8)).toBe(6);
    expect(previewPartialXP(0, 10)).toBe(0);
    expect(previewPartialXP(10, 10)).toBe(10);
  });

  it('formats accessible set box labels accurately', () => {
    expect(formatSetBoxLabel('Push-ups', 2, 25, { state: 'full' }, 10, 'reps')).toBe(
      'Push-ups set 3 of 25, done'
    );
    expect(
      formatSetBoxLabel('Pull-ups', 0, 10, { state: 'partial', loggedReps: 7 }, 10, 'reps')
    ).toBe('Pull-ups set 1 of 10, partial 7 of 10 reps');
  });

  it('handles tap, long-press, EDIT REPS stepper path, and 25-box wrap', () => {
    const boxes: SetBoxItem[] = Array.from({ length: 25 }, (_, i) =>
      i === 2 ? { state: 'full' } : { state: 'empty' }
    );
    const onFull = jest.fn();
    const onPartial = jest.fn();
    const h = createHarness(() =>
      SetChecklist({
        name: 'Push-ups',
        target: 10,
        boxes,
        primary: true,
        onFull,
        onPartial,
      })
    );

    let tree = h.render();
    const allBoxes = flattenElements(tree).filter(
      (el) => typeof el.props.testID === 'string' && el.props.testID.startsWith('set-box-')
    );
    expect(allBoxes).toHaveLength(25);
    expect(allBoxes[2]?.props.accessibilityLabel).toBe('Push-ups set 3 of 25, done');

    // Tap empty box 0 calls onFull(0)
    (allBoxes[0]?.props.onPress as () => void)();
    expect(onFull).toHaveBeenCalledWith(0);

    // EDIT REPS button opens RepStepper for first empty box (index 0)
    const editBtn = findByTestID(tree, 'edit-reps-button');
    expect(editBtn).toBeDefined();
    (editBtn?.props.onPress as () => void)();
    tree = h.render();
    const stepperEl = flattenElements(tree).find((el) => el.type === RepStepper);
    expect(stepperEl?.props.visible).toBe(true);
    expect(stepperEl?.props.setNumber).toBe(1);

    // Confirm partial reps through RepStepper
    (stepperEl?.props.onConfirm as (r: number) => void)(7);
    expect(onPartial).toHaveBeenCalledWith(0, 7);

    // Long-press box 4 opens RepStepper for set 5
    tree = h.render();
    const box4 = findByTestID(tree, 'set-box-4');
    (box4?.props.onLongPress as () => void)();
    tree = h.render();
    const stepperAfterLP = flattenElements(tree).find((el) => el.type === RepStepper);
    expect(stepperAfterLP?.props.visible).toBe(true);
    expect(stepperAfterLP?.props.setNumber).toBe(5);
    h.cleanup();
  });
});

describe('NumberStepper and VectorCard (Stage 5.6)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('clamps min/max and supports hold-to-repeat with fake timers', () => {
    const onChange = jest.fn();
    const h = createHarness(() =>
      NumberStepper({
        label: 'Dips',
        value: 10,
        min: 0,
        max: 15,
        onChange,
      })
    );

    const tree = h.render();
    const inc = findByTestID(tree, 'stepper-inc');
    expect(inc).toBeDefined();
    (inc?.props.onLongPress as () => void)();
    jest.advanceTimersByTime(REPEAT_INTERVAL_MS * 3);
    (inc?.props.onPressOut as () => void)();
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(onChange).toHaveBeenLastCalledWith(13);

    // Advancing past max clamps cleanly at 15
    (inc?.props.onLongPress as () => void)();
    jest.advanceTimersByTime(REPEAT_INTERVAL_MS * 5);
    (inc?.props.onPressOut as () => void)();
    expect(onChange).toHaveBeenLastCalledWith(15);
    h.cleanup();
  });

  it('switches VectorCard between 1-move Slider and 2-move NumberSteppers', () => {
    const opts = [
      { tier: 1 as const, label: 'Incline' },
      { tier: 2 as const, label: 'Floor+Dip' },
      { tier: 3 as const, label: 'Archer' },
      { tier: 4 as const, label: 'Planche' },
    ];
    const singleTree = VectorCard({
      title: 'Push',
      computedLevel: 4,
      tierOptions: opts,
      selectedTier: 1,
      onSelectTier: jest.fn(),
      singleMove: {
        label: 'Incline Push-ups',
        value: 20,
        min: 1,
        max: 40,
        cap: 30,
        onChange: jest.fn(),
      },
    });
    expect(flattenElements(singleTree).some((el) => el.type === Slider)).toBe(true);
    expect(findByTestID(singleTree, 'vector-two-move')).toBeUndefined();

    const twoTree = VectorCard({
      title: 'Push',
      computedLevel: 5,
      tierOptions: opts,
      selectedTier: 2,
      onSelectTier: jest.fn(),
      twoMove: [
        { label: 'Floor Push-ups', value: 25, min: 0, max: 40, cap: 30, onChange: jest.fn() },
        { label: 'Dips', value: 0, min: 0, max: 25, cap: 15, onChange: jest.fn() },
      ],
    });
    expect(findByTestID(twoTree, 'vector-two-move')).toBeDefined();
    expect(flattenElements(twoTree).filter((el) => el.type === NumberStepper)).toHaveLength(2);
  });
});

describe('StrikeGrid and TimeDisplay (Stage 5.9)', () => {
  const tier2Bundles: StrikeGridBundle[] = [
    { label: 'PUSH', move: 'push', name: 'Push-ups', reps: 10, damage: 250 },
    { label: 'DIP', move: 'dip', name: 'Dips / sphinx', reps: 10, damage: 250 },
    { label: 'PULL', move: 'pull', name: 'Pull-ups', reps: 5, damage: 125 },
    { label: 'ROPE', move: 'rope', name: 'Double unders', reps: 25, damage: 50 },
  ];

  it('renders ENGAGE before engaged and suppresses onStrike when locked', () => {
    const onEngage = jest.fn();
    const onStrike = jest.fn();
    const readyTree = StrikeGrid({
      engaged: false,
      bundles: tier2Bundles,
      onEngage,
      onStrike,
    });
    const engageBtn = findByTestID(readyTree, 'strike-engage-btn');
    expect(engageBtn).toBeDefined();
    (engageBtn?.props.onPress as () => void)();
    expect(onEngage).toHaveBeenCalledTimes(1);

    const lockedTree = StrikeGrid({
      engaged: true,
      locked: true,
      bundles: tier2Bundles,
      onEngage,
      onStrike,
    });
    const pushBtn = findByTestID(lockedTree, 'strike-btn-push');
    expect(pushBtn?.props.disabled).toBe(true);
    expect(pushBtn?.props.accessibilityState).toEqual({ disabled: true });
    (pushBtn?.props.onPress as () => void)();
    expect(onStrike).not.toHaveBeenCalled();

    const activeTree = StrikeGrid({
      engaged: true,
      locked: false,
      bundles: tier2Bundles,
      onEngage,
      onStrike,
    });
    const activePush = findByTestID(activeTree, 'strike-btn-push');
    (activePush?.props.onPress as () => void)();
    expect(onStrike).toHaveBeenCalledWith(tier2Bundles[0]);
  });

  it('formats TimeDisplay in tabular mm:ss', () => {
    expect(formatMMSS(0)).toBe('00:00');
    expect(formatMMSS(65)).toBe('01:05');
    expect(formatMMSS(9)).toBe('00:09');
    const warn = TimeDisplay({ seconds: 9, variant: 'warning' });
    expect(warn.props.children).toBe('00:09');
  });
});

describe('PowerReading, LevelRoadmap, ScouterVisor, and BossRadar (Stages 5.7 & 5.10)', () => {
  it('skips count-up animation when reducedMotion is true on PowerReading', () => {
    const h = createHarness(() =>
      PowerReading({ targetPower: 11280, reducedMotion: true })
    );
    const tree = h.render();
    expect(findByTestID(tree, 'power-reading-status')?.props.children).toBe('LOCKED');
    expect(findByTestID(tree, 'power-reading-value')?.props.children).toBe('11,280');
    h.cleanup();
  });

  it('renders all 4 LevelRoadmap states with explicit words and expand/collapse', () => {
    const levels: RoadmapLevelItem[] = [
      {
        level: 1,
        formName: 'Base Form',
        bossName: 'Nappa',
        state: 'cleared',
        skills: ['Incline Push-ups 3×10'],
        graduationBenchmark: '15 clean floor push-ups',
      },
      {
        level: 2,
        formName: 'Kaioken',
        bossName: 'Vegeta (Scouter)',
        state: 'skipped',
        skills: ['Floor Push-ups 4×10'],
        graduationBenchmark: '3 strict pull-up negatives',
      },
      {
        level: 8,
        formName: 'SSJ 3',
        bossName: 'Majin Buu (Fat)',
        state: 'current',
        skills: ['Push-ups 10×25'],
        graduationBenchmark: 'Full notebook completed in < 60 min',
      },
      {
        level: 9,
        formName: 'SSJ 4',
        bossName: 'Baby Vegeta',
        state: 'locked',
        skills: ['Archer Push-ups 4×10/s'],
        graduationBenchmark: '5 clean pistol squats',
      },
    ];

    const h = createHarness(() => LevelRoadmap({ levels }));
    let tree = h.render();

    expect(findByTestID(tree, 'roadmap-toggle-1')?.props.accessibilityLabel).toContain('CLEARED');
    expect(findByTestID(tree, 'roadmap-toggle-2')?.props.accessibilityLabel).toContain('SKIPPED');
    expect(findByTestID(tree, 'roadmap-toggle-8')?.props.accessibilityLabel).toContain('CURRENT');
    expect(findByTestID(tree, 'roadmap-toggle-9')?.props.accessibilityLabel).toContain('LOCKED');
    expect(findByTestID(tree, 'roadmap-body-8')).toBeUndefined();

    // Expand LV 8
    (findByTestID(tree, 'roadmap-toggle-8')?.props.onPress as () => void)();
    tree = h.render();
    expect(findByTestID(tree, 'roadmap-body-8')).toBeDefined();

    // Collapse LV 8
    (findByTestID(tree, 'roadmap-toggle-8')?.props.onPress as () => void)();
    tree = h.render();
    expect(findByTestID(tree, 'roadmap-body-8')).toBeUndefined();
    h.cleanup();
  });

  it('renders ScouterVisor and BossRadar cleanly', () => {
    const visor = ScouterVisor({
      state: 'locked',
      powerValue: 11280,
      statusText: 'LOCKED // BASELINE RECORDED',
      formText: 'LV 8 · SSJ 3',
      targetLevel: 8,
      nodes: [
        { key: 'push', label: 'PUSH', level: 8 },
        { key: 'pull', label: 'PULL', level: 8 },
        { key: 'legs', label: 'LEGS', level: 8 },
        { key: 'core', label: 'CORE', level: 8 },
      ],
      reducedMotion: true,
    });
    expect(findByTestID(visor, 'visor-center-label')?.props.children).toBe('L8');

    const radar = BossRadar({
      bossName: 'Majin Buu (Fat)',
      bossMaxHp: 6500,
      xpRemaining: 80,
      limitBreakCount: 1,
    });
    expect(radar.props.testID).toBe('boss-radar');
  });
});
