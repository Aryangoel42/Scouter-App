import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  AppState,
  BackHandler,
  Image,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppBar,
  assetsFor,
  Backdrop,
  Badge,
  Banner,
  BossHP,
  Button,
  colors,
  formatHudNumber,
  formatMMSS,
  HudCard,
  Overlay,
  Pill,
  Plate,
  spacing,
  StrikeGrid,
  TimeDisplay,
  Txt,
  type StrikeGridBundle,
} from '../components';
import {
  bossUnlocked,
  calculateStrikeDamage,
  getLevel,
  getStrikeBundles,
  getTier,
  REGEN_INTERVAL_MS,
  STRIKE_LOCKOUT_MS,
  type StrikeMove,
} from '../engine';
import { useTabBarVisibility } from '../navigation/TabBarVisibilityContext';
import {
  feedback as defaultFeedback,
  resolveReducedMotion,
} from '../services';
import { useAppStore } from '../store';
import { VictoryScreen } from './VictoryScreen';

export interface ArenaNavigationProp {
  navigate: (screen: string) => void;
}

export interface VictoryTransitionPayload {
  readonly previousLevel: number;
  readonly newLevel: number;
  readonly wasLv16Clear: boolean;
  readonly lv16Clears: number;
}

export interface ArenaScreenProps {
  readonly navigation?: ArenaNavigationProp;
  readonly onNavigateHome?: () => void;
  readonly onVictory?: (payload: VictoryTransitionPayload) => void;
  readonly reducedMotion?: boolean;
  readonly store?: typeof useAppStore;
}

