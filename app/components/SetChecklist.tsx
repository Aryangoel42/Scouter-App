import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ChamferBox } from './ChamferBox';
import { RepStepper } from './RepStepper';
import { bevels, colors, spacing, strokes, textStyles } from './theme';

export type SetBoxState = 'empty' | 'full' | 'partial' | 'limitBreak';

export interface SetBoxItem {
  state: SetBoxState;
  loggedReps?: number;
}

export interface SetChecklistProps {
  name: string;
  target: number;
  unit?: 'reps' | 's';
  boxes: ReadonlyArray<SetBoxItem>;
  primary?: boolean;
  onFull: (index: number) => void;
  onPartial: (index: number, reps: number) => void;
  onClear?: (index: number) => void;
  testID?: string;
}

export function formatSetBoxLabel(
  name: string,
  index: number,
  total: number,
  item: SetBoxItem,
  target: number,
  unit: 'reps' | 's'
): string {
  const setNo = index + 1;
  if (item.state === 'partial') {
    return `${name} set ${setNo} of ${total}, partial ${item.loggedReps ?? 0} of ${target} ${unit}`;
  }
  if (item.state === 'limitBreak') {
    return `${name} set ${setNo} of ${total}, limit break`;
  }
  if (item.state === 'full') {
    return `${name} set ${setNo} of ${total}, done`;
  }
  return `${name} set ${setNo} of ${total}, empty`;
}

