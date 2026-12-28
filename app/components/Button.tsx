import React from 'react';
import {
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { ChamferBox, type ChamferVariant } from './ChamferBox';
import { colors, spacing } from './theme';
import { Txt, type TxtColor } from './Txt';

export type ButtonVariant = 'primary' | 'ghost' | 'danger' | 'text';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  block?: boolean;
  disabled?: boolean;
  glow?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

interface ButtonSpec {
  chamferVariant: ChamferVariant;
  fillColor: string;
  edgeColor: string;
  labelColor: TxtColor;
  defaultGlow: boolean;
}

function resolveButtonSpec(variant: ButtonVariant, disabled: boolean): ButtonSpec {
  if (disabled) {
    return {
      chamferVariant: 'dim',
      fillColor: variant === 'text' ? 'transparent' : colors['slate-raised'],
      edgeColor: variant === 'text' ? 'transparent' : colors['scouter-green-dim'],
      labelColor: 'ink-muted',
      defaultGlow: false,
    };
  }

  switch (variant) {
    case 'primary':
      return {
        chamferVariant: 'gold',
        fillColor: colors['btn-primary-fill'],
        edgeColor: colors['btn-primary-fill'],
        labelColor: 'btn-primary-label',
        defaultGlow: true,
      };
    case 'danger':
      return {
        chamferVariant: 'crimson',
        fillColor: colors['btn-danger-fill'],
        edgeColor: colors['btn-danger-fill'],
        labelColor: 'on-accent',
        defaultGlow: true,
      };
    case 'text':
      return {
        chamferVariant: 'default',
        fillColor: 'transparent',
        edgeColor: 'transparent',
        labelColor: 'ink-muted',
        defaultGlow: false,
      };
    case 'ghost':
    default:
      return {
        chamferVariant: 'default',
        fillColor: colors['slate-glass'],
        edgeColor: colors['btn-ghost-edge'],
        labelColor: 'btn-ghost-edge',
        defaultGlow: false,
      };
  }
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  block = false,
  disabled = false,
  glow,
  accessibilityLabel,
  accessibilityHint,
  style,
  testID,
}: ButtonProps): React.JSX.Element {
  const spec = resolveButtonSpec(variant, disabled);
  const useGlow = disabled ? false : (glow ?? spec.defaultGlow);

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.pressable,
        block ? styles.block : undefined,
        pressed && !disabled ? styles.pressed : undefined,
        style,
      ]}
    >
      <ChamferBox
        variant={spec.chamferVariant}
        glow={useGlow}
        fillColor={spec.fillColor}
        edgeColor={spec.edgeColor}
        style={[styles.surface, block ? styles.block : undefined]}
      >
        <Txt variant="pixel-label" color={spec.labelColor} uppercase align="center">
          {label}
        </Txt>
      </ChamferBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    alignSelf: 'flex-start',
    minHeight: 48,
    minWidth: 44,
  },
  block: {
    alignSelf: 'stretch',
    width: '100%',
  },
  surface: {
    minHeight: 48,
    paddingHorizontal: spacing['space-5'],
    paddingVertical: spacing['space-3'],
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
});