export function ArenaScreen({
  navigation,
  onNavigateHome,
  onVictory,
  reducedMotion: reducedMotionProp,
  store = useAppStore,
}: ArenaScreenProps): React.JSX.Element {
  const stats = store((s) => s.stats);
  const combat = store((s) => s.combat);
  const activeFightId = store((s) => s.activeFightId);
  const settings = store((s) => s.settings);
  const hasPendingWrites = store((s) => s.hasPendingWrites);
  const engageBoss = store((s) => s.engageBoss);
  const strike = store((s) => s.strike);
  const undoStrike = store((s) => s.undoStrike);
  const tickCombat = store((s) => s.tickCombat);
  const pauseCombat = store((s) => s.pauseCombat);
  const resumeCombat = store((s) => s.resumeCombat);
  const requestRetreat = store((s) => s.requestRetreat);
  const stayInFight = store((s) => s.stayInFight);
  const confirmRetreat = store((s) => s.confirmRetreat);
  const claimVictory = store((s) => s.claimVictory);
  const updateSettings = store((s) => s.updateSettings);

  const { setTabBarVisible } = useTabBarVisibility();

  const [osReducedMotion, setOsReducedMotion] = useState(false);
  const [strikeLocked, setStrikeLocked] = useState(false);
  const [lastDamageFloat, setLastDamageFloat] = useState<number | null>(null);
  const [shaking, setShaking] = useState(false);
  const [flashingWin, setFlashingWin] = useState(false);
  const [combatLogLine, setCombatLogLine] = useState<string>('AWAITING ENGAGEMENT');
  const [lagHp, setLagHp] = useState<number | undefined>(undefined);
  const [victoryPayload, setVictoryPayload] = useState<VictoryTransitionPayload | null>(
    null
  );

  const lockoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const floatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const claimedFightRef = useRef<string | null>(null);
  const lastWarnedSecondRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setOsReducedMotion(enabled);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => setOsReducedMotion(enabled)
    );
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  const effectiveReducedMotion =
    reducedMotionProp ??
    resolveReducedMotion(settings.reducedMotion, osReducedMotion);

  const navigateHome = useCallback(() => {
    if (onNavigateHome) {
      onNavigateHome();
      return;
    }
    navigation?.navigate('Home');
  }, [navigation, onNavigateHome]);

  // Hide NavBar whenever a fight is actively engaged, paused, or confirming retreat.
  const isActiveCombatOverlay =
    combat?.status === 'engaged' ||
    combat?.status === 'paused' ||
    combat?.status === 'retreatConfirm';

  useEffect(() => {
    setTabBarVisible(!isActiveCombatOverlay);
    return () => {
      setTabBarVisible(true);
    };
  }, [isActiveCombatOverlay, setTabBarVisible]);

  // 1-second tick loop while combat is engaged.
  useEffect(() => {
    if (combat?.status !== 'engaged') return undefined;
    const id = setInterval(() => {
      void tickCombat();
    }, 1000);
    return () => clearInterval(id);
  }, [combat?.status, tickCombat]);

  // Pause clock on OS background / inactive state while engaged (R13).
  useEffect(() => {
    if (combat?.status !== 'engaged') return undefined;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        void pauseCombat();
      }
    });
    return () => sub.remove();
  }, [combat?.status, pauseCombat]);

  // Intercept Android hardware back press mid-fight to open Pause overlay.
  useEffect(() => {
    if (combat?.status !== 'engaged') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void pauseCombat();
      return true;
    });
    return () => sub.remove();
  }, [combat?.status, pauseCombat]);

  // Clean up animation/lockout timers on unmount.
  useEffect(() => {
    return () => {
      if (lockoutTimerRef.current) clearTimeout(lockoutTimerRef.current);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      if (floatTimerRef.current) clearTimeout(floatTimerRef.current);
    };
  }, []);

  // Last-10-second regen warning cue once per second while engaged.
  const regenRemainingSeconds = combat
    ? Math.max(0, Math.ceil((REGEN_INTERVAL_MS - combat.regenElapsedMs) / 1000))
    : 60;

  useEffect(() => {
    if (combat?.status !== 'engaged') {
      lastWarnedSecondRef.current = null;
      return;
    }
    if (
      regenRemainingSeconds > 0 &&
      regenRemainingSeconds <= 10 &&
      lastWarnedSecondRef.current !== regenRemainingSeconds
    ) {
      lastWarnedSecondRef.current = regenRemainingSeconds;
      defaultFeedback('regen_warning_10s', { reducedMotion: effectiveReducedMotion });
    }
  }, [combat?.status, regenRemainingSeconds, effectiveReducedMotion]);

  // Win transition: call claimVictory ONCE before presenting VictoryScreen (Stage 6.14).
  useEffect(() => {
    if (combat?.status !== 'won' || !stats) {
      return;
    }
    const fightKey = activeFightId ?? `won-${stats.powerLevel}-${stats.bossesDefeated}`;
    if (claimedFightRef.current === fightKey) {
      return;
    }
    claimedFightRef.current = fightKey;
    const previousLevel = stats.powerLevel;

    if (!effectiveReducedMotion) {
      setFlashingWin(true);
    }

    void claimVictory().then((evolved) => {
      setFlashingWin(false);
      if (!evolved) return;
      const payload: VictoryTransitionPayload = {
        previousLevel,
        newLevel: evolved.powerLevel,
        wasLv16Clear: previousLevel === 16,
        lv16Clears: evolved.lv16Clears,
      };
      if (onVictory) {
        onVictory(payload);
      } else {
        setVictoryPayload(payload);
      }
    });
  }, [
    combat?.status,
    activeFightId,
    stats,
    claimVictory,
    effectiveReducedMotion,
    onVictory,
  ]);

  const currentLevel = combat?.level ?? stats?.powerLevel ?? 1;
  const levelData = getLevel(currentLevel);
  const levelAssets = assetsFor(currentLevel);
  const tier = getTier(currentLevel);
  const zenkaiPct = combat?.zenkaiPercent ?? stats?.zenkai_damage_buff_percent ?? 0;

  const strikeBundles: StrikeGridBundle[] = useMemo(() => {
    return getStrikeBundles(tier).map((bundle) => {
      const scaled = calculateStrikeDamage(currentLevel, bundle.move, zenkaiPct);
      return {
        label: bundle.label,
        move: bundle.move,
        name: bundle.name,
        reps: scaled.reps,
        damage: scaled.damage,
      };
    });
  }, [tier, currentLevel, zenkaiPct]);

  const handleToggleMute = useCallback(() => {
    void updateSettings({ soundEnabled: !settings.soundEnabled });
  }, [settings.soundEnabled, updateSettings]);

  const handleEngage = useCallback(() => {
    setVictoryPayload(null);
    setCombatLogLine(`ENGAGED ${levelData.boss.name.toUpperCase()} — CLOCK ACTIVE`);
    void engageBoss();
  }, [engageBoss, levelData.boss.name]);

  const handleStrike = useCallback(
    (bundle: StrikeGridBundle) => {
      if (strikeLocked || combat?.status !== 'engaged') {
        return;
      }
      const prevHp = combat.currentHP;
      setLagHp(prevHp);
      setStrikeLocked(true);
      setLastDamageFloat(bundle.damage);
      setCombatLogLine(
        `${bundle.label} +${bundle.reps} — ${bundle.damage} DMG DEALT`
      );

      if (!effectiveReducedMotion) {
        setShaking(true);
        if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
        shakeTimerRef.current = setTimeout(() => setShaking(false), 160);
      }

      if (floatTimerRef.current) clearTimeout(floatTimerRef.current);
      floatTimerRef.current = setTimeout(() => setLastDamageFloat(null), 700);

      if (lockoutTimerRef.current) clearTimeout(lockoutTimerRef.current);
      lockoutTimerRef.current = setTimeout(
        () => setStrikeLocked(false),
        STRIKE_LOCKOUT_MS
      );

      void strike(bundle.move as StrikeMove);
    },
    [strikeLocked, combat, strike, effectiveReducedMotion]
  );

  const handleUndo = useCallback(() => {
    setCombatLogLine('SET REMOVED — BOSS HP RESTORED');
    setLagHp(undefined);
    void undoStrike();
  }, [undoStrike]);

  const handleLeaveArena = useCallback(() => {
    setStrikeLocked(false);
    setLastDamageFloat(null);
    setLagHp(undefined);
    void confirmRetreat().then(() => {
      navigateHome();
    });
  }, [confirmRetreat, navigateHome]);

  const handleReturnFromTimeout = useCallback(() => {
    setStrikeLocked(false);
    setLastDamageFloat(null);
    setLagHp(undefined);
    store.setState({ combat: null, activeFightId: null, lastArenaStrikeSetId: null });
    navigateHome();
  }, [store, navigateHome]);

  if (victoryPayload) {
    return (
      <VictoryScreen
        level={victoryPayload.newLevel}
        wasLv16Clear={victoryPayload.wasLv16Clear}
        lv16Clears={victoryPayload.lv16Clears}
        reducedMotion={effectiveReducedMotion}
        store={store}
        onReturnToChamber={() => {
          setVictoryPayload(null);
          navigateHome();
        }}
      />
    );
  }

  const unlocked = stats ? bossUnlocked(stats) : false;
  const isLockedView = !unlocked && !combat;
  const xpRemaining = stats ? Math.max(0, stats.dailyCap - stats.bossXP) : levelData.xpCap;
  const maxHp = combat?.maxHP ?? stats?.bossHP ?? levelData.boss.maxHP;
  const currentHp = combat?.currentHP ?? maxHp;
  const regenPerMin = combat?.regenPerMin ?? stats?.bossRegen ?? levelData.boss.regenPerMin;
  const showUndoPill =
    combat !== null &&
    combat.status === 'engaged' &&
    combat.currentHP > 0 &&
    combat.undoableStrike !== null;

  return (
    <View testID="arena-screen" style={styles.root}>
      <Backdrop source={levelAssets.backdrop} variant="screen" />
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <AppBar
          testID="arena-app-bar"
          title="ARENA"
          syncPending={hasPendingWrites}
          muted={!settings.soundEnabled}
          onToggleMute={handleToggleMute}
        />

      {isLockedView ? (
        <ScrollView
          testID="arena-locked-view"
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Plate style={styles.lockedPlate}>
            <Badge tone="muted" label="ARENA LOCKED" />
            <Image
              testID="arena-locked-silhouette"
              source={levelAssets.boss}
              resizeMode="contain"
              accessibilityRole="image"
              accessibilityLabel={`${levelData.boss.name} silhouette, locked`}
              style={styles.lockedBossSprite}
            />
            <Txt variant="pixel-display" color="ink" uppercase align="center">
              {levelData.boss.name}
            </Txt>
            <Txt variant="telemetry" color="kaioken-crimson">
              {`${formatHudNumber(maxHp)} HP`}
            </Txt>
          </Plate>

          <HudCard
            variant="default"
            eyebrow="BOSS GATE REQUIREMENTS"
            idLabel={`LV ${currentLevel}`}
          >
            <View style={styles.gateRow}>
              <Txt variant="body-sm" color="ink-muted">
                XP REMAINING TO CAP
              </Txt>
              <Txt variant="telemetry" color="scouter-green">
                {`${formatHudNumber(xpRemaining)} XP`}
              </Txt>
            </View>
            <View style={styles.gateRow}>
              <Txt variant="body-sm" color="ink-muted">
                LIMIT BREAK GATE
              </Txt>
              <Txt variant="telemetry" color="saiyan-gold">
                {`LIMIT BREAK ${stats?.consecutive_limit_breaks ?? 0}/2`}
              </Txt>
            </View>
            <Txt variant="body-sm" color="ink-muted">
              Fill the boss XP bar and complete 2 consecutive +2 rep Limit Break main
              sessions to unlock this encounter.
            </Txt>
          </HudCard>
        </ScrollView>
      ) : (
        <ScrollView
          testID="arena-combat-view"
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {combat?.status === 'timedOut' ? (
            <View testID="arena-timeout-panel" style={styles.timeoutBlock}>
              <Banner
                testID="arena-timeout-banner"
                tone="crimson"
                title="BOSS ESCAPED — +5% ZENKAI BUFF APPLIED"
                body={
                  combat.zenkaiEarned
                    ? 'No strike logged for 3 minutes. Boss HP reset and boss XP dropped to 80%.'
                    : 'No strike logged for 3 minutes. Boss HP reset (5+ strikes required for Zenkai).'
                }
              />
              <Button
                testID="arena-timeout-return-btn"
                variant="primary"
                block
                label="RETURN TO CHAMBER"
                onPress={handleReturnFromTimeout}
              />
            </View>
          ) : null}

          <Plate style={[styles.hudPlate, shaking ? styles.shakeOffset : undefined]}>
            <BossHP
              testID="arena-boss-hp"
              name={levelData.boss.name}
              hp={currentHp}
              maxHp={maxHp}
              lagHp={lagHp}
              regenPerMin={regenPerMin}
              timerText={formatMMSS(regenRemainingSeconds)}
              zenkaiPercent={zenkaiPct}
            />
            {combat?.status === 'engaged' ? (
              <View style={styles.timerRow}>
                <Txt variant="pixel-micro" color="ink-muted" uppercase>
                  REGEN CLOCK
                </Txt>
                <TimeDisplay
                  testID="arena-regen-clock"
                  seconds={regenRemainingSeconds}
                  variant={regenRemainingSeconds <= 10 ? 'warning' : 'default'}
                  accessibilityLabel={`Regen countdown ${formatMMSS(regenRemainingSeconds)}`}
                />
              </View>
            ) : null}
          </Plate>

          <View
            style={[styles.versusStage, shaking ? styles.shakeOffset : undefined]}
          >
            <View style={styles.fighterCol}>
              <Badge
                tone="gold"
                label={`LV ${levelData.level} · ${levelData.form.short}`}
              />
              <Image
                source={levelAssets.hero}
                resizeMode="contain"
                accessibilityRole="image"
                accessibilityLabel={`${levelData.form.full} fighter`}
                style={styles.fighterSprite}
              />
            </View>
            <View style={styles.fighterCol}>
              {lastDamageFloat !== null ? (
                <Txt
                  testID="arena-damage-float"
                  variant="telemetry-lg"
                  color="saiyan-gold"
                >
                  {`-${lastDamageFloat}`}
                </Txt>
              ) : (
                <Badge tone="crimson" label={`TIER ${tier}`} />
              )}
              <Image
                source={levelAssets.boss}
                resizeMode="contain"
                accessibilityRole="image"
                accessibilityLabel={`${levelData.boss.name} boss`}
                style={styles.fighterSprite}
              />
            </View>
          </View>

          <Plate>
            <View accessibilityLiveRegion="polite">
              <Txt
                testID="arena-combat-log"
                variant="telemetry-sm"
                color="scouter-green"
                align="center"
              >
                {combatLogLine}
              </Txt>
            </View>
          </Plate>

          {showUndoPill && combat?.undoableStrike ? (
            <Pill
              testID="arena-undo-pill"
              visible
              durationMs={5000}
              message={`SET LOGGED (−${combat.undoableStrike.damage} HP)`}
              actionLabel="UNDO"
              onAction={handleUndo}
            />
          ) : null}

          {combat?.status !== 'timedOut' ? (
            <StrikeGrid
              testID="arena-strike-grid"
              engaged={combat?.status === 'engaged'}
              locked={strikeLocked || combat?.status !== 'engaged'}
              bundles={strikeBundles}
              onEngage={handleEngage}
              onStrike={handleStrike}
            />
          ) : null}

          {combat?.status === 'engaged' ? (
            <Button
              testID="arena-pause-btn"
              variant="text"
              block
              label="PAUSE / RETREAT"
              onPress={() => {
                void pauseCombat();
              }}
            />
          ) : null}
        </ScrollView>
      )}
      </SafeAreaView>

      {/* Paused overlay (Stage 6.13 / D2) */}
      <Overlay
        testID="arena-paused-overlay"
        visible={combat?.status === 'paused'}
        onClose={() => {
          void resumeCombat();
        }}
        accessibilityLabel="Combat paused"
      >
        <Plate style={styles.modalPanel}>
          <Txt variant="pixel-title" color="saiyan-gold" uppercase align="center">
            COMBAT PAUSED — CLOCK FROZEN
          </Txt>
          <Txt variant="body-sm" color="ink-muted" align="center">
            The 60-second regen clock is frozen. Resume within 10 minutes or the boss
            escapes.
          </Txt>
          <Button
            testID="arena-resume-btn"
            variant="primary"
            block
            label="RESUME FIGHT"
            onPress={() => {
              void resumeCombat();
            }}
          />
          <Button
            testID="arena-open-retreat-btn"
            variant="text"
            block
            label="RETREAT"
            onPress={() => {
              void requestRetreat();
            }}
          />
        </Plate>
      </Overlay>

      {/* Retreat confirmation overlay (Stage 6.13 / D2) */}
      <Overlay
        testID="arena-retreat-overlay"
        visible={combat?.status === 'retreatConfirm'}
        onClose={() => {
          void stayInFight();
        }}
        accessibilityLabel="Retreat confirmation"
      >
        <Plate style={styles.modalPanel}>
          <Txt variant="pixel-title" color="kaioken-crimson" uppercase align="center">
            RETREAT FROM ARENA? BOSS HP WILL RESET. YOU GAIN +5% ZENKAI DMG.
          </Txt>
          <Txt variant="body-sm" color="ink-muted" align="center">
            Zenkai stacks require at least 5 strikes logged in this attempt.
          </Txt>
          <Button
            testID="arena-stay-btn"
            variant="primary"
            block
            label="STAY & FIGHT"
            onPress={() => {
              void stayInFight();
            }}
          />
          <Button
            testID="arena-leave-btn"
            variant="danger"
            block
            label="LEAVE ARENA"
            onPress={handleLeaveArena}
          />
        </Plate>
      </Overlay>

      {flashingWin && !effectiveReducedMotion ? (
        <View
          testID="arena-win-flash"
          pointerEvents="none"
          style={styles.winFlash}
        />
      ) : null}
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
  lockedPlate: {
    alignItems: 'center',
    gap: spacing['space-2'],
    paddingVertical: spacing['space-5'],
  },
  lockedBossSprite: {
    width: 180,
    height: 180,
    opacity: 0.35,
  },
  gateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing['space-2'],
  },
  hudPlate: {
    gap: spacing['space-2'],
  },
  timerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing['space-1'],
  },
  versusStage: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: spacing['space-3'],
    minHeight: 190,
  },
  fighterCol: {
    flex: 1,
    alignItems: 'center',
    gap: spacing['space-2'],
  },
  fighterSprite: {
    width: '100%',
    height: 150,
  },
  shakeOffset: {
    transform: [{ translateX: 4 }],
  },
  timeoutBlock: {
    gap: spacing['space-3'],
  },
  modalPanel: {
    gap: spacing['space-3'],
    padding: spacing['space-5'],
  },
  winFlash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.ink,
    opacity: 0.85,
  },
});
