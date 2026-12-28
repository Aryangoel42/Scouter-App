import React from 'react';
import { Modal } from 'react-native';
import { Button } from '../Button';
import { Overlay } from '../Overlay';
import { BottomSheet } from '../BottomSheet';
import { Pill } from '../Pill';
import { NavBar } from '../NavBar';
import { ICON_NAMES, Icon, Mark, LOCK_ON_S_PATH } from '../Icon';
import { XPBar, computeFilledSegments } from '../XPBar';
import { BossHP } from '../BossHP';
import { Badge } from '../Badge';
import { colors } from '../theme';

type AnyEl = React.ReactElement<Record<string, unknown>>;

interface DispatcherLike {
  useEffect: (effect: () => void | (() => void)) => void;
  useState: (init: unknown) => [unknown, (next: unknown) => void];
  useCallback: <T>(fn: T) => T;
}

interface ReactInternals {
  __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: {
    ReactCurrentDispatcher: { current: DispatcherLike | null };
  };
}

function runWithHooks<T>(
  fn: () => T,
  overrides: Partial<DispatcherLike> = {}
): T {
  const slot = (React as unknown as ReactInternals)
    .__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
  const prev = slot.current;
  slot.current = {
    useEffect: overrides.useEffect ?? (() => undefined),
    useState: overrides.useState ?? ((init: unknown) => [init, jest.fn()]),
    useCallback: overrides.useCallback ?? (<V,>(f: V): V => f),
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
    flatten(el.props.children as React.ReactNode, out);
  }
  return out;
}

describe('Button', () => {
  it('invokes onPress when enabled and announces label', () => {
    const onPress = jest.fn();
    const el = Button({ label: 'Engage', onPress, variant: 'primary' }) as AnyEl;
    expect(el.props.accessibilityRole).toBe('button');
    expect(el.props.accessibilityLabel).toBe('Engage');
    expect(el.props.accessibilityState).toEqual({ disabled: false });
    (el.props.onPress as () => void)();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('blocks press and sets disabled accessibilityState when disabled', () => {
    const onPress = jest.fn();
    const el = Button({ label: 'Engage', onPress, disabled: true }) as AnyEl;
    expect(el.props.disabled).toBe(true);
    expect(el.props.accessibilityState).toEqual({ disabled: true });
    expect(el.props.onPress).toBeUndefined();
  });
});

describe('Overlay, BottomSheet, and Pill', () => {
  it('wires Android back close handler on Overlay and BottomSheet', () => {
    const onCloseOverlay = jest.fn();
    const ov = Overlay({ visible: true, onClose: onCloseOverlay, children: null }) as AnyEl;
    expect(ov.type).toBe(Modal);
    (ov.props.onRequestClose as () => void)();
    expect(onCloseOverlay).toHaveBeenCalledTimes(1);

    const onCloseSheet = jest.fn();
    const sheet = BottomSheet({
      visible: true,
      onClose: onCloseSheet,
      children: null,
    }) as AnyEl;
    expect(sheet.type).toBe(Modal);
    (sheet.props.onRequestClose as () => void)();
    expect(onCloseSheet).toHaveBeenCalledTimes(1);
  });

  it('auto-dismisses Pill after durationMs using fake timers', () => {
    jest.useFakeTimers();
    try {
      const onDismiss = jest.fn();
      let cleanup: (() => void) | undefined;

      runWithHooks(
        () =>
          Pill({
            visible: true,
            message: 'SET LOGGED (-250 HP)',
            durationMs: 5000,
            actionLabel: 'UNDO',
            onAction: jest.fn(),
            onDismiss,
          }),
        {
          useEffect: (effect) => {
            const res = effect();
            if (typeof res === 'function') cleanup = res;
          },
        }
      );

      jest.advanceTimersByTime(4999);
      expect(onDismiss).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(onDismiss).toHaveBeenCalledTimes(1);
      cleanup?.();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('Icon and Lock-on S Mark', () => {
  it('renders all 19 icon names and Lock-on S mark path', () => {
    expect(ICON_NAMES).toHaveLength(19);
    for (const name of ICON_NAMES) {
      const svg = Icon({ name }) as AnyEl;
      expect(svg.props.viewBox).toBe('0 0 20 20');
    }
    const mark = Mark({ size: 24 }) as AnyEl;
    expect(mark.props.viewBox).toBe('0 0 256 256');
    const els = flatten(mark);
    expect(els.some((e) => e.props.d === LOCK_ON_S_PATH)).toBe(true);
  });
});

describe('NavBar accessibility labels', () => {
  it.each([
    ['locked', 'Arena, locked'],
    ['ready', 'Arena, boss ready'],
    ['active', 'Arena, active'],
  ] as const)('labels Arena tab correctly when arenaState=%s', (arenaState, expected) => {
    const bar = NavBar({
      activeTab: 'home',
      arenaState,
      onSelectTab: jest.fn(),
      reducedMotion: true,
    }) as AnyEl;
    const els = flatten(bar);
    const arenaTab = els.find((el) => el.props.testID === 'nav-tab-arena');
    expect(arenaTab?.props.accessibilityLabel).toBe(expected);
  });
});

describe('XPBar', () => {
  it('computes 0%, minimum 1 block, full, and clamps above max', () => {
    expect(computeFilledSegments(0, 2500, 20)).toBe(0);
    expect(computeFilledSegments(1, 2500, 20)).toBe(1);
    expect(computeFilledSegments(2500, 2500, 20)).toBe(20);
    expect(computeFilledSegments(9999, 2500, 20)).toBe(20);

    const bar = XPBar({
      value: 9999,
      max: 2500,
      state: 'full',
      limitBreakCount: 2,
      showXpFullPill: true,
    }) as AnyEl;
    const els = flatten(bar);
    const progress = els.find((el) => el.props.accessibilityRole === 'progressbar');
    expect(progress?.props.accessibilityValue).toEqual({
      min: 0,
      max: 2500,
      now: 2500,
    });
  });
});

describe('BossHP', () => {
  it('shows gold Zenkai badge when > 0 and clamps negative HP to 0', () => {
    const boss = BossHP({
      name: 'Majin Buu',
      hp: -50,
      maxHp: 6500,
      lagHp: 250,
      regenPerMin: 75,
      timerText: '00:42',
      zenkaiPercent: 10,
    }) as AnyEl;
    const els = flatten(boss);
    const badge = els.find(
      (el) => el.type === Badge && el.props.testID === 'boss-zenkai-badge'
    );
    expect(badge?.props.label).toBe('ZENKAI +10%');
    expect(badge?.props.tone).toBe('gold');

    const progress = els.find((el) => el.props.accessibilityRole === 'progressbar');
    expect(progress?.props.accessibilityValue).toEqual({
      min: 0,
      max: 6500,
      now: 0,
    });
    expect(colors['saiyan-gold']).toBeDefined();
  });
});
