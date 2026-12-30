import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Banner,
  Button,
  ScouterVisor,
  Txt,
  VectorCard,
  calibrationSilhouetteAsset,
  colors,
  spacing,
  strokes,
  type TierOption,
  type VectorMoveConfig,
  type VisorState,
} from '../components';
import {
  evaluateCalibration,
  getCalibrationConfig,
  getFormName,
  type CalibrationInput,
  type CalibrationVectorInput,
  type SagaTier,
  type VectorKey,
} from '../engine';
import { feedback, resolveReducedMotion } from '../services';
import { useAppStore } from '../store';

export type CalibrationMode = 'initial' | 'recalibrate';

export interface CalibrationNavigationLike {
  goBack?: () => void;
}

export interface CalibrationScreenProps {
  mode?: CalibrationMode;
  route?: {
    params?: {
      mode?: CalibrationMode;
    };
  };
  navigation?: CalibrationNavigationLike;
  onComplete?: () => void;
  reducedMotion?: boolean;
  testID?: string;
}

const VECTOR_ORDER: readonly VectorKey[] = ['push', 'pull', 'legs', 'core'];

const VECTOR_NODE_LABELS: Readonly<Record<VectorKey, string>> = {
  push: 'PUSH',
  pull: 'PULL',
  legs: 'LEGS',
  core: 'CORE',
};

function buildInitialInput(): CalibrationInput {
  const defaults = getCalibrationConfig().defaults;
  return {
    push: { ...defaults.push },
    pull: { ...defaults.pull },
    legs: { ...defaults.legs },
    core: { ...defaults.core },
  };
}

function clamp(min: number, max: number, value: number): number {
  return Math.min(max, Math.max(min, value));
}

