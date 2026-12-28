import React, { useEffect } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { ChamferBox } from './ChamferBox';
import { colors, spacing } from './theme';
import { Txt } from './Txt';

export interface PillProps {
  visible: boolean;
  message: string;
  durationMs?: number;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Pill({
  visible,
  message,
  durationMs = 5000,
  actionLabel,
  onAction,
  onDismiss,
  style,
  testID,
}: PillProps): React.JSX.Element | null {
  useEffect(() => {
    if (!visible || !onDismiss || durationMs <= 0) return undefined;
    const id = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(id);
  }, [visible, durationMs, onDismiss]);

  if (!visible) return null;

  return (
    <ChamferBox
      testID={testID}
      variant="small"
      fillColor={colors.slate}
      edgeColor={colors['scouter-green']}
      style={[styles.container, style]}
    >
      <View style={styles.row} accessibilityLiveRegion="polite">
        <Txt variant="telemetry-sm" color="ink" style={styles.message}>
          {message}
        </Txt>
        {actionLabel && onAction ? (
          <Pressable
            onPress={onAction}
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            style={styles.action}
          >
            <Txt variant="pixel-micro" color="on-accent" uppercase>
              {actionLabel}
            </Txt>
          </Pressable>
        ) : null}
      </View>
    </ChamferBox>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingLeft: spacing['space-3'],
    paddingRight: spacing['space-2'],
    paddingVertical: spacing['space-1'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing['space-2'],
    minHeight: 44,
  },
  message: {
    flex: 1,
  },
  action: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: spacing['space-3'],
    backgroundColor: colors['saiyan-gold'],
    alignItems: 'center',
    justifyContent: 'center',
  },
});
