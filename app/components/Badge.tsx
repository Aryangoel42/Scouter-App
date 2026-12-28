import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { ChamferBox } from './ChamferBox';
import { colors, spacing } from './theme';
import { Txt, type TxtColor } from './Txt';

export type BadgeTone = 'green' | 'gold' | 'crimson' | 'muted';

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  outline?: boolean;
  glow?: boolean;
  dot?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

interface BadgeStyleSpec {
  fill: string;
  edge: string;
  textColor: TxtColor;
}

function badgeSpec(tone: BadgeTone, outline: boolean): BadgeStyleSpec {
  switch (tone) {
    case 'gold':
      return outline
        ? { fill: colors.obsidian, edge: colors['saiyan-gold'], textColor: 'saiyan-gold' }
        : { fill: colors['saiyan-gold'], edge: colors['saiyan-gold'], textColor: 'on-accent' };
    case 'crimson':
      return outline
        ? { fill: colors.obsidian, edge: colors['kaioken-crimson'], textColor: 'kaioken-crimson' }
        : { fill: colors['kaioken-crimson'], edge: colors['kaioken-crimson'], textColor: 'on-accent' };
    case 'muted':
      return { fill: colors['slate-raised'], edge: colors['scouter-green-dim'], textColor: 'ink-muted' };
    case 'green':
    default:
      return { fill: colors['slate-glass'], edge: colors['scouter-green'], textColor: 'scouter-green' };
  }
}

export function Badge({
  label,
  tone = 'green',
  outline = false,
  glow = false,
  dot = false,
  style,
  testID,
}: BadgeProps): React.JSX.Element {
  const spec = badgeSpec(tone, outline);

  return (
    <ChamferBox
      testID={testID}
      variant="small"
      glow={glow}
      fillColor={spec.fill}
      edgeColor={spec.edge}
      style={[styles.container, style]}
    >
      <View style={styles.inner}>
        {dot ? (
          <View style={[styles.dot, { backgroundColor: colors[spec.textColor] }]} />
        ) : null}
        <Txt variant="pixel-micro" color={spec.textColor} uppercase>
          {label}
        </Txt>
      </View>
    </ChamferBox>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    minHeight: 24,
    justifyContent: 'center',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['space-1'],
    paddingHorizontal: spacing['space-2'],
    paddingVertical: spacing['space-1'],
  },
  dot: {
    width: 6,
    height: 6,
  },
});
