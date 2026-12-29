import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Button,
  HudCard,
  Overlay,
  TimeDisplay,
  Txt,
  spacing,
} from '../components';
import { feedback as defaultFeedback, type CueName } from '../services';

export type IsometricPhase = 'prep' | 'holding' | 'done';

export interface HomeIsometricModalProps {
  readonly visible: boolean;
  readonly exerciseName: string;
  readonly setNumber: number;
  readonly totalSets: number;
  readonly targetSeconds: number;
  readonly prepSeconds?: number;
  readonly reducedMotion?: boolean;
  readonly now?: () => number;
  readonly onFeedback?: (cue: CueName) => void;
  readonly onComplete: (targetSeconds: number) => void;
  readonly onPartial: (elapsedSeconds: number) => void;
  readonly onCancel: () => void;
  readonly testID?: string;
}

export function HomeIsometricModal({
  visible,
  exerciseName,
  setNumber,
  totalSets,
  targetSeconds,
  prepSeconds = 3,
  now = () => Date.now(),
  onFeedback = defaultFeedback,
  onComplete,
  onPartial,
  onCancel,
  testID,
}: HomeIsometricModalProps): React.JSX.Element {
  const safeTarget = Math.max(1, Math.round(targetSeconds));
  const safePrep = Math.max(0, Math.round(prepSeconds));

  const [phase, setPhase] = useState<IsometricPhase>(safePrep > 0 ? 'prep' : 'holding');
  const [prepRemaining, setPrepRemaining] = useState<number>(safePrep);
  const [holdRemaining, setHoldRemaining] = useState<number>(safeTarget);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const startedAtRef = useRef<number>(0);
  const completedRef = useRef<boolean>(false);
  const nowRef = useRef(now);
  nowRef.current = now;
  const onFeedbackRef = useRef(onFeedback);
  onFeedbackRef.current = onFeedback;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!visible) {
      return;
    }

    completedRef.current = false;
    const startMs = nowRef.current();
    startedAtRef.current = startMs;

    if (safePrep > 0) {
      setPhase('prep');
      setPrepRemaining(safePrep);
      setHoldRemaining(safeTarget);
      setElapsedSeconds(0);
    } else {
      setPhase('holding');
      setPrepRemaining(0);
      setHoldRemaining(safeTarget);
      setElapsedSeconds(0);
    }

    const interval = setInterval(() => {
      const totalElapsedSec = Math.max(0, Math.floor((nowRef.current() - startedAtRef.current) / 1000));

      if (totalElapsedSec < safePrep) {
        setPhase('prep');
        setPrepRemaining(safePrep - totalElapsedSec);
        setHoldRemaining(safeTarget);
        setElapsedSeconds(0);
        return;
      }

      const holdElapsed = totalElapsedSec - safePrep;
      const remaining = Math.max(0, safeTarget - holdElapsed);
      setPhase(remaining <= 0 ? 'done' : 'holding');
      setPrepRemaining(0);
      setElapsedSeconds(Math.min(safeTarget, holdElapsed));
      setHoldRemaining(remaining);

      if (remaining <= 0 && !completedRef.current) {
        completedRef.current = true;
        clearInterval(interval);
        onFeedbackRef.current('hold_complete');
        onCompleteRef.current(safeTarget);
      }
    }, 250);

    return () => {
      clearInterval(interval);
    };
  }, [visible, safePrep, safeTarget]);

  const handleStopEarly = (): void => {
    if (completedRef.current) {
      return;
    }
    const totalElapsedSec = Math.max(0, Math.floor((nowRef.current() - startedAtRef.current) / 1000));
    const holdElapsed = Math.max(
      1,
      Math.min(safeTarget, phase === 'prep' ? elapsedSeconds : totalElapsedSec - safePrep)
    );
    completedRef.current = true;
    onPartial(holdElapsed);
  };

  return (
    <Overlay
      visible={visible}
      onClose={onCancel}
      accessibilityLabel={`${exerciseName} hold timer`}
      testID={testID ?? 'home-isometric-modal'}
    >
      <HudCard
        variant={phase === 'prep' ? 'gold' : 'default'}
        eyebrow={phase === 'prep' ? 'GET READY' : phase === 'done' ? 'HOLD COMPLETE' : 'HOLD ACTIVE'}
        title={exerciseName.toUpperCase()}
        idLabel={`SET ${setNumber}/${totalSets}`}
      >
        <View style={styles.center}>
          {phase === 'prep' ? (
            <View style={styles.clockWrap}>
              <Txt variant="telemetry-lg" color="saiyan-gold" testID="iso-prep-count">
                {String(prepRemaining)}
              </Txt>
              <Txt variant="pixel-micro" color="ink-muted">
                PREP COUNTDOWN
              </Txt>
            </View>
          ) : (
            <View style={styles.clockWrap}>
              <TimeDisplay
                testID="iso-time-display"
                seconds={holdRemaining}
                variant={holdRemaining <= 10 && holdRemaining > 0 ? 'warning' : 'large'}
                accessibilityLabel={`${holdRemaining} seconds remaining`}
              />
              <Txt variant="pixel-micro" color="ink-muted">
                {phase === 'done' ? 'COMPLETE' : `TARGET ${safeTarget}S`}
              </Txt>
            </View>
          )}
        </View>

        <View style={styles.actions}>
          {phase === 'holding' ? (
            <Button
              testID="iso-stop-early-btn"
              variant="ghost"
              label="STOP EARLY"
              block
              onPress={handleStopEarly}
            />
          ) : null}
          <Button
            testID="iso-cancel-btn"
            variant="text"
            label="CANCEL"
            block
            onPress={onCancel}
          />
        </View>
      </HudCard>
    </Overlay>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing['space-4'],
  },
  clockWrap: {
    alignItems: 'center',
    gap: spacing['space-2'],
  },
  actions: {
    gap: spacing['space-2'],
  },
});
