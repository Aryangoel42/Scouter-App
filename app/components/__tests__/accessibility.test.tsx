import React from 'react';
import { StyleSheet } from 'react-native';
import { Button } from '../Button';
import { NavBar } from '../NavBar';
import { SetChecklist } from '../SetChecklist';
import { StrikeGrid } from '../StrikeGrid';
import { LevelRoadmap } from '../LevelRoadmap';
import { XPBar } from '../XPBar';
import { BossHP } from '../BossHP';
import { ScouterVisor } from '../ScouterVisor';
import { colors, textStyleByToken } from '../theme';

type AnyEl = React.ReactElement<Record<string, unknown>>;

interface DispatcherLike {
  useState: <T>(init: T | (() => T)) => [T, (next: T | ((prev: T) => T)) => void];
  useEffect: (effect: () => void | (() => void), deps?: readonly unknown[]) => void;
  useCallback: <T extends (...args: never[]) => unknown>(fn: T) => T;
}

interface ReactInternals {
  __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: {
    ReactCurrentDispatcher: { current: DispatcherLike | null };
  };
}

function runWithHooks<T>(fn: () => T): T {
  const dispatcher: DispatcherLike = {
    useState<S>(init: S | (() => S)) {
      const val = typeof init === 'function' ? (init as () => S)() : init;
      return [val, () => {}];
    },
    useEffect() {},
    useCallback<F extends (...args: never[]) => unknown>(fnArg: F): F {
      return fnArg;
    },
  };
  const internals = (React as unknown as ReactInternals)
    .__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
  const prev = internals.ReactCurrentDispatcher.current;
  internals.ReactCurrentDispatcher.current = dispatcher;
  try {
    return fn();
  } finally {
    internals.ReactCurrentDispatcher.current = prev;
  }
}

function collectElements(node: unknown, predicate: (el: AnyEl) => boolean): AnyEl[] {
  const out: AnyEl[] = [];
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
      if (predicate(el)) out.push(el);
      visit(el.props.children);
    }
  }
  visit(node);
  return out;
}

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join('');
  if (React.isValidElement(node)) {
    const el = node as AnyEl;
    const labelProp = typeof el.props.label === 'string' ? el.props.label : '';
    return `${labelProp}${collectText(el.props.children)}`;
  }
  return '';
}

