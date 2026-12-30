import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppBar,
  Backdrop,
  Banner,
  BottomSheet,
  Button,
  HeroStage,
  HudCard,
  Plate,
  SetChecklist,
  Txt,
  XPBar,
  assetsFor,
  colors,
  sceneBackdrop,
  spacing,
  strokes,
  type SetBoxItem,
} from '../components';
import {
  bossUnlocked,
  getFormName,
  getTier,
  type Exercise,
  type SetLog,
} from '../engine';
import { useAppStore, type AppStoreState } from '../store/appStore';
import { resolveReducedMotion } from '../services';
import { HomeIsometricModal } from './HomeIsometricModal';
import { HomeRunCard } from './HomeRunCard';
import { HomeStopwatchHeader } from './HomeStopwatchHeader';
import { ThreatAlertModal } from './ThreatAlertModal';

export interface HomeScreenProps {
  readonly navigation?: {
    navigate(route: 'Arena' | 'Scouter' | 'Settings' | string): void;
  };
  readonly store?: typeof useAppStore;
  readonly now?: () => number;
  readonly reducedMotion?: boolean;
  readonly onGoToArena?: () => void;
  readonly testID?: string;
}

interface PendingLimitBreak {
  readonly exercise: Exercise;
  readonly setIndex: number;
}

interface PendingIsoHold {
  readonly exercise: Exercise;
  readonly setIndex: number;
}

function buildBoxesForExercise(
  exercise: Exercise,
  todaySets: readonly SetLog[]
): { boxes: SetBoxItem[]; setByIndex: Map<number, SetLog> } {
  const setByIndex = new Map<number, SetLog>();
  for (const s of todaySets) {
    if (!s.deleted && s.source === 'home' && s.exerciseId === exercise.id && s.setIndex !== null) {
      setByIndex.set(s.setIndex, s);
    }
  }
  const boxes: SetBoxItem[] = [];
  for (let i = 0; i < exercise.sets; i += 1) {
    const entry = setByIndex.get(i);
    if (!entry) {
      boxes.push({ state: 'empty' });
    } else if (entry.isPartial) {
      boxes.push({
        state: 'partial',
        loggedReps: entry.reps ?? entry.seconds ?? 0,
      });
    } else if (entry.isLimitBreak) {
      boxes.push({ state: 'limitBreak' });
    } else {
      boxes.push({ state: 'full' });
    }
  }
  return { boxes, setByIndex };
}

function isExerciseComplete(exercise: Exercise, todaySets: readonly SetLog[]): boolean {
  let count = 0;
  for (const s of todaySets) {
    if (!s.deleted && s.source === 'home' && s.exerciseId === exercise.id) {
      count += 1;
    }
  }
  return count >= exercise.sets;
}

