import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { colors, textStyles } from './theme';

export type TimeDisplayVariant = 'default' | 'large' | 'warning';

export interface TimeDisplayProps {
  seconds: number;
  variant?: TimeDisplayVariant;
  accessibilityLabel?: string;
  testID?: string;
}

export function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  const mm = mins < 10 ? `0${mins}` : String(mins);
  const ss = secs < 10 ? `0${secs}` : String(secs);
  return `${mm}:${ss}`;
}

export function TimeDisplay({
  seconds,
  variant = 'default',
  accessibilityLabel,
  testID,
}: TimeDisplayProps): React.JSX.Element {
  const formatted = formatMMSS(seconds);
  const token =
    variant === 'large' ? textStyles.telemetryLg : textStyles.telemetry;

  return (
    <Text
      testID={testID ?? 'time-display'}
      accessibilityLabel={accessibilityLabel ?? formatted}
      allowFontScaling={token.allowFontScaling}
      maxFontSizeMultiplier={token.maxFontSizeMultiplier}
      style={[
        token.style,
        styles.tabular,
        variant === 'warning' ? styles.warning : styles.normal,
      ]}
    >
      {formatted}
    </Text>
  );
}

const styles = StyleSheet.create({
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  normal: {
    color: colors['scouter-green'],
  },
  warning: {
    color: colors['kaioken-crimson'],
  },
});
