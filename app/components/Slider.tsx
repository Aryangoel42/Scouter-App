import React, { useRef } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import { ChamferBox } from './ChamferBox';
import { bevels, colors, spacing, strokes, textStyles } from './theme';

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  step?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
  testID?: string;
}

export function clampValue(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function Slider({
  label,
  value,
  min,
  max,
  unit = '',
  step = 1,
  disabled = false,
  onChange,
  testID,
}: SliderProps): React.JSX.Element {
  const safeVal = clampValue(value, min, max);
  const span = Math.max(1, max - min);
  const pct = ((safeVal - min) / span) * 100;
  const mid = Math.round((min + max) / 2);

  const trackWidthRef = useRef<number>(0);

  const nudge = (delta: number): void => {
    if (disabled) return;
    onChange(clampValue(safeVal + delta, min, max));
  };

  const handleTrackLayout = (event: LayoutChangeEvent): void => {
    trackWidthRef.current = event.nativeEvent.layout.width;
  };

  const updateFromLocationX = (locationX: number): void => {
    if (disabled) return;
    const width = trackWidthRef.current;
    if (width <= 0) return;
    const ratio = Math.max(0, Math.min(1, locationX / width));
    const raw = min + ratio * span;
    const snapped = Math.round((raw - min) / step) * step + min;
    const next = clampValue(snapped, min, max);
    if (next !== safeVal) {
      onChange(next);
    }
  };

  const handleTrackTouch = (event: GestureResponderEvent): void => {
    updateFromLocationX(event.nativeEvent.locationX);
  };

  return (
    <View testID={testID ?? 'slider'} style={styles.container}>
      <View style={styles.head}>
        <Text
          allowFontScaling={textStyles.telemetrySm.allowFontScaling}
          maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
          style={[textStyles.telemetrySm.style, styles.label]}
        >
          {label.toUpperCase()}
        </Text>
        <Text
          allowFontScaling={textStyles.telemetry.allowFontScaling}
          maxFontSizeMultiplier={textStyles.telemetry.maxFontSizeMultiplier}
          style={[textStyles.telemetry.style, styles.value]}
        >
          {String(safeVal)}
          {unit ? <Text style={styles.unit}>{` ${unit}`}</Text> : null}
        </Text>
      </View>

      <View
        testID="slider-control"
        accessibilityRole="adjustable"
        accessibilityLabel={`${label}, ${safeVal}${unit ? ` ${unit}` : ''}`}
        accessibilityValue={{ min, max, now: safeVal }}
        accessibilityActions={[
          { name: 'increment' },
          { name: 'decrement' },
        ]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'increment') {
            nudge(step);
          } else if (event.nativeEvent.actionName === 'decrement') {
            nudge(-step);
          }
        }}
        style={styles.railRow}
      >
        <Pressable
          testID="slider-dec"
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          accessibilityState={{ disabled: disabled || safeVal <= min }}
          disabled={disabled || safeVal <= min}
          onPress={() => nudge(-step)}
          style={[
            styles.stepBtn,
            disabled || safeVal <= min ? styles.stepBtnDisabled : undefined,
          ]}
        >
          <Text style={[textStyles.telemetry.style, styles.stepLabel]}>−</Text>
        </Pressable>

        <View
          testID="slider-track"
          onLayout={handleTrackLayout}
          onStartShouldSetResponder={() => !disabled}
          onMoveShouldSetResponder={() => !disabled}
          onResponderGrant={handleTrackTouch}
          onResponderMove={handleTrackTouch}
          style={styles.trackArea}
        >
          <ChamferBox
            bevel={bevels.sm}
            fillColor={colors['slate-raised']}
            edgeColor={colors['scouter-green-dim']}
            edgeWidth={strokes.hair}
            height={12}
            style={styles.track}
          >
            <View
              style={[
                styles.fill,
                { width: `${pct}%` },
              ]}
            />
          </ChamferBox>
          <View
            style={[
              styles.thumb,
              { left: `${pct}%` },
            ]}
          />
        </View>

        <Pressable
          testID="slider-inc"
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          accessibilityState={{ disabled: disabled || safeVal >= max }}
          disabled={disabled || safeVal >= max}
          onPress={() => nudge(step)}
          style={[
            styles.stepBtn,
            disabled || safeVal >= max ? styles.stepBtnDisabled : undefined,
          ]}
        >
          <Text style={[textStyles.telemetry.style, styles.stepLabel]}>+</Text>
        </Pressable>
      </View>

      <View style={styles.scale}>
        <Text style={[textStyles.telemetrySm.style, styles.tick]}>{String(min)}</Text>
        <Text style={[textStyles.telemetrySm.style, styles.tick]}>{String(mid)}</Text>
        <Text style={[textStyles.telemetrySm.style, styles.tick]}>{String(max)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing['space-1'],
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  label: {
    color: colors['ink-muted'],
  },
  value: {
    color: colors['saiyan-gold'],
  },
  unit: {
    color: colors['ink-muted'],
    fontSize: 12,
  },
  railRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['space-2'],
    minHeight: 44,
  },
  stepBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors['slate-raised'],
    borderWidth: strokes.hair,
    borderColor: colors['scouter-green-dim'],
  },
  stepBtnDisabled: {
    opacity: 0.4,
  },
  stepLabel: {
    color: colors['scouter-green'],
  },
  trackArea: {
    flex: 1,
    height: 44,
    justifyContent: 'center',
    position: 'relative',
  },
  track: {
    height: 12,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  fill: {
    height: '100%',
    backgroundColor: colors['saiyan-gold'],
  },
  thumb: {
    position: 'absolute',
    top: 8,
    marginLeft: -8,
    width: 16,
    height: 28,
    backgroundColor: colors['saiyan-gold'],
  },
  scale: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 52,
  },
  tick: {
    color: colors['ink-muted'],
  },
});
