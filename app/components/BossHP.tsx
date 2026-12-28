import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Badge } from './Badge';
import { ChamferBox } from './ChamferBox';
import { colors, spacing } from './theme';
import { Txt } from './Txt';
import { computeFilledSegments, formatHudNumber } from './XPBar';

export interface BossHPProps {
  name: string;
  hp: number;
  maxHp: number;
  lagHp?: number;
  regenPerMin: number;
  timerText: string;
  zenkaiPercent?: number;
  segments?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function BossHP({
  name,
  hp,
  maxHp,
  lagHp,
  regenPerMin,
  timerText,
  zenkaiPercent = 0,
  segments = 20,
  style,
  testID,
}: BossHPProps): React.JSX.Element {
  const safeMax = Math.max(0, maxHp);
  const clampedHp = Math.max(0, Math.min(safeMax, hp));
  const clampedLag = Math.max(clampedHp, Math.min(safeMax, lagHp ?? clampedHp));
  const filledCount = computeFilledSegments(clampedHp, safeMax, segments);
  const lagCount = computeFilledSegments(clampedLag, safeMax, segments);

  return (
    <View testID={testID} style={[styles.container, style]}>
      <View style={styles.head}>
        <View style={styles.nameRow}>
          <Txt variant="pixel-title" color="ink" uppercase>
            {name}
          </Txt>
          {zenkaiPercent > 0 ? (
            <Badge
              testID="boss-zenkai-badge"
              tone="gold"
              label={`ZENKAI +${zenkaiPercent}%`}
            />
          ) : null}
        </View>
        <Txt variant="telemetry" color="kaioken-crimson">
          {`${formatHudNumber(clampedHp)} / ${formatHudNumber(safeMax)} HP`}
        </Txt>
      </View>

      <ChamferBox
        variant="small"
        glow
        fillColor={colors['slate-raised']}
        edgeColor={colors['kaioken-crimson']}
        style={styles.track}
      >
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={`${name} health`}
          accessibilityValue={{ min: 0, max: safeMax, now: clampedHp }}
          style={styles.segments}
        >
          {Array.from({ length: segments }, (_, i) => {
            const isFilled = i < filledCount;
            const isLag = !isFilled && i < lagCount;
            return (
              <View
                key={`hp-${i}`}
                testID={`boss-seg-${i}`}
                style={[
                  styles.segment,
                  isFilled
                    ? styles.segmentFilled
                    : isLag
                      ? styles.segmentLag
                      : styles.segmentEmpty,
                ]}
              />
            );
          })}
        </View>
      </ChamferBox>

      <View style={styles.meta}>
        <Txt variant="telemetry-sm" color="ink-muted">
          {`Regen +${formatHudNumber(regenPerMin)} HP / min`}
        </Txt>
        <Txt variant="telemetry-sm" color="kaioken-crimson">
          {`Next regen ${timerText}`}
        </Txt>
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
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing['space-2'],
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['space-2'],
  },
  track: {
    height: 24,
    paddingHorizontal: 4,
    paddingVertical: 4,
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
  segmentFilled: {
    backgroundColor: colors['kaioken-crimson'],
  },
  segmentLag: {
    backgroundColor: colors.ink,
  },
  segmentEmpty: {
    backgroundColor: colors.obsidian,
  },
  meta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