export function CalibrationScreen({
  mode: modeProp,
  route,
  navigation,
  onComplete,
  reducedMotion: reducedMotionProp,
  testID,
}: CalibrationScreenProps): React.JSX.Element {
  const mode: CalibrationMode = modeProp ?? route?.params?.mode ?? 'initial';
  const stats = useAppStore((s) => s.stats);
  const settingsReducedMotion = useAppStore((s) => s.settings.reducedMotion);
  const completeCalibration = useAppStore((s) => s.completeCalibration);
  const recalibrate = useAppStore((s) => s.recalibrate);
  const reducedMotion =
    reducedMotionProp ?? resolveReducedMotion(settingsReducedMotion, false);

  const config = useMemo(() => getCalibrationConfig(), []);
  const [inputs, setInputs] = useState<CalibrationInput>(() => buildInitialInput());
  const [locked, setLocked] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [activeVector, setActiveVector] = useState<VectorKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const scanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const evaluated = useMemo(() => evaluateCalibration(inputs), [inputs]);
  const prevLevelRef = useRef<number>(evaluated.startingLevel);

  const maxAllowedLevel =
    mode === 'recalibrate' && stats ? stats.powerLevel : 16;
  const exceedsMaxLevel =
    mode === 'recalibrate' && evaluated.startingLevel > maxAllowedLevel;

  useEffect(() => {
    return () => {
      if (scanTimerRef.current) {
        clearTimeout(scanTimerRef.current);
      }
    };
  }, []);

  const triggerScanFeedback = useCallback(
    (nextLevel: number) => {
      if (!reducedMotion) {
        setScanning(true);
        if (scanTimerRef.current) {
          clearTimeout(scanTimerRef.current);
        }
        scanTimerRef.current = setTimeout(() => {
          setScanning(false);
          scanTimerRef.current = null;
        }, 180);
      }

      if (nextLevel !== prevLevelRef.current) {
        feedback('calibration_tick', {
          calibrationLevel: nextLevel,
          reducedMotion,
        });
        prevLevelRef.current = nextLevel;
      }
    },
    [reducedMotion],
  );

  const updateVector = useCallback(
    (key: VectorKey, updater: (prev: CalibrationVectorInput) => CalibrationVectorInput) => {
      if (locked) return;
      setActiveVector(key);
      setInputs((prev) => {
        const nextVector = updater(prev[key]);
        const nextInputs: CalibrationInput = {
          ...prev,
          [key]: nextVector,
        };
        const nextEval = evaluateCalibration(nextInputs);
        triggerScanFeedback(nextEval.startingLevel);
        return nextInputs;
      });
    },
    [locked, triggerScanFeedback],
  );

  const handleSelectTier = useCallback(
    (key: VectorKey, tier: SagaTier) => {
      const vecConfig = config.vectors[key];
      const tierConfig = vecConfig.tiers.find((t) => t.tier === tier);
      updateVector(key, (prev) => {
        if (tierConfig && tierConfig.twoMove !== null) {
          const moveBMin = tierConfig.twoMove.moveB.range?.min ?? 0;
          const moveBMax =
            tierConfig.twoMove.moveB.range?.max ?? tierConfig.twoMove.moveB.cap;
          const nextSecond = clamp(
            moveBMin,
            moveBMax,
            prev.secondValue ?? tierConfig.twoMove.moveB.cap,
          );
          return {
            tier,
            value: clamp(vecConfig.range.min, vecConfig.range.max, prev.value),
            secondValue: nextSecond,
          };
        }
        return {
          tier,
          value: clamp(vecConfig.range.min, vecConfig.range.max, prev.value),
        };
      });
    },
    [config.vectors, updateVector],
  );

  const handleLock = useCallback(() => {
    if (exceedsMaxLevel) return;
    setLocked(true);
    setScanning(false);
    feedback('calibration_lock', { reducedMotion });
  }, [exceedsMaxLevel, reducedMotion]);

  const handleEditValues = useCallback(() => {
    setLocked(false);
    setActiveVector(null);
  }, []);

  const handleConfirm = useCallback(async () => {
    if (!locked || submitting || exceedsMaxLevel) return;
    setSubmitting(true);
    try {
      if (mode === 'recalibrate') {
        await recalibrate(inputs);
      } else {
        await completeCalibration(inputs);
      }
      if (onComplete) {
        onComplete();
      } else if (mode === 'recalibrate' && navigation?.goBack) {
        navigation.goBack();
      }
    } finally {
      setSubmitting(false);
    }
  }, [
    completeCalibration,
    exceedsMaxLevel,
    inputs,
    locked,
    mode,
    navigation,
    onComplete,
    recalibrate,
    submitting,
  ]);

  const visorState: VisorState = locked
    ? 'locked'
    : scanning
      ? 'scanning'
      : 'calibrating';

  const statusText = locked
    ? 'LOCKED // BASELINE RECORDED'
    : 'TARGET // UNKNOWN · CALIBRATING';

  const formShort = getFormName(evaluated.startingLevel, 'short');
  const formText = `LV ${evaluated.startingLevel} · ${formShort}`;

  const visorNodes = [
    {
      key: 'push',
      label: VECTOR_NODE_LABELS.push,
      level: evaluated.vectorLevels.push,
    },
    {
      key: 'pull',
      label: VECTOR_NODE_LABELS.pull,
      level: evaluated.vectorLevels.pull,
    },
    {
      key: 'legs',
      label: VECTOR_NODE_LABELS.legs,
      level: evaluated.vectorLevels.legs,
    },
    {
      key: 'core',
      label: VECTOR_NODE_LABELS.core,
      level: evaluated.vectorLevels.core,
    },
  ] as const;

  return (
    <SafeAreaView
      testID={testID ?? 'calibration-screen'}
      style={styles.root}
      edges={['top', 'left', 'right']}
    >
      <ScouterVisor
        state={visorState}
        powerValue={evaluated.power}
        statusText={statusText}
        formText={formText}
        targetLevel={evaluated.startingLevel}
        nodes={visorNodes}
        silhouetteSource={calibrationSilhouetteAsset}
        reducedMotion={reducedMotion}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.intro}>
          <Txt variant="pixel-label" color="scouter-green">
            {mode === 'recalibrate'
              ? 'RECALIBRATE // 4 VECTORS'
              : 'CALIBRATE // 4 VECTORS'}
          </Txt>
          <Txt variant="body-sm" color="ink-muted">
            {mode === 'recalibrate'
              ? `Adjust vectors downward only (current ceiling: LV ${maxAllowedLevel}).`
              : 'Pick your cleanest tier and max unbroken reps. Your level is your weakest vector.'}
          </Txt>
        </View>

        {exceedsMaxLevel ? (
          <Banner
            testID="recalibrate-cap-banner"
            tone="crimson"
            title={`DOWNWARD ONLY — MAX LV ${maxAllowedLevel}`}
            body="Lower a vector before locking your recalibrated level."
          />
        ) : null}

        {VECTOR_ORDER.map((key) => {
          const vecConfig = config.vectors[key];
          const vecInput = inputs[key];
          const tierConfig = vecConfig.tiers.find((t) => t.tier === vecInput.tier);

          const tierOptions: TierOption[] = vecConfig.tiers.map((t) => ({
            tier: t.tier,
            label: t.name,
          }));

          const unitLabel = vecConfig.unit === 'seconds' ? 's' : 'reps';

          let singleMove: VectorMoveConfig | undefined;
          let twoMove: readonly [VectorMoveConfig, VectorMoveConfig] | undefined;

          if (tierConfig && tierConfig.twoMove !== null) {
            const moveA = tierConfig.twoMove.moveA;
            const moveB = tierConfig.twoMove.moveB;
            const moveAMin = vecConfig.range.min;
            const moveAMax = vecConfig.range.max;
            const moveBMin = moveB.range?.min ?? 0;
            const moveBMax = moveB.range?.max ?? moveB.cap;

            twoMove = [
              {
                label: moveA.name,
                value: clamp(moveAMin, moveAMax, vecInput.value),
                min: moveAMin,
                max: moveAMax,
                cap: moveA.cap,
                unit: unitLabel,
                onChange: (value) => {
                  updateVector(key, (prev) => ({
                    ...prev,
                    value: clamp(moveAMin, moveAMax, value),
                  }));
                },
              },
              {
                label: moveB.name,
                value: clamp(moveBMin, moveBMax, vecInput.secondValue ?? 0),
                min: moveBMin,
                max: moveBMax,
                cap: moveB.cap,
                unit: unitLabel,
                onChange: (secondValue) => {
                  updateVector(key, (prev) => ({
                    ...prev,
                    secondValue: clamp(moveBMin, moveBMax, secondValue),
                  }));
                },
              },
            ];
          } else {
            singleMove = {
              label:
                vecConfig.unit === 'seconds' ? 'Max hold' : 'Max unbroken reps',
              value: clamp(vecConfig.range.min, vecConfig.range.max, vecInput.value),
              min: vecConfig.range.min,
              max: vecConfig.range.max,
              cap: vecConfig.cap,
              unit: unitLabel,
              onChange: (value) => {
                updateVector(key, (prev) => ({
                  ...prev,
                  value: clamp(vecConfig.range.min, vecConfig.range.max, value),
                }));
              },
            };
          }

          return (
            <VectorCard
              key={key}
              testID={`vector-card-${key}`}
              title={vecConfig.label}
              computedLevel={evaluated.vectorLevels[key]}
              tierOptions={tierOptions}
              selectedTier={vecInput.tier}
              onSelectTier={(tier) => handleSelectTier(key, tier)}
              singleMove={singleMove}
              twoMove={twoMove}
              active={activeVector === key && !locked}
              disabled={locked}
            />
          );
        })}
      </ScrollView>

      <View style={styles.footer}>
        {locked ? (
          <View style={styles.lockedRow}>
            <Button
              testID="cal-edit-button"
              label="← Edit values"
              variant="ghost"
              disabled={submitting}
              onPress={handleEditValues}
              style={styles.editButton}
            />
            <Button
              testID="cal-enter-button"
              label={
                mode === 'recalibrate'
                  ? 'Confirm recalibration'
                  : 'Enter time chamber →'
              }
              variant="primary"
              disabled={submitting || exceedsMaxLevel}
              onPress={() => {
                void handleConfirm();
              }}
              style={styles.enterButton}
            />
          </View>
        ) : (
          <Button
            testID="cal-lock-button"
            label="Lock target & assign level"
            variant="primary"
            block
            disabled={exceedsMaxLevel}
            onPress={handleLock}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.obsidian,
  },
  scrollContent: {
    paddingHorizontal: spacing['space-4'],
    paddingTop: spacing['space-3'],
    paddingBottom: spacing['space-6'],
    gap: spacing['space-3'],
  },
  intro: {
    gap: 4,
  },
  footer: {
    paddingHorizontal: spacing['space-4'],
    paddingTop: spacing['space-3'],
    paddingBottom: spacing['space-6'],
    backgroundColor: colors.obsidian,
    borderTopWidth: strokes.hair,
    borderTopColor: colors['scouter-green-dim'],
  },
  lockedRow: {
    flexDirection: 'row',
    gap: spacing['space-2'],
    alignItems: 'center',
  },
  editButton: {
    flexShrink: 0,
  },
  enterButton: {
    flex: 1,
  },
});
