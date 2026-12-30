import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChamferBox } from './ChamferBox';
import { bevels, colors, spacing, textStyles } from './theme';

export interface PowerReadingProps {
  targetPower: number;
  label?: string;
  reducedMotion?: boolean;
  steps?: number;
  stepIntervalMs?: number;
  testID?: string;
}

function formatPower(n: number): string {
  return String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function PowerReading({
  targetPower,
  label = 'POWER LEVEL',
  reducedMotion = false,
  steps = 12,
  stepIntervalMs = 45,
  testID,
}: PowerReadingProps): React.JSX.Element {
  const safeTarget = Math.max(0, Math.round(targetPower));
  const [displayed, setDisplayed] = useState<number>(
    reducedMotion ? safeTarget : 0
  );
  const [locked, setLocked] = useState<boolean>(reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setDisplayed(safeTarget);
      setLocked(true);
      return;
    }

    const totalSteps = Math.max(1, steps);
    let currentStep = 0;
    setDisplayed(0);
    setLocked(false);

    const timer = setInterval(() => {
      currentStep += 1;
      if (currentStep >= totalSteps) {
        clearInterval(timer);
        setDisplayed(safeTarget);
        setLocked(true);
      } else {
        setDisplayed(Math.round((safeTarget * currentStep) / totalSteps));
      }
    }, stepIntervalMs);

    return () => {
      clearInterval(timer);
    };
  }, [safeTarget, reducedMotion, steps, stepIntervalMs]);

  return (
    <ChamferBox
      testID={testID ?? 'power-reading'}
      variant={locked ? 'gold' : 'default'}
      bevel={bevels.md}
      style={styles.card}
    >
      <View style={styles.topRow}>
        <Text
          allowFontScaling={textStyles.telemetrySm.allowFontScaling}
          maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
          style={[textStyles.telemetrySm.style, styles.label]}
        >
          {label.toUpperCase()}
        </Text>
        <Text
          testID="power-reading-status"
          accessibilityLiveRegion="polite"
          allowFontScaling={textStyles.pixelMicro.allowFontScaling}
          style={[
            textStyles.pixelMicro.style,
            locked ? styles.statusLocked : styles.statusScanning,
          ]}
        >
          {locked ? 'LOCKED' : 'SCANNING'}
        </Text>
      </View>

      <Text
        testID="power-reading-value"
        accessibilityLiveRegion="polite"
        allowFontScaling={textStyles.telemetryLg.allowFontScaling}
        maxFontSizeMultiplier={textStyles.telemetryLg.maxFontSizeMultiplier}
        style={[textStyles.telemetryLg.style, styles.value]}
      >
        {formatPower(displayed)}
      </Text>
    </ChamferBox>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing['space-4'],
    gap: spacing['space-2'],
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    color: colors['ink-muted'],
  },
  statusScanning: {
    color: colors['scouter-green'],
  },
  statusLocked: {
    color: colors['saiyan-gold'],
  },
  value: {
    color: colors['scouter-green'],
    fontWeight: '700',
  },
});