export function SetChecklist({
  name,
  target,
  unit = 'reps',
  boxes,
  primary = false,
  onFull,
  onPartial,
  onClear,
  testID,
}: SetChecklistProps): React.JSX.Element {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const doneCount = boxes.filter((b) => b.state !== 'empty').length;
  const hasPartial = boxes.some((b) => b.state === 'partial');

  const openStepperForEditButton = (): void => {
    const firstEmpty = boxes.findIndex((b) => b.state === 'empty');
    setEditingIndex(firstEmpty >= 0 ? firstEmpty : Math.max(0, boxes.length - 1));
  };

  const activeBox = editingIndex !== null ? boxes[editingIndex] : undefined;

  return (
    <View testID={testID ?? 'set-checklist'} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.meta}>
          <View style={styles.nameRow}>
            <Text
              allowFontScaling={textStyles.pixelMicro.allowFontScaling}
              style={[textStyles.pixelMicro.style, styles.name]}
            >
              {name.toUpperCase()}
            </Text>
            {primary ? (
              <View
                style={[
                  styles.tag,
                  hasPartial ? styles.tagMuted : styles.tagActive,
                ]}
              >
                <Text
                  allowFontScaling={textStyles.telemetrySm.allowFontScaling}
                  maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
                  style={[
                    textStyles.telemetrySm.style,
                    hasPartial ? styles.tagTextMuted : styles.tagTextActive,
                  ]}
                >
                  {hasPartial ? 'NO LB' : 'PRI'}
                </Text>
              </View>
            ) : null}
          </View>
          <Text
            allowFontScaling={textStyles.telemetrySm.allowFontScaling}
            maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
            style={[textStyles.telemetrySm.style, styles.dose]}
          >
            <Text style={styles.doneNum}>{String(doneCount)}</Text>
            {`/${boxes.length} sets × ${target}${unit === 's' ? 's' : ''}`}
          </Text>
        </View>

        <Pressable
          testID="edit-reps-button"
          accessibilityRole="button"
          accessibilityLabel={`Edit ${unit} for ${name}`}
          onPress={openStepperForEditButton}
          style={styles.editBtn}
        >
          <Text
            allowFontScaling={textStyles.pixelMicro.allowFontScaling}
            style={[textStyles.pixelMicro.style, styles.editBtnLabel]}
          >
            EDIT REPS
          </Text>
        </Pressable>
      </View>

      <View style={styles.grid}>
        {boxes.map((item, idx) => {
          const isPartial = item.state === 'partial';
          const isFull = item.state === 'full' || item.state === 'limitBreak';
          const isLB = item.state === 'limitBreak';

          const fillColor = isPartial
            ? colors['partial-fill']
            : isFull
              ? colors['pip-now']
              : colors['pip-empty'];
          const edgeColor =
            isPartial || isFull
              ? colors['saiyan-gold']
              : colors['scouter-green-dim'];

          return (
            <Pressable
              key={`${name}-set-${idx + 1}`}
              testID={`set-box-${idx}`}
              accessibilityRole="button"
              accessibilityLabel={formatSetBoxLabel(
                name,
                idx,
                boxes.length,
                item,
                target,
                unit
              )}
              accessibilityState={{
                checked: isPartial ? 'mixed' : isFull,
              }}
              onPress={() => {
                if (item.state === 'empty') {
                  onFull(idx);
                } else if (onClear) {
                  onClear(idx);
                }
              }}
              onLongPress={() => setEditingIndex(idx)}
              style={styles.touchTarget}
            >
              <ChamferBox
                bevel={bevels.sm}
                fillColor={fillColor}
                edgeColor={edgeColor}
                edgeWidth={strokes.hud}
                width={40}
                height={40}
                style={styles.boxVisual}
              >
                {isPartial ? (
                  <Text
                    allowFontScaling={textStyles.telemetry.allowFontScaling}
                    maxFontSizeMultiplier={textStyles.telemetry.maxFontSizeMultiplier}
                    style={[textStyles.telemetry.style, styles.partialText]}
                  >
                    {String(item.loggedReps ?? 0)}
                  </Text>
                ) : isFull ? (
                  <Svg width={16} height={16} viewBox="0 0 16 16">
                    <Path
                      d="M3 8l3 3 7-7"
                      fill="none"
                      stroke={colors['on-accent']}
                      strokeWidth={3}
                      strokeLinecap="square"
                    />
                  </Svg>
                ) : null}

                {isLB ? (
                  <View style={styles.lbBadge}>
                    <Text
                      allowFontScaling={false}
                      style={[textStyles.telemetrySm.style, styles.lbBadgeText]}
                    >
                      +2
                    </Text>
                  </View>
                ) : null}
              </ChamferBox>
            </Pressable>
          );
        })}
      </View>

      <RepStepper
        visible={editingIndex !== null}
        exerciseName={name}
        setNumber={(editingIndex ?? 0) + 1}
        target={target}
        unit={unit}
        initialValue={activeBox?.state === 'partial' ? activeBox.loggedReps : undefined}
        onConfirm={(reps) => {
          const targetIdx = editingIndex;
          setEditingIndex(null);
          if (targetIdx !== null) {
            onPartial(targetIdx, reps);
          }
        }}
        onCancel={() => setEditingIndex(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing['space-2'],
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing['space-2'],
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['space-1'],
    flexWrap: 'wrap',
  },
  name: {
    color: colors.ink,
  },
  tag: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderWidth: strokes.hair,
  },
  tagActive: {
    borderColor: colors['scouter-green-dim'],
  },
  tagMuted: {
    borderColor: colors['slate-raised'],
  },
  tagTextActive: {
    color: colors['scouter-green'],
    fontSize: 10,
    lineHeight: 12,
  },
  tagTextMuted: {
    color: colors['ink-muted'],
    fontSize: 10,
    lineHeight: 12,
  },
  dose: {
    color: colors['ink-muted'],
  },
  doneNum: {
    color: colors['scouter-green'],
    fontWeight: '500',
  },
  editBtn: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: spacing['space-2'],
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors['slate-raised'],
    borderWidth: strokes.hair,
    borderColor: colors['scouter-green-dim'],
  },
  editBtnLabel: {
    color: colors['scouter-green'],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  touchTarget: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxVisual: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  partialText: {
    color: colors['saiyan-gold'],
    fontWeight: '700',
  },
  lbBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: colors['saiyan-gold'],
    paddingHorizontal: 3,
  },
  lbBadgeText: {
    color: colors['on-accent'],
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '700',
  },
});
