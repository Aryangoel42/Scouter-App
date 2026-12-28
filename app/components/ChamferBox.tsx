import React, { useCallback, useState } from 'react';
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { bevels, colors, strokes } from './theme';

export type ChamferVariant =
  | 'default'
  | 'gold'
  | 'crimson'
  | 'dim'
  | 'small'
  | 'solid';

export const GLOW_BLEED = 12;

export const GLOW_LAYERS: ReadonlyArray<{
  strokeWidth: number;
  strokeOpacity: number;
}> = [
  { strokeWidth: 3, strokeOpacity: 0.35 },
  { strokeWidth: 6, strokeOpacity: 0.18 },
  { strokeWidth: 10, strokeOpacity: 0.08 },
];

export interface ChamferAppearance {
  fillColor: string;
  edgeColor: string;
  edgeWidth: number;
  bevel: number;
  glowColor: string;
}

export interface ChamferBoxProps {
  variant?: ChamferVariant;
  glow?: boolean;
  fillColor?: string;
  edgeColor?: string;
  edgeWidth?: number;
  bevel?: number;
  width?: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  testID?: string;
}

/**
 * Pure helper computing the 6 chamfer polygon vertices (45° TL & BR cuts).
 * Output format matches SVG `<Polygon points="..." />`.
 */
export function chamferPoints(
  width: number,
  height: number,
  bevel: number,
  offset = 0
): string {
  const b = Math.max(0, Math.min(bevel, width / 2, height / 2));
  const x0 = offset;
  const y0 = offset;
  const x1 = offset + width;
  const y1 = offset + height;
  const pts: ReadonlyArray<[number, number]> = [
    [x0 + b, y0],
    [x1, y0],
    [x1, y1 - b],
    [x1 - b, y1],
    [x0, y1],
    [x0, y0 + b],
  ];
  return pts.map(([x, y]) => `${x},${y}`).join(' ');
}

export function resolveChamferAppearance(
  variant: ChamferVariant,
  overrides: {
    fillColor?: string;
    edgeColor?: string;
    edgeWidth?: number;
    bevel?: number;
  } = {}
): ChamferAppearance {
  let baseFill: string = colors['card-fill'];
  let baseEdge: string = colors['card-edge'];
  let baseBevel: number = bevels.md;
  let glowColor: string = colors['green-500'];

  switch (variant) {
    case 'gold':
      baseEdge = colors['card-edge-active'];
      glowColor = colors['gold-500'];
      break;
    case 'crimson':
      baseEdge = colors['card-edge-alert'];
      glowColor = colors['crimson-500'];
      break;
    case 'dim':
      baseEdge = colors['scouter-green-dim'];
      glowColor = colors['green-500'];
      break;
    case 'small':
      baseBevel = bevels.sm;
      glowColor = colors['green-500'];
      break;
    case 'solid':
      baseFill = colors.slate;
      glowColor = colors['green-500'];
      break;
    case 'default':
    default:
      break;
  }

  return {
    fillColor: overrides.fillColor ?? baseFill,
    edgeColor: overrides.edgeColor ?? baseEdge,
    edgeWidth: overrides.edgeWidth ?? strokes.hud,
    bevel: overrides.bevel ?? baseBevel,
    glowColor,
  };
}

export function ChamferBox({
  variant = 'default',
  glow = false,
  fillColor,
  edgeColor,
  edgeWidth,
  bevel,
  width,
  height,
  style,
  children,
  testID,
}: ChamferBoxProps): React.JSX.Element {
  const [measured, setMeasured] = useState<{ w: number; h: number }>({
    w: 0,
    h: 0,
  });

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const nextW = event.nativeEvent.layout.width;
    const nextH = event.nativeEvent.layout.height;
    setMeasured((prev) =>
      prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }
    );
  }, []);

  const w = width ?? measured.w;
  const h = height ?? measured.h;
  const appearance = resolveChamferAppearance(variant, {
    fillColor,
    edgeColor,
    edgeWidth,
    bevel,
  });

  const bleed = glow ? GLOW_BLEED : 0;
  const svgWidth = w + bleed * 2;
  const svgHeight = h + bleed * 2;
  const pts = w > 0 && h > 0 ? chamferPoints(w, h, appearance.bevel, bleed) : '';

  return (
    <View
      testID={testID}
      onLayout={handleLayout}
      style={[
        styles.container,
        width !== undefined ? { width } : undefined,
        height !== undefined ? { height } : undefined,
        style,
      ]}
    >
      {w > 0 && h > 0 ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.svgLayer,
            glow ? styles.glowBleed : StyleSheet.absoluteFillObject,
          ]}
        >
          <Svg width={svgWidth} height={svgHeight} viewBox={`0 0 ${svgWidth} ${svgHeight}`}>
            {glow
              ? GLOW_LAYERS.map((layer) => (
                  <Polygon
                    key={`glow-${layer.strokeWidth}`}
                    points={pts}
                    fill="none"
                    stroke={appearance.glowColor}
                    strokeWidth={layer.strokeWidth}
                    strokeOpacity={layer.strokeOpacity}
                  />
                ))
              : null}
            <Polygon
              points={pts}
              fill={appearance.fillColor}
              stroke={appearance.edgeColor}
              strokeWidth={appearance.edgeWidth}
            />
          </Svg>
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  svgLayer: {
    position: 'absolute',
    zIndex: 0,
  },
  glowBleed: {
    top: -GLOW_BLEED,
    left: -GLOW_BLEED,
    right: -GLOW_BLEED,
    bottom: -GLOW_BLEED,
  },
});
