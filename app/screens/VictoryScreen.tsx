import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  assetsFor,
  Backdrop,
  Badge,
  Banner,
  Button,
  colors,
  HeroStage,
  HudCard,
  Plate,
  spacing,
  Txt,
} from '../components';
import { getLevel, type Exercise } from '../engine';
import { resolveReducedMotion } from '../services';
import { useAppStore } from '../store';

export interface VictoryNavigationProp {
  navigate: (screen: string) => void;
}

export interface VictoryScreenProps {
  readonly level?: number;
  readonly wasLv16Clear?: boolean;
  readonly lv16Clears?: number;
  readonly reducedMotion?: boolean;
  readonly onReturnToChamber?: () => void;
  readonly navigation?: VictoryNavigationProp;
  readonly store?: typeof useAppStore;
}

function formatExercisePrescription(ex: Exercise): string {
  const target =
    ex.seconds !== undefined
      ? `${ex.seconds}s`
      : `${ex.reps ?? 0}${ex.perSide ? '/s' : ''}`;
  return `${ex.sets}×${target}`;
}

export function VictoryScreen({
  level: levelProp,
  wasLv16Clear: wasLv16ClearProp,
  lv16Clears: lv16ClearsProp,
  reducedMotion: reducedMotionProp,
  onReturnToChamber,
  navigation,
  store = useAppStore,
}: VictoryScreenProps): React.JSX.Element {
  const stats = store((s) => s.stats);
  const settings = store((s) => s.settings);
  const reducedMotion =
    reducedMotionProp ?? resolveReducedMotion(settings.reducedMotion, false);
  const level = levelProp ?? stats?.powerLevel ?? 1;
  const lv16Clears = lv16ClearsProp ?? stats?.lv16Clears ?? 0;
  const wasLv16Clear = wasLv16ClearProp ?? (level === 16 && lv16Clears > 0);

  const levelData = getLevel(level);
  const levelAssets = assetsFor(level);

  const handleReturn = () => {
    if (onReturnToChamber) {
      onReturnToChamber();
      return;
    }
    navigation?.navigate('Home');
  };

  return (
    <View testID="victory-screen" style={styles.root}>
      <Backdrop source={levelAssets.backdrop} variant="splash" />
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View accessibilityLiveRegion="polite">
          <Banner
            testID="victory-banner"
            tone="gold"
            title={
              wasLv16Clear
                ? `BOSS CLEARED · CLEAR #${lv16Clears}`
                : 'LIMIT BREAK'
            }
            body={
              wasLv16Clear
                ? `${levelData.boss.name} defeated. Next encounter scales +10% HP.`
                : `Evolved to LV ${levelData.level} · ${levelData.form.full}`
            }
          />
        </View>

        <Plate style={styles.stagePlate}>
          <HeroStage
            testID="victory-hero-stage"
            level={levelData.level}
            formShort={levelData.form.short}
            formFull={levelData.form.full}
            heroSource={levelAssets.hero}
            reducedMotion={reducedMotion}
            height={220}
          />
          <View style={styles.formHeader}>
            <Txt variant="pixel-display" color="saiyan-gold" uppercase align="center">
              {`LV ${levelData.level} · ${levelData.form.short}`}
            </Txt>
            <Txt variant="body-sm" color="ink" align="center">
              {levelData.form.full}
            </Txt>
            {wasLv16Clear ? (
              <Badge
                testID="victory-clear-badge"
                tone="gold"
                label={`CLEAR #${lv16Clears}`}
              />
            ) : null}
          </View>
        </Plate>

        <HudCard
          testID="victory-matrix-card"
          variant="gold"
          eyebrow={wasLv16Clear ? 'PERFECTED MATRIX' : 'NEW MATRIX UNLOCKED'}
          idLabel={`TIER ${levelData.tier}`}
          title={levelData.backdrop}
        >
          <View style={styles.benchmarkRow}>
            <Txt variant="pixel-micro" color="scouter-green" uppercase>
              GRADUATION BENCHMARK
            </Txt>
            <Txt variant="body-sm" color="ink">
              {levelData.graduationBenchmark}
            </Txt>
          </View>

          <View style={styles.matrixList}>
            {levelData.main.map((ex) => (
              <View key={ex.id} style={styles.matrixRow}>
                <Txt variant="body-sm" color="ink" style={styles.matrixName}>
                  {ex.name}
                </Txt>
                <Txt variant="telemetry-sm" color="scouter-green">
                  {formatExercisePrescription(ex)}
                </Txt>
              </View>
            ))}
          </View>
        </HudCard>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          testID="victory-return-btn"
          variant="primary"
          block
          label="RETURN TO CHAMBER"
          onPress={handleReturn}
        />
      </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.obsidian,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing['space-4'],
    gap: spacing['space-4'],
    paddingBottom: spacing['space-6'],
  },
  stagePlate: {
    alignItems: 'center',
    gap: spacing['space-2'],
  },
  formHeader: {
    alignItems: 'center',
    gap: spacing['space-1'],
  },
  benchmarkRow: {
    gap: spacing['space-1'],
    marginBottom: spacing['space-3'],
    paddingBottom: spacing['space-2'],
    borderBottomWidth: 1,
    borderBottomColor: colors['scouter-green-dim'],
  },
  matrixList: {
    gap: spacing['space-2'],
  },
  matrixRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing['space-2'],
  },
  matrixName: {
    flex: 1,
  },
  footer: {
    paddingHorizontal: spacing['space-4'],
    paddingVertical: spacing['space-3'],
    backgroundColor: colors['scrim-strong'],
  },
});
