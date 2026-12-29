import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Banner,
  Button,
  HudCard,
  TimeDisplay,
  Txt,
  spacing,
} from '../components';

export interface HomeStopwatchHeaderProps {
  readonly running: boolean;
  readonly stopped: boolean;
  readonly elapsedSeconds: number;
  readonly pbSeconds: number | null;
  readonly isNewPb: boolean;
  readonly onStart: () => void;
  readonly onReset?: () => void;
  readonly testID?: string;
}

function formatPbText(pbSeconds: number | null): string {
  if (pbSeconds === null) {
    return 'PB NONE';
  }
  const safe = Math.max(0, Math.floor(pbSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `PB ${mins < 10 ? `0${mins}` : mins}:${secs < 10 ? `0${secs}` : secs}`;
}

export function HomeStopwatchHeader({
  running,
  stopped,
  elapsedSeconds,
  pbSeconds,
  isNewPb,
  onStart,
  onReset,
  testID,
}: HomeStopwatchHeaderProps): React.JSX.Element {
  return (
    <HudCard
      testID={testID ?? 'home-stopwatch-header'}
      variant={running || isNewPb ? 'gold' : 'default'}
      eyebrow="THURSDAY LADDER"
      idLabel={formatPbText(pbSeconds)}
    >
      <View style={styles.row}>
        <View style={styles.clockCol}>
          <TimeDisplay
            testID="ladder-stopwatch-time"
            seconds={elapsedSeconds}
            variant="large"
            accessibilityLabel={`Elapsed time ${elapsedSeconds} seconds`}
          />
          <Txt variant="telemetry-sm" color="ink-muted">
            {running
              ? 'WALL CLOCK RUNNING'
              : stopped
                ? 'TIMER STOPPED'
                : 'TAP START TO UNLOCK RUNGS'}
          </Txt>
        </View>

        <View style={styles.actionCol}>
          {!running && !stopped ? (
            <Button
              testID="ladder-start-btn"
              variant="primary"
              label="START"
              onPress={onStart}
            />
          ) : stopped && onReset ? (
            <Button
              testID="ladder-reset-btn"
              variant="ghost"
              label="RESET"
              onPress={onReset}
            />
          ) : (
            <Txt variant="pixel-micro" color="saiyan-gold">
              ACTIVE
            </Txt>
          )}
        </View>
      </View>

      {stopped && isNewPb ? (
        <Banner
          testID="ladder-new-pb-banner"
          tone="gold"
          title="+150 XP NEW PB"
          body="Speed Blitz bonus banked."
        />
      ) : null}

      {stopped && !isNewPb ? (
        <Banner
          testID="ladder-complete-banner"
          tone="green"
          title="LADDER RECORDED"
          body={pbSeconds === null ? 'First run sets your PB (no bonus).' : 'Personal best unchanged.'}
        />
      ) : null}
    </HudCard>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing['space-3'],
  },
  clockCol: {
    flex: 1,
    gap: spacing['space-1'],
  },
  actionCol: {
    minWidth: 96,
    alignItems: 'flex-end',
  },
});
