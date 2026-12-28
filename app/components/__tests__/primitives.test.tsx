import React from 'react';
import { Polygon, Pattern, Rect, Svg } from 'react-native-svg';
import {
  ChamferBox,
  GLOW_BLEED,
  GLOW_LAYERS,
  chamferPoints,
  resolveChamferAppearance,
  type ChamferBoxProps,
  type ChamferVariant,
} from '../ChamferBox';
import { Scanlines, SCANLINE_PATTERN_ID } from '../Scanlines';
import { bevels, colors, scanline, strokes } from '../theme';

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

interface DispatcherLike {
  useState: (initial: unknown) => [unknown, (next: unknown) => void];
  useCallback: <T>(fn: T) => T;
}

interface ReactInternals {
  __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: {
    ReactCurrentDispatcher: { current: DispatcherLike | null };
  };
}

/**
 * Minimal React dispatcher runner for executing ChamferBox synchronously in Jest
 * without adding react-test-renderer, allowing us to simulate onLayout state updates.
 */
function renderChamfer(
  props: ChamferBoxProps,
  layout?: { width: number; height: number }
): AnyEl {
  const dispatcherSlot = (React as unknown as ReactInternals)
    .__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
  const previous = dispatcherSlot.current;
  let stateValue: unknown = { w: 0, h: 0 };
  let initialized = false;

  dispatcherSlot.current = {
    useState: (initial: unknown) => {
      if (!initialized) {
        stateValue = initial;
        initialized = true;
      }
      const setState = (next: unknown) => {
        stateValue =
          typeof next === 'function'
            ? (next as (p: unknown) => unknown)(stateValue)
            : next;
      };
      return [stateValue, setState];
    },
    useCallback: <T,>(fn: T): T => fn,
  };

  try {
    let tree = ChamferBox(props) as AnyEl;
    if (layout) {
      const onLayout = tree.props.onLayout as (e: {
        nativeEvent: { layout: { width: number; height: number } };
      }) => void;
      onLayout({ nativeEvent: { layout } });
      tree = ChamferBox(props) as AnyEl;
    }
    return tree;
  } finally {
    dispatcherSlot.current = previous;
  }
}

describe('chamferPoints geometry', () => {
  it('computes exact 45-degree TL/BR cut vertices for 358x120 bevel 8', () => {
    expect(chamferPoints(358, 120, 8)).toBe('8,0 358,0 358,112 350,120 0,120 0,8');
  });

  it('computes exact 45-degree TL/BR cut vertices for 80x32 bevel 4', () => {
    expect(chamferPoints(80, 32, 4)).toBe('4,0 80,0 80,28 76,32 0,32 0,4');
  });

  it('offsets polygon vertices by bleed margin for non-clipping glow', () => {
    expect(chamferPoints(100, 50, 8, GLOW_BLEED)).toBe(
      '20,12 112,12 112,54 104,62 12,62 12,20'
    );
  });
});

describe('ChamferBox variants and glow', () => {
  const variants: ChamferVariant[] = ['default', 'gold', 'crimson', 'dim', 'small', 'solid'];

  it('resolves expected theme tokens for every variant', () => {
    expect(resolveChamferAppearance('default')).toMatchObject({
      fillColor: colors['card-fill'],
      edgeColor: colors['card-edge'],
      edgeWidth: strokes.hud,
      bevel: bevels.md,
      glowColor: colors['green-500'],
    });
    expect(resolveChamferAppearance('gold').edgeColor).toBe(colors['card-edge-active']);
    expect(resolveChamferAppearance('gold').glowColor).toBe(colors['gold-500']);
    expect(resolveChamferAppearance('crimson').edgeColor).toBe(colors['card-edge-alert']);
    expect(resolveChamferAppearance('crimson').glowColor).toBe(colors['crimson-500']);
    expect(resolveChamferAppearance('dim').edgeColor).toBe(colors['scouter-green-dim']);
    expect(resolveChamferAppearance('small').bevel).toBe(bevels.sm);
    expect(resolveChamferAppearance('solid').fillColor).toBe(colors.slate);
  });

  it.each(variants)('renders %s variant after onLayout with glow OFF by default', (variant) => {
    const tree = renderChamfer({ variant }, { width: 200, height: 80 });
    const els = flattenElements(tree);
    const polygons = els.filter((el) => el.type === Polygon);
    expect(polygons).toHaveLength(1);
    const svg = els.find((el) => el.type === Svg);
    expect(svg?.props.width).toBe(200);
    expect(svg?.props.height).toBe(80);
  });

  it('renders 3 concentric outer glow polygons with 12px bleed margin when glow=true', () => {
    const tree = renderChamfer({ variant: 'gold', glow: true }, { width: 200, height: 80 });
    const els = flattenElements(tree);
    const svg = els.find((el) => el.type === Svg);
    expect(svg?.props.width).toBe(200 + GLOW_BLEED * 2);
    expect(svg?.props.height).toBe(80 + GLOW_BLEED * 2);

    const polygons = els.filter((el) => el.type === Polygon);
    expect(polygons).toHaveLength(1 + GLOW_LAYERS.length);

    for (let i = 0; i < GLOW_LAYERS.length; i++) {
      const layer = GLOW_LAYERS[i];
      expect(polygons[i]?.props.stroke).toBe(colors['gold-500']);
      expect(polygons[i]?.props.strokeWidth).toBe(layer?.strokeWidth);
      expect(polygons[i]?.props.strokeOpacity).toBe(layer?.strokeOpacity);
      expect(polygons[i]?.props.fill).toBe('none');
    }

    const basePolygon = polygons[GLOW_LAYERS.length];
    expect(basePolygon?.props.stroke).toBe(colors['card-edge-active']);
    expect(basePolygon?.props.fill).toBe(colors['card-fill']);
  });
});

describe('Scanlines overlay', () => {
  it('renders non-interactive hidden full-screen scanline pattern at 4px pitch / 1px weight', () => {
    const ScanlinesComponent = (Scanlines as unknown as { type: () => AnyEl }).type;
    const tree = ScanlinesComponent();
    expect(tree.props.pointerEvents).toBe('none');
    expect(tree.props.accessibilityElementsHidden).toBe(true);
    expect(tree.props.importantForAccessibility).toBe('no-hide-descendants');

    const els = flattenElements(tree);
    const pattern = els.find((el) => el.type === Pattern);
    expect(pattern?.props.id).toBe(SCANLINE_PATTERN_ID);
    expect(pattern?.props.width).toBe(scanline.pitch);
    expect(pattern?.props.height).toBe(scanline.pitch);

    const rects = els.filter((el) => el.type === Rect);
    expect(rects).toHaveLength(2);
    expect(rects[0]?.props.height).toBe(scanline.weight);
    expect(rects[0]?.props.fill).toBe(colors.scanline);
    expect(rects[1]?.props.fill).toBe(`url(#${SCANLINE_PATTERN_ID})`);
  });
});