export function HomeScreen({
  navigation,
  store = useAppStore,
  now = () => Date.now(),
  reducedMotion,
  onGoToArena,
  testID,
}: HomeScreenProps): React.JSX.Element {
  const state: AppStoreState = store();
  const {
    stats,
    todayWorkout,
    todaySets,
    hasPendingWrites,
    threatDeferredThisSession,
  } = state;

  const effectiveReducedMotion =
    reducedMotion ?? resolveReducedMotion(state.settings.reducedMotion, false);

  const [pendingLB, setPendingLB] = useState<PendingLimitBreak | null>(null);
  const [pendingIso, setPendingIso] = useState<PendingIsoHold | null>(null);
  const [ropeOptionIndex, setRopeOptionIndex] = useState<number>(0);
  const [pendingRopeSwitch, setPendingRopeSwitch] = useState<number | null>(null);

  // Thursday ladder stopwatch state
  const [swRunning, setSwRunning] = useState<boolean>(false);
  const [swStopped, setSwStopped] = useState<boolean>(false);
  const [swElapsed, setSwElapsed] = useState<number>(0);
  const [swIsNewPb, setSwIsNewPb] = useState<boolean>(false);
  const swStartMsRef = useRef<number>(0);
  const nowRef = useRef(now);
  nowRef.current = now;

  useEffect(() => {
    if (!swRunning) return;
    const iv = setInterval(() => {
      setSwElapsed(Math.max(0, Math.floor((nowRef.current() - swStartMsRef.current) / 1000)));
    }, 250);
    return () => {
      clearInterval(iv);
    };
  }, [swRunning]);

  if (!stats || !todayWorkout) {
    return (
      <View testID={testID ?? 'home-screen-loading'} style={styles.root}>
        <Backdrop source={sceneBackdrop('time-chamber')} variant="screen" />
        <AppBar syncPending={hasPendingWrites} />
        <View style={styles.loadingWrap}>
          <HudCard eyebrow="TIME CHAMBER" title="LOADING">
            <Txt variant="body-sm" color="ink-muted">
              Syncing training matrix...
            </Txt>
          </HudCard>
        </View>
      </View>
    );
  }

  const level = stats.powerLevel;
  const tierKey = String(getTier(level)) as '1' | '2' | '3' | '4';
  const heroSprite = assetsFor(level).hero;
  const formShort = getFormName(level, 'short');
  const isFatigued = stats.fatigueState === 'fatigued';
  const isDay1 = stats.lifetimeXP === 0 && stats.bossXP === 0;
  const showXpFullPill =
    stats.bossXP >= stats.dailyCap && stats.consecutive_limit_breaks < 2;
  const showThreat = bossUnlocked(stats) && !threatDeferredThisSession;

  const warmupLogged = todaySets.some(
    (s) => !s.deleted && s.source === 'home' && s.column === 'warmup'
  );
  const mobilityLogged = todaySets.some(
    (s) => !s.deleted && s.exerciseId === 'recovery-mobility'
  );

  const handleGoToArena = (): void => {
    if (onGoToArena) {
      onGoToArena();
    } else if (navigation) {
      navigation.navigate('Arena');
    }
  };

  const handleExerciseFull = (ex: Exercise, setIndex: number): void => {
    const target = ex.seconds ?? ex.reps ?? 1;
    const isHold = ex.seconds !== undefined;

    if (todayWorkout.mode === 'ladder' && !swRunning && !swStopped) {
      return;
    }

    if (isHold) {
      setPendingIso({ exercise: ex, setIndex });
      return;
    }

    const { boxes } = buildBoxesForExercise(ex, todaySets);
    const hasPartial = boxes.some((b) => b.state === 'partial');
    const isFinalSet = setIndex === ex.sets - 1;

    if (todayWorkout.mode === 'main' && ex.primary && isFinalSet && !hasPartial) {
      setPendingLB({ exercise: ex, setIndex });
      return;
    }

    if (
      todayWorkout.mode === 'ladder' &&
      ex.id === 'ladder-burpees' &&
      setIndex === ex.sets - 1 &&
      swRunning
    ) {
      const elapsed = Math.max(1, Math.floor((nowRef.current() - swStartMsRef.current) / 1000));
      setSwRunning(false);
      setSwStopped(true);
      setSwElapsed(elapsed);
      void (async () => {
        await state.logSet({
          exerciseId: ex.id,
          column: ex.column,
          setIndex,
          logged: target,
          target,
          unit: 'reps',
          source: 'home',
        });
        const res = await state.completeLadder(elapsed);
        setSwIsNewPb(res.isNewPb);
      })();
      return;
    }

    void state.logSet({
      exerciseId: ex.id,
      column: ex.column,
      setIndex,
      logged: target,
      target,
      unit: 'reps',
      source: 'home',
    });
  };

  const handleExercisePartial = (ex: Exercise, setIndex: number, reps: number): void => {
    if (todayWorkout.mode === 'ladder' && !swRunning && !swStopped) {
      return;
    }
    const target = ex.seconds ?? ex.reps ?? 1;
    const unit = ex.seconds !== undefined ? 'seconds' : 'reps';
    const { setByIndex } = buildBoxesForExercise(ex, todaySets);
    const existing = setByIndex.get(setIndex);

    if (existing) {
      void state.editSet(existing.id, reps);
    } else {
      void state.logSet({
        exerciseId: ex.id,
        column: ex.column,
        setIndex,
        logged: reps,
        target,
        unit,
        source: 'home',
      });
    }
  };

  const handleExerciseClear = (ex: Exercise, setIndex: number): void => {
    const { setByIndex } = buildBoxesForExercise(ex, todaySets);
    const existing = setByIndex.get(setIndex);
    if (existing) {
      void state.untickSet(existing.id);
    }
  };

  const renderExerciseCard = (ex: Exercise): React.JSX.Element => {
    const target = ex.seconds ?? ex.reps ?? 1;
    const unit = ex.seconds !== undefined ? 's' : 'reps';
    const { boxes } = buildBoxesForExercise(ex, todaySets);

    return (
      <View key={ex.id} style={styles.exerciseWrap}>
        <SetChecklist
          testID={`exercise-${ex.id}`}
          name={ex.name}
          target={target}
          unit={unit}
          boxes={boxes}
          primary={ex.primary}
          onFull={(idx) => handleExerciseFull(ex, idx)}
          onPartial={(idx, reps) => handleExercisePartial(ex, idx, reps)}
          onClear={(idx) => handleExerciseClear(ex, idx)}
        />
      </View>
    );
  };

  const allMainComplete =
    todayWorkout.mode === 'main' &&
    todayWorkout.exercises.length > 0 &&
    todayWorkout.exercises.every((ex) => isExerciseComplete(ex, todaySets));

  const savedRunSet = todaySets.find(
    (s) => !s.deleted && s.exerciseId === 'sunday-run'
  );
  const sprintCount = todayWorkout.sunday?.sprints?.sets ?? 0;
  const sprintBoxes: SetBoxItem[] = [];
  for (let i = 0; i < sprintCount; i += 1) {
    const found = todaySets.find(
      (s) => !s.deleted && s.exerciseId === 'sunday-sprints' && s.setIndex === i
    );
    sprintBoxes.push(found ? { state: 'full' } : { state: 'empty' });
  }

  const ropeOptions = todayWorkout.ropeOptions;
  const activeRopeOption = ropeOptions[ropeOptionIndex] ?? ropeOptions[0];
  const anyRopeLogged = ropeOptions.some((opt) =>
    todaySets.some((s) => !s.deleted && s.exerciseId === opt.id)
  );

  const handleRopeToggle = (nextIndex: number): void => {
    if (nextIndex === ropeOptionIndex) return;
    if (anyRopeLogged) {
      setPendingRopeSwitch(nextIndex);
    } else {
      setRopeOptionIndex(nextIndex);
    }
  };

  const renderWarmupSection = (): React.JSX.Element | null => {
    if (todayWorkout.warmup.length === 0) return null;
    const totalBoxes = todayWorkout.warmup.reduce((acc, ex) => acc + ex.sets, 0);
    const warmupBoxes: SetBoxItem[] = Array.from({ length: totalBoxes }, () =>
      warmupLogged ? { state: 'full' } : { state: 'empty' }
    );
    return (
      <HudCard
        testID="warmup-card"
        eyebrow="WARM-UP · OPTIONAL"
        idLabel={warmupLogged ? 'BONUS +25 XP' : '+25 XP BONUS'}
      >
        <SetChecklist
          testID="warmup-checklist"
          name="Warm-up (2×25 High Knees / Jacks / Kickers)"
          target={25}
          boxes={warmupBoxes}
          onFull={() => {
            if (!warmupLogged) {
              void state.logWarmup();
            }
          }}
          onPartial={() => {
            if (!warmupLogged) {
              void state.logWarmup();
            }
          }}
        />
      </HudCard>
    );
  };

  return (
    <View testID={testID ?? 'home-screen'} style={styles.root}>
      <Backdrop
        source={sceneBackdrop('time-chamber')}
        variant={isFatigued ? 'alert' : 'screen'}
      />
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <AppBar
          streakDays={stats.streak}
          senzuBeans={stats.senzuBeans}
          syncPending={hasPendingWrites}
        />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.locRow}>
          <Txt variant="pixel-label" color="ink">
            TIME CHAMBER
          </Txt>
          <Txt variant="telemetry-sm" color="ink-muted">
            {todayWorkout.weekday}
          </Txt>
        </View>

        <HeroStage
          level={level}
          formShort={formShort}
          formFull={getFormName(level, 'full')}
          heroSource={heroSprite}
          fatigued={isFatigued}
          reducedMotion={effectiveReducedMotion}
          height={156}
        />

        <Plate>
          <XPBar
            testID="home-xp-bar"
            value={stats.bossXP}
            max={stats.dailyCap}
            label="Boss XP"
            state={isFatigued ? 'drained' : stats.bossXP >= stats.dailyCap ? 'full' : 'normal'}
            limitBreakCount={Math.min(2, Math.max(0, stats.consecutive_limit_breaks)) as 0 | 1 | 2}
            showXpFullPill={showXpFullPill}
          />
        </Plate>

        {/* Fatigue & Senzu Bean banners (Stage 6.15) */}
        {stats.fatigueState === 'bean_offered' ? (
          <HudCard
            testID="bean-offer-card"
            variant="gold"
            eyebrow="MISSED DAY DETECTED"
            title="USE A SENZU BEAN?"
            idLabel={`${stats.senzuBeans} HELD`}
          >
            <Txt variant="body-sm" color="ink-muted">
              Protect your streak and prevent fatigue XP drain for this missed day.
            </Txt>
            <View style={styles.cardActions}>
              <Button
                testID="use-bean-btn"
                variant="primary"
                label="USE SENZU BEAN"
                block
                onPress={() => void state.acceptSenzuBean()}
              />
              <Button
                testID="decline-bean-btn"
                variant="text"
                label="ACCEPT FATIGUE"
                block
                onPress={() => void state.declineSenzuBean()}
              />
            </View>
          </HudCard>
        ) : null}

        {stats.fatigueState === 'fatigued' ? (
          <View style={styles.stack}>
            <Banner
              testID="fatigue-banner"
              tone="crimson"
              title="FATIGUE ACTIVE"
              body={`-${stats.fatigueXpDrained} XP drained. Clear fatigue to restore XP earning.`}
            />
            <HudCard
              testID="fatigue-clear-card"
              variant="crimson"
              eyebrow="RECOVERY REQUIRED"
              title="CLEAR FATIGUE"
            >
              <Txt variant="body-sm" color="ink-muted">
                Sets remain loggable at 0 XP until fatigue is cleared.
              </Txt>
              <View style={styles.cardActions}>
                <Button
                  testID="clear-fatigue-cardio-btn"
                  variant="primary"
                  label="LOG 20M CARDIO"
                  block
                  onPress={() => void state.clearFatigue('cardio')}
                />
                <Button
                  testID="clear-fatigue-makeup-btn"
                  variant="ghost"
                  label="MAKE UP MISSED DAY"
                  block
                  onPress={() => void state.clearFatigue('makeup')}
                />
              </View>
            </HudCard>
          </View>
        ) : null}

        {stats.fatigueState === 'cleared' ? (
          <View style={styles.stack}>
            <Banner
              testID="fatigue-cleared-banner"
              tone="green"
              title="FATIGUE CLEARED — 100% KI RESTORED"
              body="XP earning is active again."
            />
            <Button
              testID="ack-fatigue-btn"
              variant="text"
              label="DISMISS"
              onPress={() => void state.acknowledgeFatigueCleared()}
            />
          </View>
        ) : null}

        {/* Day 1 banner */}
        {isDay1 && todayWorkout.mode === 'main' ? (
          <Banner
            testID="day1-banner"
            tone="green"
            title="DAY 1 INITIALIZED"
            body="DAY 1 INITIALIZED — TAP A SET BOX AFTER EACH UNBROKEN SET TO CHARGE KI"
          />
        ) : null}

        {/* Mode: Main (Mon/Wed/Fri) */}
        {todayWorkout.mode === 'main' ? (
          <View style={styles.stack}>
            {renderWarmupSection()}
            <HudCard
              testID="main-workout-card"
              variant="gold"
              eyebrow={`TODAY · ${todayWorkout.weekday}`}
              idLabel={`TIER ${getTier(level)} MATRIX`}
            >
              {todayWorkout.exercises.map(renderExerciseCard)}
              {allMainComplete ? (
                <Banner
                  testID="workout-complete-banner"
                  tone="gold"
                  title="WORKOUT COMPLETE"
                  body="All main sets logged for today."
                />
              ) : null}
            </HudCard>
          </View>
        ) : null}

        {/* Mode: Rope (Tue) */}
        {todayWorkout.mode === 'rope' ? (
          <View style={styles.stack}>
            {renderWarmupSection()}
            <HudCard
              testID="rope-workout-card"
              variant="gold"
              eyebrow="TUESDAY · ROPE + HALF VOLUME"
              idLabel={`TIER ${getTier(level)}`}
            >
              {ropeOptions.length > 1 ? (
                <View style={styles.toggleRow} accessibilityRole="tablist">
                  {ropeOptions.map((opt, idx) => (
                    <Pressable
                      key={opt.id}
                      testID={`rope-toggle-${idx}`}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: idx === ropeOptionIndex }}
                      onPress={() => handleRopeToggle(idx)}
                      style={[
                        styles.toggleBtn,
                        idx === ropeOptionIndex ? styles.toggleBtnActive : undefined,
                      ]}
                    >
                      <Txt
                        variant="pixel-micro"
                        color={idx === ropeOptionIndex ? 'scouter-green' : 'ink-muted'}
                      >
                        {opt.name.toUpperCase()}
                      </Txt>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              {activeRopeOption ? renderExerciseCard(activeRopeOption) : null}
              {todayWorkout.exercises
                .filter((ex) => ex.column !== 'rope')
                .map(renderExerciseCard)}
            </HudCard>
          </View>
        ) : null}

        {/* Mode: Ladder (Thu) */}
        {todayWorkout.mode === 'ladder' ? (
          <View style={styles.stack}>
            {renderWarmupSection()}
            <HomeStopwatchHeader
              running={swRunning}
              stopped={swStopped}
              elapsedSeconds={swElapsed}
              pbSeconds={stats.thursday_ladder_pb_seconds[tierKey]}
              isNewPb={swIsNewPb}
              onStart={() => {
                swStartMsRef.current = now();
                setSwRunning(true);
                setSwStopped(false);
                setSwElapsed(0);
                setSwIsNewPb(false);
              }}
              onReset={() => {
                setSwRunning(false);
                setSwStopped(false);
                setSwElapsed(0);
                setSwIsNewPb(false);
              }}
            />
            <HudCard
              testID="ladder-rungs-card"
              eyebrow="DESCENDING LADDER"
              idLabel={swRunning ? 'TICK 3RD BURPEE TO STOP' : 'START REQUIRED'}
            >
              {todayWorkout.exercises.map(renderExerciseCard)}
            </HudCard>
          </View>
        ) : null}

        {/* Mode: Run (Sun) */}
        {todayWorkout.mode === 'run' && todayWorkout.sunday ? (
          <HomeRunCard
            sundayConfig={todayWorkout.sunday}
            savedRun={
              savedRunSet
                ? {
                    distanceKm: savedRunSet.distanceKm ?? 0,
                    durationMinutes: savedRunSet.durationMinutes ?? 0,
                    xpAwarded: savedRunSet.xpAwarded,
                  }
                : null
            }
            sprintBoxes={sprintBoxes}
            onSaveRun={(km, durationMin) => void state.logRun(km, durationMin)}
            onSprintFull={(idx) => {
              void state.logSet({
                exerciseId: 'sunday-sprints',
                column: 'run',
                setIndex: idx,
                logged: 1,
                target: 1,
                unit: 'reps',
                source: 'home',
              });
            }}
            onSprintPartial={(idx, reps) => {
              void state.logSet({
                exerciseId: 'sunday-sprints',
                column: 'run',
                setIndex: idx,
                logged: reps,
                target: 1,
                unit: 'reps',
                source: 'home',
              });
            }}
            onSprintClear={(idx) => {
              const found = todaySets.find(
                (s) => !s.deleted && s.exerciseId === 'sunday-sprints' && s.setIndex === idx
              );
              if (found) {
                void state.untickSet(found.id);
              }
            }}
          />
        ) : null}

        {/* Mode: Rest (Sat / Excused) */}
        {todayWorkout.mode === 'rest' ? (
          <HudCard
            testID="recovery-pod-card"
            variant="default"
            eyebrow={`${todayWorkout.weekday} · REST DAY`}
            title="RECOVERY POD ACTIVE — STREAK PROTECTED"
          >
            <Txt variant="body-sm" color="ink-muted">
              No main matrix today. Log optional mobility for bonus XP.
            </Txt>
            <Button
              testID="log-mobility-btn"
              variant="primary"
              label={
                mobilityLogged
                  ? 'MOBILITY LOGGED (+25 XP)'
                  : 'LOG 10M MOBILITY (+25 XP)'
              }
              disabled={mobilityLogged}
              block
              onPress={() => void state.logMobility()}
            />
          </HudCard>
        ) : null}
      </ScrollView>
      </SafeAreaView>

      {/* Limit Break Bottom Sheet */}
      <BottomSheet
        visible={pendingLB !== null}
        onClose={() => setPendingLB(null)}
        accessibilityLabel="Final set limit break"
        testID="limit-break-sheet"
      >
        <Txt variant="pixel-label" color="saiyan-gold">
          FINAL SET · LIMIT BREAK
        </Txt>
        <Txt variant="body-sm" color="ink-muted">
          Primary movement with zero partials. Push +2 reps for 1.5× exercise XP.
        </Txt>
        <View style={styles.cardActions}>
          <Button
            testID="lb-plus2-btn"
            variant="primary"
            label="+2 REPS (LIMIT BREAK)"
            block
            onPress={() => {
              const target = pendingLB;
              setPendingLB(null);
              if (!target) return;
              const reps = target.exercise.reps ?? 1;
              void state.logSet({
                exerciseId: target.exercise.id,
                column: target.exercise.column,
                setIndex: target.setIndex,
                logged: reps + 2,
                target: reps,
                unit: 'reps',
                isLimitBreak: true,
                source: 'home',
              });
            }}
          />
          <Button
            testID="lb-standard-btn"
            variant="ghost"
            label="STANDARD SET"
            block
            onPress={() => {
              const target = pendingLB;
              setPendingLB(null);
              if (!target) return;
              const reps = target.exercise.reps ?? 1;
              void state.logSet({
                exerciseId: target.exercise.id,
                column: target.exercise.column,
                setIndex: target.setIndex,
                logged: reps,
                target: reps,
                unit: 'reps',
                source: 'home',
              });
            }}
          />
        </View>
      </BottomSheet>

      {/* Confirm Rope Switch Sheet */}
      <BottomSheet
        visible={pendingRopeSwitch !== null}
        onClose={() => setPendingRopeSwitch(null)}
        accessibilityLabel="Switch rope mode"
        testID="rope-switch-sheet"
      >
        <Txt variant="pixel-label" color="saiyan-gold">
          SWITCH ROPE MODE?
        </Txt>
        <Txt variant="body-sm" color="ink-muted">
          You already logged rope sets today. Switch option?
        </Txt>
        <View style={styles.cardActions}>
          <Button
            testID="rope-switch-confirm"
            variant="primary"
            label="SWITCH OPTION"
            block
            onPress={() => {
              const nextIdx = pendingRopeSwitch;
              setPendingRopeSwitch(null);
              if (nextIdx === null) return;
              const prevId = activeRopeOption?.id;
              const setsToClear = prevId
                ? todaySets.filter((s) => !s.deleted && s.exerciseId === prevId)
                : [];
              void (async () => {
                for (const s of setsToClear) {
                  await state.untickSet(s.id);
                }
                setRopeOptionIndex(nextIdx);
              })();
            }}
          />
          <Button
            variant="text"
            label="CANCEL"
            block
            onPress={() => setPendingRopeSwitch(null)}
          />
        </View>
      </BottomSheet>

      {/* Core Hold Isometric Modal */}
      {pendingIso ? (
        <HomeIsometricModal
          visible
          exerciseName={pendingIso.exercise.name}
          setNumber={pendingIso.setIndex + 1}
          totalSets={pendingIso.exercise.sets}
          targetSeconds={pendingIso.exercise.seconds ?? 30}
          reducedMotion={effectiveReducedMotion}
          now={now}
          onComplete={(sec) => {
            const target = pendingIso;
            setPendingIso(null);
            void state.logSet({
              exerciseId: target.exercise.id,
              column: target.exercise.column,
              setIndex: target.setIndex,
              logged: sec,
              target: sec,
              unit: 'seconds',
              source: 'home',
            });
          }}
          onPartial={(elapsedSec) => {
            const target = pendingIso;
            setPendingIso(null);
            void state.logSet({
              exerciseId: target.exercise.id,
              column: target.exercise.column,
              setIndex: target.setIndex,
              logged: elapsedSec,
              target: target.exercise.seconds ?? 30,
              unit: 'seconds',
              source: 'home',
            });
          }}
          onCancel={() => setPendingIso(null)}
        />
      ) : null}

      {/* Threat Alert Overlay */}
      <ThreatAlertModal
        visible={showThreat}
        level={level}
        bossMaxHp={stats.bossHP}
        onGoToArena={handleGoToArena}
        onLater={() => state.deferThreat()}
      />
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
  loadingWrap: {
    padding: spacing['space-4'],
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing['space-4'],
    paddingTop: spacing['space-2'],
    paddingBottom: spacing['space-6'] + 40,
    gap: spacing['space-3'],
  },
  locRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stack: {
    gap: spacing['space-3'],
  },
  cardActions: {
    gap: spacing['space-2'],
    marginTop: spacing['space-2'],
  },
  exerciseWrap: {
    paddingVertical: spacing['space-2'],
    borderTopWidth: strokes.hair,
    borderTopColor: colors['scouter-green-dim'],
  },
  toggleRow: {
    flexDirection: 'row',
    gap: spacing['space-2'],
    marginBottom: spacing['space-2'],
  },
  toggleBtn: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: strokes.hair,
    borderColor: colors['scouter-green-dim'],
    backgroundColor: colors['slate-raised'],
    paddingHorizontal: spacing['space-2'],
  },
  toggleBtnActive: {
    borderColor: colors['scouter-green'],
    backgroundColor: colors.slate,
  },
});
