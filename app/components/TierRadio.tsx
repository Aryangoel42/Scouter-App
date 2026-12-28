import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChamferBox } from './ChamferBox';
import { bevels, colors, spacing, strokes, textStyles } from './theme';

export interface TierOption {
  tier: 1 | 2 | 3 | 4;
  label: string;
}

export interface TierRadioProps {
  options: ReadonlyArray<TierOption>;
  selectedTier: 1 | 2 | 3 | 4;
  disabled?: boolean;
  accessibilityLabel?: string;
  onSelect: (tier: 1 | 2 | 3 | 4) => void;
  testID?: string;
}

export function TierRadio({
  options,
  selectedTier,
  disabled = false,
  accessibilityLabel = 'Tier selection',
  onSelect,
  testID,
}: TierRadioProps): React.JSX.Element {
  return (
    <View
      testID={testID ?? 'tier-radio'}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={styles.group}
    >
      {options.map((opt) => {
        const selected = opt.tier === selectedTier;
        return (
          <Pressable
            key={`tier-${opt.tier}`}
            testID={`tier-option-${opt.tier}`}
            accessibilityRole="radio"
            accessibilityLabel={`Tier ${opt.tier}: ${opt.label}`}
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => {
              if (!disabled) {
                onSelect(opt.tier);
              }
            }}
            style={styles.optionTouch}
          >
            <ChamferBox
              bevel={bevels.sm}
              fillColor={
                selected ? colors['saiyan-gold'] : colors['slate-raised']
              }
              edgeColor={
                selected ? colors['saiyan-gold'] : colors['scouter-green-dim']
              }
              edgeWidth={strokes.hair}
              style={styles.optionBox}
            >
              <Text
                allowFontScaling={textStyles.pixelMicro.allowFontScaling}
                style={[
                  textStyles.pixelMicro.style,
                  selected ? styles.textSelected : styles.textIdle,
                ]}
              >
                {`T${opt.tier}`}
              </Text>
              <Text
                allowFontScaling={textStyles.telemetrySm.allowFontScaling}
                maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
                numberOfLines={1}
                style={[
                  textStyles.telemetrySm.style,
                  selected ? styles.subSelected : styles.subIdle,
                ]}
              >
                {opt.label}
              </Text>
            </ChamferBox>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    gap: spacing['space-1'],
  },
  optionTouch: {
    flex: 1,
    minHeight: 44,
  },
  optionBox: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 4,
    gap: 2,
  },
  textSelected: {
    color: colors['on-accent'],
  },
  textIdle: {
    color: colors['scouter-green'],
  },
  subSelected: {
    color: colors['on-accent'],
    fontSize: 10,
    lineHeight: 12,
  },
  subIdle: {
    color: colors['ink-muted'],
    fontSize: 10,
    lineHeight: 12,
  },
});
