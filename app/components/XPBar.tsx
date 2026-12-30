import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Badge } from './Badge';
import { ChamferBox } from './ChamferBox';
import { colors, spacing } from './theme';
import { Txt, type TxtColor } from './Txt';

export type XPBarState = 'normal' | 'full' | 'drained';

export interface XPBarProps {
  value: number;
  max: number;
  label?: string;
  state?: XPBarState;
  nudgeText?: string;
  limitBreakCount?: 0 | 1 | 2;
  showXpFullPill?: boolean;
  segments?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function formatHudNumber(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}${String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

export function computeFilledSegments(
  value: number,
  max: number,
  segments: number
): number {
  if (max <= 0 || segments <= 0) return 0;
  const clamped = Math.max(0, Math.min(max, value));
  if (clamped <= 0) return 0;
  if (clamped >= max) return segments;
  return Math.max(1, Math.round((clamped / max) * segments));
}

function fillColorFor(state: XPBarState): string {
  if (state === 'full') return colors['saiyan-gold'];
  if (state === 'drained') return colors['kaioken-crimson'];
  return colors['scouter-green'];
}

function valueColorFor(state: XPBarState): TxtColor {
  if (state === 'full') return 'saiyan-gold';
  if (state === 'drained') return 'kaioken-crimson';
  return 'scouter-green';
}

export function XPBar({
  value,
  max,
  label = 'DAILY XP',
  state = 'normal',
  nudgeText,
  limitBreakCount = 0,
  showXpFullPill = false,
  segments = 20,
  style,
  testID,
}: XPBarProps): React.JSX.Element {
  const safeMax = Math.max(0, max);
  const clamped = Math.max(0, Math.min(safeMax, value));
  const filled = computeFilledSegments(clamped, safeMax, segments);
  const fillColor = fillColorFor(state);

  return (
    <View testID={testID} style={[styles.container, style]}>
      <View style={styles.head}>
        <Txt variant="telemetry-sm" color="ink-muted" uppercase>
          {label}
        </Txt>
        <View style={styles.valueRow}>
          {nudgeText ? (
            <Txt variant="pixel-micro" color="saiyan-gold">
              {nudgeText}
            </Txt>
          ) : null}
          <Txt variant="telemetry" color={valueColorFor(state)}>
            {`${formatHudNumber(clamped)} / ${formatHudNumber(safeMax)} XP`}
          </Txt>
        </View>
      </View>

      <ChamferBox
        variant="small"
        fillColor={colors['slate-raised']}
        edgeColor={
          state === 'full'
            ? colors['saiyan-gold']
            : state === 'drained'
              ? colors['kaioken-crimson']
              : colors['scouter-green-dim']
        }
        style={styles.track}
      >
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={label}
          accessibilityValue={{ min: 0, max: safeMax, now: clamped }}
          style={styles.segments}
        >
          {Array.from({ length: segments }, (_, i) => (
            <View
              key={`seg-${i}`}
              testID={`xp-seg-${i}`}
              style={[
                styles.segment,
                i < filled ? { backgroundColor: fillColor } : styles.segmentEmpty,
              ]}
            />
          ))}
        </View>
      </ChamferBox>

      <View style={styles.footer}>
        <Txt variant="telemetry-sm" color="ink-muted">
          {`LIMIT BREAK ${limitBreakCount}/2`}
        </Txt>
        {showXpFullPill ? (
          <Badge
            tone="gold"
            label={`XP FULL — HIT +2 REPS (${limitBreakCount}/2)`}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing['space-2'],
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: spacing['space-2'],
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing['space-2'],
  },
  track: {
    height: 16,
    paddingHorizontal: 3,
    paddingVertical: 3,
    justifyContent: 'center',
  },
  segments: {
    flexDirection: 'row',
    gap: 2,
    height: '100%',
  },
  segment: {
    flex: 1,
    height: '100%',
  },
  segmentEmpty: {
    backgroundColor: colors.obsidian,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing['space-2'],
  },
});
