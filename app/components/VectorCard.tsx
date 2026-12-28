import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChamferBox } from './ChamferBox';
import { NumberStepper } from './NumberStepper';
import { Slider } from './Slider';
import { TierRadio, type TierOption } from './TierRadio';
import { bevels, colors, spacing, textStyles } from './theme';

export interface VectorMoveConfig {
  label: string;
  value: number;
  min: number;
  max: number;
  cap: number;
  unit?: string;
  onChange: (value: number) => void;
}

export interface VectorCardProps {
  title: string;
  computedLevel: number;
  tierOptions: ReadonlyArray<TierOption>;
  selectedTier: 1 | 2 | 3 | 4;
  onSelectTier: (tier: 1 | 2 | 3 | 4) => void;
  singleMove?: VectorMoveConfig;
  twoMove?: readonly [VectorMoveConfig, VectorMoveConfig];
  active?: boolean;
  disabled?: boolean;
  testID?: string;
}

function padTwo(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function VectorCard({
  title,
  computedLevel,
  tierOptions,
  selectedTier,
  onSelectTier,
  singleMove,
  twoMove,
  active = false,
  disabled = false,
  testID,
}: VectorCardProps): React.JSX.Element {
  return (
    <ChamferBox
      testID={testID ?? 'vector-card'}
      variant={active ? 'gold' : 'default'}
      bevel={bevels.md}
      style={styles.card}
    >
      <View style={styles.head}>
        <Text
          allowFontScaling={textStyles.pixelMicro.allowFontScaling}
          style={[textStyles.pixelMicro.style, styles.title]}
        >
          {title.toUpperCase()}
        </Text>
        <Text
          allowFontScaling={textStyles.telemetrySm.allowFontScaling}
          maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
          style={[textStyles.telemetrySm.style, styles.level]}
        >
          {`LV ${padTwo(computedLevel)}`}
        </Text>
      </View>

      <TierRadio
        options={tierOptions}
        selectedTier={selectedTier}
        disabled={disabled}
        accessibilityLabel={`${title} tier`}
        onSelect={onSelectTier}
      />

      {twoMove ? (
        <View testID="vector-two-move" style={styles.twoMoveStack}>
          <NumberStepper
            testID="vector-stepper-a"
            label={twoMove[0].label}
            value={twoMove[0].value}
            min={twoMove[0].min}
            max={twoMove[0].max}
            cap={twoMove[0].cap}
            unit={twoMove[0].unit}
            disabled={disabled}
            onChange={twoMove[0].onChange}
          />
          <NumberStepper
            testID="vector-stepper-b"
            label={twoMove[1].label}
            value={twoMove[1].value}
            min={twoMove[1].min}
            max={twoMove[1].max}
            cap={twoMove[1].cap}
            unit={twoMove[1].unit}
            disabled={disabled}
            onChange={twoMove[1].onChange}
          />
        </View>
      ) : singleMove ? (
        <Slider
          testID="vector-single-slider"
          label={singleMove.label}
          value={singleMove.value}
          min={singleMove.min}
          max={singleMove.max}
          unit={singleMove.unit}
          disabled={disabled}
          onChange={singleMove.onChange}
        />
      ) : null}
    </ChamferBox>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing['space-3'],
    gap: spacing['space-2'],
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: colors['scouter-green'],
  },
  level: {
    color: colors['saiyan-gold'],
    fontWeight: '700',
  },
  twoMoveStack: {
    gap: spacing['space-2'],
  },
});
