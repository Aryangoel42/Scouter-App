import React from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Badge } from './Badge';
import { Icon, Mark } from './Icon';
import { colors, spacing } from './theme';
import { Txt } from './Txt';

export interface AppBarProps {
  title?: string;
  showMark?: boolean;
  onBack?: () => void;
  streakDays?: number;
  senzuBeans?: number;
  syncPending?: boolean;
  muted?: boolean;
  onToggleMute?: () => void;
  rightSlot?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const MAX_SENZU_BEANS = 3;

export function AppBar({
  title = 'SCOUTER',
  showMark = true,
  onBack,
  streakDays,
  senzuBeans,
  syncPending = false,
  muted,
  onToggleMute,
  rightSlot,
  style,
  testID,
}: AppBarProps): React.JSX.Element {
  const clampedBeans =
    senzuBeans === undefined
      ? 0
      : Math.max(0, Math.min(MAX_SENZU_BEANS, Math.round(senzuBeans)));

  return (
    <View testID={testID} style={[styles.bar, style]}>
      <View style={styles.left}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={styles.iconBtn}
          >
            <Icon name="back" color={colors['scouter-green']} />
          </Pressable>
        ) : showMark ? (
          <Mark size={20} />
        ) : null}
        <Txt variant="pixel-title" color="scouter-green" uppercase numberOfLines={1}>
          {title}
        </Txt>
      </View>

      <View style={styles.right}>
        {syncPending ? (
          <View accessible accessibilityLabel="Local cache, sync pending">
            <Badge label="LOCAL" tone="muted" />
          </View>
        ) : null}
        {streakDays !== undefined ? (
          <Badge label={`${Math.max(0, Math.round(streakDays))}D`} tone="green" />
        ) : null}
        {senzuBeans !== undefined ? (
          <View
            accessible
            accessibilityLabel={`${clampedBeans} of ${MAX_SENZU_BEANS} Senzu Beans`}
            style={styles.beans}
          >
            {Array.from({ length: MAX_SENZU_BEANS }, (_, i) => (
              <View
                key={`bean-${i}`}
                style={[
                  styles.bean,
                  i < clampedBeans ? styles.beanFull : styles.beanEmpty,
                ]}
              />
            ))}
          </View>
        ) : null}
        {onToggleMute ? (
          <Pressable
            onPress={onToggleMute}
            accessibilityRole="button"
            accessibilityLabel={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            accessibilityState={{ selected: Boolean(muted) }}
            style={styles.iconBtn}
          >
            <Icon
              name={muted ? 'speaker-off' : 'speaker'}
              color={muted ? colors['ink-muted'] : colors['scouter-green']}
            />
          </Pressable>
        ) : null}
        {rightSlot}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing['space-2'],
    paddingHorizontal: spacing['space-4'],
    paddingVertical: spacing['space-1'],
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['space-2'],
    flexShrink: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['space-2'],
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  beans: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  bean: {
    width: 8,
    height: 12,
  },
  beanFull: {
    backgroundColor: colors['scouter-green'],
  },
  beanEmpty: {
    backgroundColor: colors['slate-raised'],
    borderWidth: 1,
    borderColor: colors['scouter-green-dim'],
  },
});
