import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { ChamferBox } from './ChamferBox';
import { spacing } from './theme';
import { Txt, type TxtColor } from './Txt';

export type HudCardVariant = 'default' | 'gold' | 'crimson';

export interface HudCardProps {
  variant?: HudCardVariant;
  glow?: boolean;
  eyebrow?: string;
  idLabel?: string;
  title?: string;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  testID?: string;
}

function eyebrowColorFor(variant: HudCardVariant): TxtColor {
  if (variant === 'gold') return 'saiyan-gold';
  if (variant === 'crimson') return 'kaioken-crimson';
  return 'scouter-green';
}

export function HudCard({
  variant = 'default',
  glow = false,
  eyebrow,
  idLabel,
  title,
  style,
  children,
  testID,
}: HudCardProps): React.JSX.Element {
  return (
    <ChamferBox
      testID={testID}
      variant={variant}
      glow={glow}
      style={[styles.card, style]}
    >
      {eyebrow || idLabel ? (
        <View style={styles.head}>
          {eyebrow ? (
            <Txt variant="pixel-micro" color={eyebrowColorFor(variant)} uppercase>
              {eyebrow}
            </Txt>
          ) : (
            <View />
          )}
          {idLabel ? (
            <Txt variant="telemetry-sm" color="ink-muted">
              {idLabel}
            </Txt>
          ) : null}
        </View>
      ) : null}
      {title ? (
        <Txt variant="pixel-title" color="ink" style={styles.title}>
          {title}
        </Txt>
      ) : null}
      {children}
    </ChamferBox>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing['space-4'],
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing['space-2'],
    marginBottom: spacing['space-3'],
  },
  title: {
    marginBottom: spacing['space-2'],
  },
});
