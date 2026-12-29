import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import {
  Banner,
  Button,
  HudCard,
  SetChecklist,
  Txt,
  colors,
  spacing,
  strokes,
  textStyles,
  type SetBoxItem,
} from '../components';
import type { SundayConfig } from '../engine';

export interface SavedRunInfo {
  readonly distanceKm: number;
  readonly durationMinutes: number;
  readonly xpAwarded: number;
}

export interface HomeRunCardProps {
  readonly sundayConfig: SundayConfig;
  readonly savedRun: SavedRunInfo | null;
  readonly sprintBoxes?: ReadonlyArray<SetBoxItem>;
  readonly onSaveRun: (km: number, durationMin: number) => void;
  readonly onSprintFull?: (index: number) => void;
  readonly onSprintPartial?: (index: number, reps: number) => void;
  readonly onSprintClear?: (index: number) => void;
  readonly testID?: string;
}

export function HomeRunCard({
  sundayConfig,
  savedRun,
  sprintBoxes = [],
  onSaveRun,
  onSprintFull,
  onSprintPartial,
  onSprintClear,
  testID,
}: HomeRunCardProps): React.JSX.Element {
  const isAlternateSprints = sundayConfig.sprintsMode === 'alternate' && sundayConfig.sprints !== null;
  const isAddOnSprints = sundayConfig.sprintsMode === 'addOn' && sundayConfig.sprints !== null;

  const [mode, setMode] = useState<'run' | 'sprints'>(
    isAlternateSprints && sundayConfig.default === 'sprints' ? 'sprints' : 'run'
  );
  const [kmInput, setKmInput] = useState<string>(
    savedRun ? savedRun.distanceKm.toFixed(1) : ''
  );
  const [durationInput, setDurationInput] = useState<string>(
    savedRun ? String(savedRun.durationMinutes) : ''
  );

  useEffect(() => {
    if (savedRun) {
      setKmInput(savedRun.distanceKm.toFixed(1));
      setDurationInput(String(savedRun.durationMinutes));
    }
  }, [savedRun]);

  const parsedKm = Number.parseFloat(kmInput);
  const parsedMin = Number.parseFloat(durationInput);
  const canSave =
    Number.isFinite(parsedKm) &&
    parsedKm > 0 &&
    Number.isFinite(parsedMin) &&
    parsedMin > 0;

  const handleSave = (): void => {
    if (!canSave) return;
    const roundedKm = Math.round(parsedKm * 10) / 10;
    onSaveRun(roundedKm, Math.round(parsedMin));
  };

  return (
    <HudCard
      testID={testID ?? 'home-run-card'}
      variant={savedRun ? 'default' : 'gold'}
      eyebrow="SUNDAY · ENDURANCE"
      idLabel={`${sundayConfig.runKm.toFixed(1)} km · ${sundayConfig.style}`}
    >
      {isAlternateSprints ? (
        <View style={styles.toggleRow} accessibilityRole="tablist">
          <Pressable
            testID="run-mode-sprints"
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'sprints' }}
            onPress={() => setMode('sprints')}
            style={[
              styles.toggleBtn,
              mode === 'sprints' ? styles.toggleBtnActive : undefined,
            ]}
          >
            <Txt
              variant="pixel-micro"
              color={mode === 'sprints' ? 'scouter-green' : 'ink-muted'}
            >
              HILL SPRINTS
            </Txt>
          </Pressable>
          <Pressable
            testID="run-mode-run"
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'run' }}
            onPress={() => setMode('run')}
            style={[
              styles.toggleBtn,
              mode === 'run' ? styles.toggleBtnActive : undefined,
            ]}
          >
            <Txt
              variant="pixel-micro"
              color={mode === 'run' ? 'scouter-green' : 'ink-muted'}
            >
              {`${sundayConfig.runKm.toFixed(1)} KM RUN`}
            </Txt>
          </Pressable>
        </View>
      ) : null}

      {mode === 'run' ? (
        <View style={styles.form}>
          <View style={styles.fieldsRow}>
            <View style={styles.field}>
              <Txt variant="telemetry-sm" color="ink-muted">
                DISTANCE (KM)
              </Txt>
              <TextInput
                testID="run-km-input"
                value={kmInput}
                onChangeText={setKmInput}
                keyboardType="decimal-pad"
                placeholder={sundayConfig.runKm.toFixed(1)}
                placeholderTextColor={colors['ink-muted']}
                accessibilityLabel="Run distance in kilometres"
                style={[textStyles.telemetry.style, styles.input]}
              />
            </View>
            <View style={styles.field}>
              <Txt variant="telemetry-sm" color="ink-muted">
                DURATION (MIN)
              </Txt>
              <TextInput
                testID="run-min-input"
                value={durationInput}
                onChangeText={setDurationInput}
                keyboardType="number-pad"
                placeholder="45"
                placeholderTextColor={colors['ink-muted']}
                accessibilityLabel="Run duration in minutes"
                style={[textStyles.telemetry.style, styles.input]}
              />
            </View>
          </View>

          <Button
            testID="run-save-btn"
            variant="primary"
            label={savedRun ? 'UPDATE RUN' : 'SAVE RUN'}
            disabled={!canSave}
            block
            onPress={handleSave}
          />

          {savedRun ? (
            <Banner
              testID="run-saved-banner"
              tone="green"
              title="RUN LOGGED"
              body={`${savedRun.distanceKm.toFixed(1)} km in ${savedRun.durationMinutes} min (+${savedRun.xpAwarded} XP)`}
            />
          ) : null}
        </View>
      ) : sundayConfig.sprints && onSprintFull && onSprintPartial ? (
        <SetChecklist
          testID="sunday-sprints-checklist"
          name={sundayConfig.sprints.name}
          target={1}
          boxes={sprintBoxes}
          onFull={onSprintFull}
          onPartial={onSprintPartial}
          onClear={onSprintClear}
        />
      ) : null}

      {isAddOnSprints && sundayConfig.sprints && onSprintFull && onSprintPartial ? (
        <View style={styles.addOnSection}>
          <SetChecklist
            testID="sunday-addon-sprints"
            name={sundayConfig.sprints.name}
            target={1}
            boxes={sprintBoxes}
            onFull={onSprintFull}
            onPartial={onSprintPartial}
            onClear={onSprintClear}
          />
        </View>
      ) : null}
    </HudCard>
  );
}

const styles = StyleSheet.create({
  toggleRow: {
    flexDirection: 'row',
    gap: spacing['space-2'],
  },
  toggleBtn: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: strokes.hair,
    borderColor: colors['scouter-green-dim'],
    backgroundColor: colors['slate-raised'],
  },
  toggleBtnActive: {
    borderColor: colors['scouter-green'],
    backgroundColor: colors.slate,
  },
  form: {
    gap: spacing['space-3'],
  },
  fieldsRow: {
    flexDirection: 'row',
    gap: spacing['space-2'],
  },
  field: {
    flex: 1,
    gap: spacing['space-1'],
  },
  input: {
    minHeight: 48,
    paddingHorizontal: spacing['space-3'],
    backgroundColor: colors['slate-raised'],
    borderWidth: strokes.hair,
    borderColor: colors['scouter-green-dim'],
    color: colors.ink,
  },
  addOnSection: {
    marginTop: spacing['space-2'],
    paddingTop: spacing['space-3'],
    borderTopWidth: strokes.hair,
    borderTopColor: colors['scouter-green-dim'],
  },
});