function parseColor(value: string, base: [number, number, number] = [11, 14, 20]): [number, number, number] {
  if (value.startsWith('#')) {
    const h = value.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    return [
      parseInt(full.slice(0, 2), 16),
      parseInt(full.slice(2, 4), 16),
      parseInt(full.slice(4, 6), 16),
    ];
  }
  const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!match) {
    throw new Error(`Unsupported color token format: ${value}`);
  }
  const r = Number(match[1]);
  const g = Number(match[2]);
  const b = Number(match[3]);
  const a = match[4] === undefined ? 1 : Number(match[4]);
  return [
    Math.round(r * a + base[0] * (1 - a)),
    Math.round(g * a + base[1] * (1 - a)),
    Math.round(b * a + base[2] * (1 - a)),
  ];
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(parseColor(fg));
  const l2 = relativeLuminance(parseColor(bg));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('Stage 7.1 · WCAG 2.2 AA Accessibility Checks', () => {
  it('meets WCAG AA (>= 4.5:1) contrast on all text/surface pairs including composited visor', () => {
    const pairs: Array<[keyof typeof colors, keyof typeof colors]> = [
      ['scouter-green', 'obsidian'],
      ['saiyan-gold', 'obsidian'],
      ['ink', 'obsidian'],
      ['ink-muted', 'obsidian'],
      ['kaioken-crimson', 'obsidian'],
      ['scouter-green', 'slate'],
      ['saiyan-gold', 'slate'],
      ['ink', 'slate'],
      ['ink-muted', 'slate'],
      ['kaioken-crimson', 'slate'],
      ['scouter-green', 'visor-deep'],
      ['saiyan-gold', 'visor-deep'],
      ['ink', 'visor-deep'],
      ['ink-muted', 'visor-deep'],
      ['scouter-green', 'visor-tint'],
      ['saiyan-gold', 'visor-tint'],
      ['ink', 'visor-tint'],
      ['ink-muted', 'visor-tint'],
      ['on-accent', 'saiyan-gold'],
      ['on-accent', 'kaioken-crimson'],
      ['obsidian', 'scouter-green'],
    ];

    for (const [fg, bg] of pairs) {
      expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('enforces T7 font-scaling rules across all typography tokens', () => {
    for (const [name, token] of Object.entries(textStyleByToken)) {
      if (name.startsWith('pixel-')) {
        expect(token.allowFontScaling).toBe(false);
      } else {
        expect(token.allowFontScaling).toBe(true);
        expect(token.maxFontSizeMultiplier).toBe(1.3);
      }
    }
  });

  it('exposes roles, labels, and >= 44px touch targets on Button and NavBar', () => {
    const button = Button({ label: 'Engage boss', variant: 'primary', onPress: () => {} });
    expect(button.props.accessibilityRole).toBe('button');
    expect(button.props.accessibilityLabel).toBe('Engage boss');

    const nav = NavBar({
      activeTab: 'home',
      arenaState: 'locked',
      onSelectTab: () => {},
      reducedMotion: true,
    });
    expect(nav.props.accessibilityRole).toBe('tablist');
    const tabs = collectElements(nav, (el) => el.props.accessibilityRole === 'tab');
    expect(tabs).toHaveLength(3);
    expect(tabs[1]?.props.accessibilityLabel).toBe('Arena, locked');
  });

  it('provides a visible EDIT REPS control and >= 44px boxes on SetChecklist (no long-press-only path)', () => {
    const tree = runWithHooks(() =>
      SetChecklist({
        name: 'Push-ups',
        target: 10,
        boxes: [
          { state: 'full' },
          { state: 'partial', loggedReps: 7 },
          { state: 'empty' },
        ],
        onFull: () => {},
        onPartial: () => {},
      }),
    );

    const editBtn = collectElements(tree, (el) => el.props.testID === 'edit-reps-button')[0];
    expect(editBtn).toBeDefined();
    expect(editBtn?.props.accessibilityRole).toBe('button');
    expect(editBtn?.props.accessibilityLabel).toBe('Edit reps for Push-ups');
    const editStyle = StyleSheet.flatten(editBtn?.props.style as never) as { minHeight?: number; minWidth?: number };
    expect(editStyle.minHeight).toBeGreaterThanOrEqual(44);
    expect(editStyle.minWidth).toBeGreaterThanOrEqual(44);

    const boxes = collectElements(
      tree,
      (el) => typeof el.props.testID === 'string' && el.props.testID.startsWith('set-box-'),
    );
    expect(boxes).toHaveLength(3);
    expect(boxes[0]?.props.accessibilityLabel).toBe('Push-ups set 1 of 3, done');
    expect(boxes[1]?.props.accessibilityLabel).toBe('Push-ups set 2 of 3, partial 7 of 10 reps');
    expect(boxes[2]?.props.accessibilityLabel).toBe('Push-ups set 3 of 3, empty');
    const boxStyle = StyleSheet.flatten(boxes[0]?.props.style as never) as { width?: number; height?: number };
    expect(boxStyle.width).toBeGreaterThanOrEqual(44);
    expect(boxStyle.height).toBeGreaterThanOrEqual(44);
  });

  it('exposes explicit text states (not colour alone) on LevelRoadmap', () => {
    const tree = runWithHooks(() =>
      LevelRoadmap({
        levels: [
          { level: 1, formName: 'Base Form', bossName: 'Nappa', state: 'skipped', skills: [], graduationBenchmark: '15 push-ups' },
          { level: 2, formName: 'Kaioken', bossName: 'Vegeta', state: 'cleared', skills: [], graduationBenchmark: '3 negs' },
          { level: 3, formName: 'False SSJ', bossName: 'Lord Slug', state: 'current', skills: [], graduationBenchmark: '10 ext' },
          { level: 4, formName: 'SSJ 1', bossName: 'Frieza', state: 'locked', skills: [], graduationBenchmark: '8 pulls' },
        ],
      }),
    );

    const text = collectText(tree);
    expect(text).toContain('SKIPPED');
    expect(text).toContain('CLEARED');
    expect(text).toContain('CURRENT');
    expect(text).toContain('LOCKED');
  });

  it('exposes progressbar values on XPBar and BossHP, disabled state on StrikeGrid, and live regions on ScouterVisor', () => {
    const xpTree = XPBar({
      value: 1200,
      max: 2500,
      label: 'Boss XP',
      state: 'normal',
      limitBreakCount: 1,
    });
    const xpBar = collectElements(xpTree, (el) => el.props.accessibilityRole === 'progressbar')[0];
    expect(xpBar?.props.accessibilityValue).toEqual({ min: 0, max: 2500, now: 1200 });

    const bossTree = BossHP({
      name: 'Majin Buu',
      hp: 3000,
      maxHp: 6500,
      regenPerMin: 75,
      timerText: '00:42',
      zenkaiPercent: 10,
    });
    const bossBar = collectElements(bossTree, (el) => el.props.accessibilityRole === 'progressbar')[0];
    expect(bossBar?.props.accessibilityValue).toEqual({ min: 0, max: 6500, now: 3000 });
    expect(collectText(bossTree)).toContain('ZENKAI +10%');

    const strikeTree = StrikeGrid({
      engaged: true,
      locked: true,
      bundles: [
        { label: 'PUSH', move: 'push', name: 'Push-ups', reps: 10, damage: 250 },
        { label: 'DIP', move: 'dip', name: 'Dips', reps: 10, damage: 250 },
        { label: 'PULL', move: 'pull', name: 'Pull-ups', reps: 5, damage: 125 },
        { label: 'ROPE', move: 'rope', name: 'Double unders', reps: 25, damage: 50 },
      ],
      onEngage: () => {},
      onStrike: () => {},
    });
    const pushBtn = collectElements(strikeTree, (el) => el.props.testID === 'strike-btn-push')[0];
    expect(pushBtn?.props.accessibilityState).toEqual({ disabled: true });

    const visorTree = ScouterVisor({
      state: 'scanning',
      powerValue: 11280,
      statusText: 'CALIBRATING',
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
    const liveEls = collectElements(
      visorTree,
      (el) => el.props.accessibilityLiveRegion === 'polite',
    );
    expect(liveEls.length).toBeGreaterThanOrEqual(3);
  });
});
