import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { ChamferBox } from './ChamferBox';
import { bevels, colors, spacing, textStyles } from './theme';

export interface BossRadarProps {
  bossName: string;
  bossMaxHp: number;
  xpRemaining: number;
  limitBreakCount: 0 | 1 | 2;
  ready?: boolean;
  testID?: string;
}

function fmt(n: number): string {
  return String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function BossRadar({
  bossName,
  bossMaxHp,
  xpRemaining,
  limitBreakCount,
  ready = false,
  testID,
}: BossRadarProps): React.JSX.Element {
  const safeRemaining = Math.max(0, Math.round(xpRemaining));

  return (
    <ChamferBox
      testID={testID ?? 'boss-radar'}
      variant={ready ? 'gold' : 'default'}
      bevel={bevels.md}
      style={styles.card}
    >
      <View
        style={styles.scope}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Svg width={96} height={96} viewBox="0 0 96 96">
          <Circle
            cx={48}
            cy={48}
            r={44}
            fill="none"
            stroke={colors['scouter-green-dim']}
            strokeWidth={1}
          />
          <Circle
            cx={48}
            cy={48}
            r={28}
            fill="none"
            stroke={colors['scouter-green-dim']}
            strokeWidth={1}
          />
          <Circle cx={48} cy={48} r={4} fill={colors['saiyan-gold']} />
          <Circle cx={68} cy={30} r={5} fill={colors['kaioken-crimson']} />
        </Svg>
      </View>

      <View style={styles.info}>
        <Text
          allowFontScaling={textStyles.telemetrySm.allowFontScaling}
          maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
          style={[textStyles.telemetrySm.style, styles.eyebrow]}
        >
          {ready ? 'BOSS DETECTED' : 'NEXT BOSS'}
        </Text>
        <Text
          allowFontScaling={textStyles.pixelTitle.allowFontScaling}
          style={[textStyles.pixelTitle.style, styles.name]}
        >
          {bossName.toUpperCase()}
        </Text>
        <Text
          allowFontScaling={textStyles.telemetrySm.allowFontScaling}
          maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
          style={[textStyles.telemetrySm.style, styles.meta]}
        >
          {`HP ${fmt(bossMaxHp)}`}
        </Text>
        <Text
          allowFontScaling={textStyles.telemetrySm.allowFontScaling}
          maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
          style={[textStyles.telemetrySm.style, styles.meta]}
        >
          {safeRemaining > 0 ? `${fmt(safeRemaining)} XP LEFT` : 'XP FULL'}
        </Text>
        <Text
          allowFontScaling={textStyles.pixelMicro.allowFontScaling}
          style={[
            textStyles.pixelMicro.style,
            limitBreakCount >= 2 ? styles.lbReady : styles.lbPending,
          ]}
        >
          {`LIMIT BREAK ${limitBreakCount}/2`}
        </Text>
      </View>
    </ChamferBox>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing['space-3'],
    gap: spacing['space-3'],
  },
  scope: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 4,
  },
  eyebrow: {
    color: colors['ink-muted'],
  },
  name: {
    color: colors.ink,
  },
  meta: {
    color: colors['scouter-green'],
  },
  lbPending: {
    color: colors['ink-muted'],
    marginTop: 2,
  },
  lbReady: {
    color: colors['saiyan-gold'],
    marginTop: 2,
  },
});
