import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppBar,
  Backdrop,
  Badge,
  BossRadar,
  HudCard,
  Icon,
  LevelRoadmap,
  PowerReading,
  Txt,
  colors,
  formatHudNumber,
  sceneBackdrop,
  spacing,
  type RoadmapLevelItem,
  type RoadmapRowState,
} from '../components';
import { bossUnlocked, getAllLevels, getLevel, power, type UserStats } from '../engine';
import { resolveReducedMotion } from '../services';
import { useAppStore, type AppStoreState } from '../store';

export interface ScouterNavigationLike {
  navigate?: (screen: 'Settings') => void;
}

export interface ScouterScreenProps {
  navigation?: ScouterNavigationLike;
  onOpenSettings?: () => void;
  /**
   * Optional store state snapshot for deterministic testing.
   * Defaults to reading live state from `useAppStore`.
   */
  storeState?: Pick<AppStoreState, 'stats' | 'settings' | 'updateSettings'>;
  osReducedMotion?: boolean;
  testID?: string;
}

function rowStateForLevel(level: number, stats: UserStats): RoadmapRowState {
  if (level === stats.powerLevel) return 'current';
  if (level > stats.powerLevel) return 'locked';
  if (stats.clearedLevels.includes(level)) return 'cleared';
  if (level < stats.calibratedStartingLevel) return 'skipped';
  return 'locked';
}

function buildRoadmapItems(stats: UserStats): ReadonlyArray<RoadmapLevelItem> {
  return getAllLevels().map((lv) => ({
    level: lv.level,
    formName: lv.form.full,
    bossName: lv.boss.name,
    state: rowStateForLevel(lv.level, stats),
    skills: lv.main.map((ex) => {
      const dose = ex.seconds !== undefined ? `${ex.seconds}s` : `${ex.reps ?? 0}`;
      return `${ex.name} ${ex.sets}×${dose}`;
    }),
    graduationBenchmark: lv.graduationBenchmark,
  }));
}

function clampLimitBreak(count: number): 0 | 1 | 2 {
  if (count >= 2) return 2;
  if (count === 1) return 1;
  return 0;
}

