import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { ChamferBox } from './ChamferBox';
import { colors, spacing } from './theme';
import { Txt, type TxtColor } from './Txt';

export type BannerTone = 'gold' | 'crimson' | 'green';

export interface BannerProps {
  tone?: BannerTone;
  title: string;
  body?: string;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

interface BannerSpec {
  fill: string;
  edge: string;
  titleColor: TxtColor;
  bodyColor: TxtColor;
  glow: boolean;
}

function resolveBannerSpec(tone: BannerTone): BannerSpec {
  switch (tone) {
    case 'gold':
      return {
        fill: colors['saiyan-gold'],
        edge: colors['saiyan-gold'],
        titleColor: 'on-accent',
        bodyColor: 'on-accent',
        glow: true,
      };
    case 'crimson':
      return {
        fill: colors.obsidian,
        edge: colors['kaioken-crimson'],
        titleColor: 'kaioken-crimson',
        bodyColor: 'ink',
        glow: true,
      };
    case 'green':
    default:
      return {
        fill: colors['slate-glass'],
        edge: colors['scouter-green'],
        titleColor: 'scouter-green',
        bodyColor: 'ink',
        glow: false,
      };
  }
}

export function Banner({
  tone = 'green',
  title,
  body,
  icon,
  style,
  testID,
}: BannerProps): React.JSX.Element {
  const spec = resolveBannerSpec(tone);

  return (
    <ChamferBox
      testID={testID}
      variant="small"
      glow={spec.glow}
      fillColor={spec.fill}
      edgeColor={spec.edge}
      style={[styles.container, style]}
    >
      <View style={styles.row} accessibilityRole="summary">
        {icon ? <View style={styles.icon}>{icon}</View> : null}
        <View style={styles.copy}>
          <Txt variant="pixel-micro" color={spec.titleColor} uppercase>
            {title}
          </Txt>
          {body ? (
            <Txt variant="body-sm" color={spec.bodyColor}>
              {body}
            </Txt>
          ) : null}
        </View>
      </View>
    </ChamferBox>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing['space-4'],
    paddingVertical: spacing['space-3'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['space-3'],
  },
  icon: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: spacing['space-1'],
  },
});
