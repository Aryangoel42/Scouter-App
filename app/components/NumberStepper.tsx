import React, { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, strokes, textStyles } from './theme';

export interface NumberStepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  cap?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
  testID?: string;
}

export const REPEAT_INTERVAL_MS = 120;

export function NumberStepper({
  label,
  value,
  min,
  max,
  unit = '',
  cap,
  disabled = false,
  onChange,
  testID,
}: NumberStepperProps): React.JSX.Element {
  const safeVal = Math.max(min, Math.min(max, Math.round(value)));
  const latestRef = useRef<number>(safeVal);
  latestRef.current = safeVal;

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopRepeat = useCallback((): void => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopRepeat();
    };
  }, [stopRepeat]);

  const applyDelta = useCallback(
    (delta: number): void => {
      if (disabled) return;
      const next = Math.max(min, Math.min(max, latestRef.current + delta));
      if (next !== latestRef.current) {
        latestRef.current = next;
        onChange(next);
      }
    },
    [disabled, min, max, onChange]
  );

  const startRepeat = useCallback(
    (delta: number): void => {
      stopRepeat();
      if (disabled) return;
      intervalRef.current = setInterval(() => {
        applyDelta(delta);
      }, REPEAT_INTERVAL_MS);
    },
    [applyDelta, disabled, stopRepeat]
  );

  return (
    <View testID={testID ?? 'number-stepper'} style={styles.container}>
      <View style={styles.head}>
        <Text
          allowFontScaling={textStyles.telemetrySm.allowFontScaling}
          maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
          style={[textStyles.telemetrySm.style, styles.label]}
        >
          {label.toUpperCase()}
        </Text>
        {cap !== undefined ? (
          <Text
            allowFontScaling={textStyles.telemetrySm.allowFontScaling}
            maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
            style={[textStyles.telemetrySm.style, styles.cap]}
          >
            {`CAP ${cap}`}
          </Text>
        ) : null}
      </View>

      <View style={styles.row}>
        <Pressable
          testID="stepper-dec"
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          accessibilityState={{ disabled: disabled || safeVal <= min }}
          disabled={disabled || safeVal <= min}
          onPress={() => applyDelta(-1)}
          onLongPress={() => startRepeat(-1)}
          onPressOut={stopRepeat}
          style={[
            styles.btn,
            disabled || safeVal <= min ? styles.btnDisabled : undefined,
          ]}
        >
          <Text style={[textStyles.telemetryLg.style, styles.btnLabel]}>−</Text>
        </Pressable>

        <View style={styles.valWrap} accessibilityLiveRegion="polite">
          <Text
            testID="stepper-value"
            allowFontScaling={textStyles.telemetry.allowFontScaling}
            maxFontSizeMultiplier={textStyles.telemetry.maxFontSizeMultiplier}
            style={[textStyles.telemetry.style, styles.valText]}
          >
            {String(safeVal)}
            {unit ? <Text style={styles.unit}>{` ${unit}`}</Text> : null}
          </Text>
        </View>

        <Pressable
          testID="stepper-inc"
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          accessibilityState={{ disabled: disabled || safeVal >= max }}
          disabled={disabled || safeVal >= max}
          onPress={() => applyDelta(1)}
          onLongPress={() => startRepeat(1)}
          onPressOut={stopRepeat}
          style={[
            styles.btn,
            disabled || safeVal >= max ? styles.btnDisabled : undefined,
          ]}
        >
          <Text style={[textStyles.telemetryLg.style, styles.btnLabel]}>+</Text>
        </Pressable>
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
    alignItems: 'center',
  },
  label: {
    color: colors['ink-muted'],
  },
  cap: {
    color: colors['scouter-green'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors['slate-raised'],
    borderWidth: strokes.hair,
    borderColor: colors['scouter-green-dim'],
    padding: 4,
    gap: spacing['space-2'],
  },
  btn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.slate,
    borderWidth: strokes.hud,
    borderColor: colors['scouter-green'],
  },
  btnDisabled: {
    opacity: 0.4,
  },
  btnLabel: {
    color: colors['scouter-green'],
  },
  valWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  valText: {
    color: colors['saiyan-gold'],
    fontWeight: '700',
  },
  unit: {
    color: colors['ink-muted'],
    fontSize: 12,
    fontWeight: '400',
  },
});
