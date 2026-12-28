import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChamferBox } from './ChamferBox';
import { bevels, colors, spacing, strokes, textStyles } from './theme';

export interface RepStepperProps {
  visible: boolean;
  exerciseName: string;
  setNumber: number;
  target: number;
  initialValue?: number;
  unit?: 'reps' | 's';
  onConfirm: (value: number) => void;
  onCancel: () => void;
  testID?: string;
}

export function previewPartialXP(logged: number, target: number): number {
  if (logged <= 0 || target <= 0) return 0;
  if (logged >= target) return 10;
  return Math.max(1, Math.round((10 * logged) / target));
}

export function RepStepper({
  visible,
  exerciseName,
  setNumber,
  target,
  initialValue,
  unit = 'reps',
  onConfirm,
  onCancel,
  testID,
}: RepStepperProps): React.JSX.Element | null {
  const safeTarget = Math.max(1, Math.round(target));
  const computeInitial = (): number => {
    const raw = initialValue ?? Math.max(1, safeTarget - 3);
    return Math.max(1, Math.min(safeTarget, Math.round(raw)));
  };

  const [value, setValue] = useState<number>(computeInitial);

  useEffect(() => {
    if (visible) {
      setValue(computeInitial());
    }
  }, [visible, initialValue, safeTarget]);

  if (!visible) return null;

  const xp = previewPartialXP(value, safeTarget);

  const handleDecrement = (): void => {
    setValue((prev) => Math.max(1, prev - 1));
  };

  const handleIncrement = (): void => {
    setValue((prev) => Math.min(safeTarget, prev + 1));
  };

  return (
    <View
      testID={testID ?? 'rep-stepper'}
      accessibilityViewIsModal
      style={styles.scrim}
    >
      <ChamferBox
        variant="gold"
        fillColor={colors.slate}
        bevel={bevels.md}
        style={styles.sheet}
      >
        <Text
          allowFontScaling={textStyles.pixelLabel.allowFontScaling}
          style={[textStyles.pixelLabel.style, styles.title]}
        >
          {`${exerciseName.toUpperCase()} · SET ${setNumber}`}
        </Text>
        <Text
          allowFontScaling={textStyles.bodySm.allowFontScaling}
          maxFontSizeMultiplier={textStyles.bodySm.maxFontSizeMultiplier}
          style={[textStyles.bodySm.style, styles.subtitle]}
        >
          {`Select completed ${unit} (1 to ${safeTarget}).`}
        </Text>

        <View style={styles.stepperRow}>
          <Pressable
            testID="rep-stepper-dec"
            accessibilityRole="button"
            accessibilityLabel={`Decrease ${unit}`}
            accessibilityState={{ disabled: value <= 1 }}
            disabled={value <= 1}
            onPress={handleDecrement}
            style={[styles.stepBtn, value <= 1 ? styles.stepBtnDisabled : undefined]}
          >
            <Text style={[textStyles.telemetryLg.style, styles.stepBtnLabel]}>−</Text>
          </Pressable>

          <View style={styles.valueBox} accessibilityLiveRegion="polite">
            <Text
              testID="rep-stepper-value"
              allowFontScaling={textStyles.telemetryLg.allowFontScaling}
              maxFontSizeMultiplier={textStyles.telemetryLg.maxFontSizeMultiplier}
              style={[textStyles.telemetryLg.style, styles.valueText]}
            >
              {String(value)}
            </Text>
            <Text
              allowFontScaling={textStyles.telemetrySm.allowFontScaling}
              maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
              style={[textStyles.telemetrySm.style, styles.xpText]}
            >
              {`+${xp} XP · of ${safeTarget} ${unit}`}
            </Text>
          </View>

          <Pressable
            testID="rep-stepper-inc"
            accessibilityRole="button"
            accessibilityLabel={`Increase ${unit}`}
            accessibilityState={{ disabled: value >= safeTarget }}
            disabled={value >= safeTarget}
            onPress={handleIncrement}
            style={[
              styles.stepBtn,
              value >= safeTarget ? styles.stepBtnDisabled : undefined,
            ]}
          >
            <Text style={[textStyles.telemetryLg.style, styles.stepBtnLabel]}>+</Text>
          </Pressable>
        </View>

        <View style={styles.actions}>
          <Pressable
            testID="rep-stepper-confirm"
            accessibilityRole="button"
            accessibilityLabel={`Confirm ${value} ${unit}`}
            onPress={() => onConfirm(value)}
            style={styles.confirmTouch}
          >
            <ChamferBox
              variant="gold"
              fillColor={colors['btn-primary-fill']}
              edgeColor={colors['btn-primary-fill']}
              bevel={bevels.md}
              style={styles.actionInner}
            >
              <Text
                allowFontScaling={textStyles.pixelLabel.allowFontScaling}
                style={[textStyles.pixelLabel.style, styles.confirmLabel]}
              >
                {value >= safeTarget ? 'LOG FULL SET' : 'LOG PARTIAL SET'}
              </Text>
            </ChamferBox>
          </Pressable>

          <Pressable
            testID="rep-stepper-cancel"
            accessibilityRole="button"
            accessibilityLabel="Cancel edit reps"
            onPress={onCancel}
            style={styles.cancelBtn}
          >
            <Text
              allowFontScaling={textStyles.pixelLabel.allowFontScaling}
              style={[textStyles.pixelLabel.style, styles.cancelLabel]}
            >
              CANCEL
            </Text>
          </Pressable>
        </View>
      </ChamferBox>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors['scrim-strong'],
    padding: spacing['space-4'],
  },
  sheet: {
    padding: spacing['space-4'],
    gap: spacing['space-3'],
  },
  title: {
    color: colors['saiyan-gold'],
  },
  subtitle: {
    color: colors['ink-muted'],
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing['space-3'],
    padding: spacing['space-2'],
    backgroundColor: colors['slate-raised'],
    borderWidth: strokes.hair,
    borderColor: colors['scouter-green-dim'],
  },
  stepBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.slate,
    borderWidth: strokes.hud,
    borderColor: colors['scouter-green'],
  },
  stepBtnDisabled: {
    opacity: 0.4,
  },
  stepBtnLabel: {
    color: colors['scouter-green'],
  },
  valueBox: {
    flex: 1,
    alignItems: 'center',
  },
  valueText: {
    color: colors['saiyan-gold'],
  },
  xpText: {
    color: colors['ink-muted'],
  },
  actions: {
    gap: spacing['space-2'],
  },
  confirmTouch: {
    minHeight: 48,
  },
  actionInner: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing['space-4'],
  },
  confirmLabel: {
    color: colors['btn-primary-label'],
  },
  cancelBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelLabel: {
    color: colors['ink-muted'],
  },
});