export function ScouterScreen({
  navigation,
  onOpenSettings,
  storeState,
  osReducedMotion = false,
  testID,
}: ScouterScreenProps): React.JSX.Element {
  const liveStats = useAppStore((s) => s.stats);
  const liveSettings = useAppStore((s) => s.settings);
  const liveUpdateSettings = useAppStore((s) => s.updateSettings);

  const stats = storeState ? storeState.stats : liveStats;
  const settings = storeState ? storeState.settings : liveSettings;
  const updateSettings = storeState ? storeState.updateSettings : liveUpdateSettings;

  const reducedMotion = resolveReducedMotion(
    settings.reducedMotion,
    osReducedMotion
  );

  const handleOpenSettings = (): void => {
    if (onOpenSettings) {
      onOpenSettings();
      return;
    }
    navigation?.navigate?.('Settings');
  };

  const handleToggleMute = (): void => {
    void updateSettings({ soundEnabled: !settings.soundEnabled });
  };

  const rightSlot = (
    <Pressable
      testID="scouter-gear-btn"
      onPress={handleOpenSettings}
      accessibilityRole="button"
      accessibilityLabel="Open settings"
      style={styles.gearBtn}
    >
      <Icon name="gear" color={colors['scouter-green']} />
    </Pressable>
  );

  if (!stats) {
    return (
      <View testID={testID} style={styles.root}>
        <Backdrop source={sceneBackdrop('reactor-room')} variant="screen" />
        <SafeAreaView style={styles.safeArea}>
          <AppBar
            title="SCOUTER"
            muted={!settings.soundEnabled}
            onToggleMute={handleToggleMute}
            rightSlot={rightSlot}
          />
          <View style={styles.emptyState}>
            <HudCard eyebrow="Scouter" title="No baseline recorded">
              <Txt variant="body-sm" color="ink-muted">
                Complete calibration to initialize your power reading and roadmap.
              </Txt>
            </HudCard>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const levelData = getLevel(stats.powerLevel);
  const totalPower = power(
    stats.powerLevel,
    stats.vectorLevels,
    stats.lifetimeXP
  );
  const xpRemaining = Math.max(0, stats.dailyCap - stats.bossXP);
  const lbCount = clampLimitBreak(stats.consecutive_limit_breaks);
  const bossReady = bossUnlocked(stats);
  const showClears = stats.powerLevel === 16 && stats.lv16Clears > 0;
  const roadmapItems = buildRoadmapItems(stats);

  return (
    <View testID={testID} style={styles.root}>
      <Backdrop source={sceneBackdrop('reactor-room')} variant="screen" />
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <AppBar
          title="SCOUTER"
          muted={!settings.soundEnabled}
          onToggleMute={handleToggleMute}
          rightSlot={rightSlot}
        />

        <ScrollView contentContainerStyle={styles.scrollContent}>
          <PowerReading
            testID="scouter-power-reading"
            targetPower={totalPower}
            reducedMotion={reducedMotion}
          />

          <HudCard
            testID="scouter-stats-card"
            eyebrow={`LV ${stats.powerLevel} · ${levelData.form.full}`}
            idLabel={showClears ? `CLEARS: ${stats.lv16Clears}` : undefined}
            title="Lifetime stats"
          >
            <View style={styles.summaryRow}>
              <View style={styles.statCell}>
                <Txt variant="telemetry-sm" color="ink-muted">
                  BOSSES
                </Txt>
                <Txt variant="telemetry" color="scouter-green">
                  {formatHudNumber(stats.bossesDefeated)}
                </Txt>
              </View>
              <View style={styles.statCell}>
                <Txt variant="telemetry-sm" color="ink-muted">
                  LIFETIME XP
                </Txt>
                <Txt variant="telemetry" color="scouter-green">
                  {formatHudNumber(stats.lifetimeXP)}
                </Txt>
              </View>
              {showClears ? (
                <Badge
                  testID="scouter-clears-badge"
                  tone="gold"
                  label={`CLEARS: ${stats.lv16Clears}`}
                />
              ) : null}
            </View>

            <View style={styles.divider} />

            <Txt variant="telemetry-sm" color="ink-muted" style={styles.totalsLabel}>
              LIFETIME TOTALS
            </Txt>
            <View style={styles.totalsGrid}>
              <View style={styles.totalItem}>
                <Txt variant="telemetry-sm" color="ink-muted">
                  PUSH
                </Txt>
                <Txt testID="total-push" variant="telemetry" color="ink">
                  {formatHudNumber(stats.lifetime_stats.push)}
                </Txt>
              </View>
              <View style={styles.totalItem}>
                <Txt variant="telemetry-sm" color="ink-muted">
                  PULL
                </Txt>
                <Txt testID="total-pull" variant="telemetry" color="ink">
                  {formatHudNumber(stats.lifetime_stats.pull)}
                </Txt>
              </View>
              <View style={styles.totalItem}>
                <Txt variant="telemetry-sm" color="ink-muted">
                  SQUAT
                </Txt>
                <Txt testID="total-squat" variant="telemetry" color="ink">
                  {formatHudNumber(stats.lifetime_stats.squat)}
                </Txt>
              </View>
              <View style={styles.totalItem}>
                <Txt variant="telemetry-sm" color="ink-muted">
                  ROPE
                </Txt>
                <Txt testID="total-rope" variant="telemetry" color="ink">
                  {formatHudNumber(stats.lifetime_stats.rope)}
                </Txt>
              </View>
            </View>
          </HudCard>

          <BossRadar
            testID="scouter-boss-radar"
            bossName={levelData.boss.name}
            bossMaxHp={stats.bossHP}
            xpRemaining={xpRemaining}
            limitBreakCount={lbCount}
            ready={bossReady}
          />

          <View style={styles.roadmapSection}>
            <Txt variant="pixel-micro" color="scouter-green" uppercase>
              16-LEVEL ROADMAP
            </Txt>
            <LevelRoadmap
              testID="scouter-level-roadmap"
              levels={roadmapItems}
              initialExpandedLevel={stats.powerLevel}
            />
          </View>
        </ScrollView>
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
  gearBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing['space-4'],
  },
  scrollContent: {
    paddingHorizontal: spacing['space-4'],
    paddingTop: spacing['space-2'],
    paddingBottom: spacing['space-6'],
    gap: spacing['space-4'],
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing['space-3'],
  },
  statCell: {
    gap: spacing['space-1'],
  },
  divider: {
    height: 1,
    backgroundColor: colors['scouter-green-dim'],
    marginVertical: spacing['space-3'],
  },
  totalsLabel: {
    marginBottom: spacing['space-2'],
  },
  totalsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing['space-3'],
  },
  totalItem: {
    minWidth: 72,
    gap: spacing['space-1'],
  },
  roadmapSection: {
    gap: spacing['space-2'],
  },
});
