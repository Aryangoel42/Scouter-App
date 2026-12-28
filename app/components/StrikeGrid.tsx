import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChamferBox } from './ChamferBox';
import { bevels, colors, spacing, textStyles } from './theme';

export interface StrikeGridBundle {
  label: string;
  move: string;
  name: string;
  reps: number;
  damage: number;
}

export interface StrikeGridProps {
  engaged: boolean;
  locked?: boolean;
  bundles: ReadonlyArray<StrikeGridBundle>;
  onEngage: () => void;
  onStrike: (bundle: StrikeGridBundle) => void;
  testID?: string;
}

export function StrikeGrid({
  engaged,
  locked = false,
  bundles,
  onEngage,
  onStrike,
  testID,
}: StrikeGridProps): React.JSX.Element {
  if (!engaged) {
    return (
      <Pressable
        testID={testID ?? 'strike-engage-btn'}
        accessibilityRole="button"
        accessibilityLabel="Engage boss, starts the 60 second regen clock"
        onPress={onEngage}
        style={styles.engageTouch}
      >
        <ChamferBox
          variant="crimson"
          glow
          fillColor={colors['btn-danger-fill']}
          edgeColor={colors['btn-danger-fill']}
          bevel={bevels.md}
          style={styles.engageInner}
        >
          <Text
            allowFontScaling={textStyles.pixelTitle.allowFontScaling}
            style={[textStyles.pixelTitle.style, styles.engageMain]}
          >
            ENGAGE
          </Text>
          <Text
            allowFontScaling={textStyles.telemetrySm.allowFontScaling}
            maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
            style={[textStyles.telemetrySm.style, styles.engageSub]}
          >
            Starts the 60s regen clock
          </Text>
        </ChamferBox>
      </Pressable>
    );
  }

  return (
    <View testID={testID ?? 'strike-grid'} style={styles.grid}>
      {bundles.slice(0, 4).map((bundle) => (
        <Pressable
          key={bundle.move}
          testID={`strike-btn-${bundle.move}`}
          accessibilityRole="button"
          accessibilityLabel={`${bundle.label} +${bundle.reps} ${bundle.name}, ${bundle.damage} damage`}
          accessibilityState={{ disabled: locked }}
          disabled={locked}
          onPress={() => {
            if (!locked) {
              onStrike(bundle);
            }
          }}
          style={[styles.cell, locked ? styles.cellLocked : undefined]}
        >
          <ChamferBox
            variant={locked ? 'dim' : 'gold'}
            fillColor={
              locked ? colors['slate-raised'] : colors['btn-primary-fill']
            }
            edgeColor={
              locked ? colors['scouter-green-dim'] : colors['btn-primary-fill']
            }
            bevel={bevels.md}
            style={styles.cellInner}
          >
            <Text
              allowFontScaling={textStyles.pixelLabel.allowFontScaling}
              style={[
                textStyles.pixelLabel.style,
                locked ? styles.textLocked : styles.cellTitle,
              ]}
            >
              {`${bundle.label} +${bundle.reps}`}
            </Text>
            <Text
              allowFontScaling={textStyles.telemetrySm.allowFontScaling}
              maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
              style={[
                textStyles.telemetrySm.style,
                locked ? styles.textLocked : styles.cellSub,
              ]}
            >
              {`−${bundle.damage} HP`}
            </Text>
          </ChamferBox>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  engageTouch: {
    width: '100%',
    minHeight: 72,
  },
  engageInner: {
    minHeight: 72,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: spacing['space-3'],
  },
  engageMain: {
    color: colors['on-accent'],
  },
  engageSub: {
    color: colors['on-accent'],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['space-2'],
  },
  cell: {
    width: '48%',
    flexGrow: 1,
    minHeight: 68,
  },
  cellLocked: {
    opacity: 0.4,
  },
  cellInner: {
    minHeight: 68,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: spacing['space-2'],
    paddingVertical: spacing['space-2'],
  },
  cellTitle: {
    color: colors['btn-primary-label'],
  },
  cellSub: {
    color: colors['btn-primary-label'],
  },
  textLocked: {
    color: colors['ink-muted'],
  },
});
