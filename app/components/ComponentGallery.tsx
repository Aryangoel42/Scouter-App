import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppBar } from './AppBar';
import { assetsFor, calibrationSilhouetteAsset, sceneBackdrop } from './assets';
import { Backdrop } from './Backdrop';
import { Badge } from './Badge';
import { Banner } from './Banner';
import { BossHP } from './BossHP';
import { BossRadar } from './BossRadar';
import { Button } from './Button';
import { ChamferBox } from './ChamferBox';
import { HeroStage } from './HeroStage';
import { HudCard } from './HudCard';
import { ICON_NAMES, Icon, Mark } from './Icon';
import { LevelRoadmap } from './LevelRoadmap';
import { NavBar } from './NavBar';
import { NumberStepper } from './NumberStepper';
import { Pill } from './Pill';
import { Plate } from './Plate';
import { PowerReading } from './PowerReading';
import { ScouterVisor } from './ScouterVisor';
import { SetChecklist } from './SetChecklist';
import { Slider } from './Slider';
import { StrikeGrid } from './StrikeGrid';
import { colors, spacing } from './theme';
import { TierRadio } from './TierRadio';
import { TimeDisplay } from './TimeDisplay';
import { Txt } from './Txt';
import { VectorCard } from './VectorCard';
import { XPBar } from './XPBar';

const noop = (): void => undefined;

const SAMPLE_TIERS = [
  { tier: 1, label: 'T1', detail: 'Incline' },
  { tier: 2, label: 'T2', detail: 'Floor' },
  { tier: 3, label: 'T3', detail: 'Archer' },
  { tier: 4, label: 'T4', detail: 'HSPU' },
] as const;

const SAMPLE_STRIKES = [
  { label: 'PUSH', move: 'push', name: 'Push-ups', reps: 10, damage: 250 },
  { label: 'DIP', move: 'dip', name: 'Dips', reps: 10, damage: 250 },
  { label: 'PULL', move: 'pull', name: 'Pull-ups', reps: 5, damage: 125 },
  { label: 'ROPE', move: 'rope', name: 'Double unders', reps: 25, damage: 50 },
] as const;

/**
 * Developer-only gallery displaying every Phase 5 native component in its key states.
 * Props only; zero store/repository/clock imports.
 */
export function ComponentGallery(): React.JSX.Element {
  const lv8 = assetsFor(8);

  return (
    <View style={styles.root}>
      <Backdrop source={sceneBackdrop('time-chamber')} variant="screen" />
      <ScrollView contentContainerStyle={styles.content}>
        <AppBar
          title="SCOUTER"
          streakDays={12}
          senzuBeans={2}
          muted={false}
          onToggleMute={noop}
        />

        <HudCard eyebrow="Stage 5.1" title="Typography, Badges & Buttons">
          <View style={styles.gap}>
            <Txt variant="pixel-display" color="scouter-green">
              SCAN COMPLETE
            </Txt>
            <Txt variant="body" color="ink">
              Hold the bottom position for two counts.
            </Txt>
            <Txt variant="telemetry-lg" color="saiyan-gold">
              11,280
            </Txt>
            <View style={styles.row}>
              <Badge label="Synced" tone="green" />
              <Badge label="Zenkai +10%" tone="gold" />
              <Badge label="Zone 5" tone="crimson" />
              <Badge label="Locked" tone="muted" />
            </View>
            <Button label="Engage" variant="primary" block onPress={noop} />
            <Button label="Cancel" variant="ghost" block onPress={noop} />
            <Button label="Retreat" variant="danger" block onPress={noop} />
            <Button label="Disabled" variant="primary" disabled block />
          </View>
        </HudCard>

        <View style={styles.gap}>
          <Banner tone="green" title="Fatigue cleared" body="100% Ki restored." />
          <Banner tone="gold" title="Workout complete" body="All sets logged." />
          <Banner tone="crimson" title="Alert" body="Boss HP regenerating." />
          <Plate>
            <Txt variant="telemetry-sm" color="ink">
              Plate scrim surface for text over backdrops
            </Txt>
          </Plate>
          <Pill
            visible
            message="SET LOGGED (-250 HP)"
            actionLabel="UNDO"
            onAction={noop}
          />
        </View>

        <HudCard eyebrow="Stage 5.3" title="Mark & 19 Icons">
          <View style={styles.row}>
            <Mark size={28} />
            {ICON_NAMES.map((name) => (
              <Icon key={name} name={name} size={20} color={colors['scouter-green']} />
            ))}
          </View>
        </HudCard>

        <HudCard eyebrow="Stage 5.4" title="XPBar & BossHP">
          <View style={styles.gap}>
            <XPBar
              value={1750}
              max={2500}
              nudgeText="+10 XP"
              limitBreakCount={1}
            />
            <XPBar
              value={2500}
              max={2500}
              state="full"
              limitBreakCount={2}
              showXpFullPill
            />
            <BossHP
              name="Majin Buu"
              hp={4250}
              maxHp={6500}
              lagHp={4750}
              regenPerMin={75}
              timerText="00:42"
              zenkaiPercent={10}
            />
          </View>
        </HudCard>

        <HudCard eyebrow="Stage 5.5" title="SetChecklist">
          <SetChecklist
            name="Push-ups"
            target={25}
            primary
            boxes={[
              { state: 'full' },
              { state: 'partial', loggedReps: 18 },
              { state: 'limitBreak' },
              { state: 'empty' },
            ]}
            onFull={noop}
            onPartial={noop}
          />
        </HudCard>

        <HudCard eyebrow="Stage 5.6" title="Calibration Controls">
          <View style={styles.gap}>
            <Slider
              label="Push-ups"
              value={25}
              min={0}
              max={40}
              unit="reps"
              onChange={noop}
            />
            <NumberStepper
              label="Dips"
              value={12}
              min={0}
              max={30}
              onChange={noop}
            />
            <TierRadio
              options={SAMPLE_TIERS}
              selectedTier={2}
              onSelect={noop}
            />
            <VectorCard
              title="PUSH"
              computedLevel={8}
              tierOptions={SAMPLE_TIERS}
              selectedTier={2}
              onSelectTier={noop}
              singleMove={{
                label: 'Floor Push-ups',
                value: 25,
                min: 0,
                cap: 30,
                max: 40,
                unit: 'reps',
                onChange: noop,
              }}
            />
          </View>
        </HudCard>

        <ScouterVisor
          state="locked"
          powerValue={11280}
          statusText="LOCKED // BASELINE RECORDED"
          formText="LV 8 · SSJ 3"
          targetLevel={8}
          silhouetteSource={calibrationSilhouetteAsset}
          nodes={[
            { key: 'push', label: 'PUSH', level: 8 },
            { key: 'pull', label: 'PULL', level: 8 },
            { key: 'legs', label: 'LEGS', level: 8 },
            { key: 'core', label: 'CORE', level: 8 },
          ]}
          reducedMotion
        />

        <HeroStage
          level={8}
          formShort="SSJ 3"
          formFull="Super Saiyan 3"
          heroSource={lv8.hero}
          reducedMotion
        />

        <HudCard eyebrow="Stage 5.9" title="StrikeGrid & TimeDisplay">
          <View style={styles.gap}>
            <View style={styles.row}>
              <TimeDisplay seconds={60} />
              <TimeDisplay seconds={9} variant="warning" />
              <TimeDisplay seconds={185} variant="large" />
            </View>
            <StrikeGrid
              engaged
              bundles={SAMPLE_STRIKES}
              onEngage={noop}
              onStrike={noop}
            />
          </View>
        </HudCard>

        <View style={styles.gap}>
          <PowerReading targetPower={11280} reducedMotion />
          <BossRadar
            bossName="Majin Buu (Fat)"
            bossMaxHp={6500}
            xpRemaining={750}
            limitBreakCount={1}
          />
          <LevelRoadmap
            levels={[
              {
                level: 1,
                formName: 'Base Form',
                bossName: 'Nappa',
                state: 'skipped',
                skills: ['Incline Push-ups'],
                graduationBenchmark: '15 clean floor push-ups',
              },
              {
                level: 8,
                formName: 'Super Saiyan 3',
                bossName: 'Majin Buu (Fat)',
                state: 'current',
                skills: ['Push-ups 10×25'],
                graduationBenchmark: '50 consecutive push-ups',
              },
            ]}
          />
        </View>

        <ChamferBox variant="gold" glow style={styles.galleryBox}>
          <Txt variant="pixel-micro" color="saiyan-gold">
            CHAMFER GLOW SAMPLE
          </Txt>
        </ChamferBox>

        <NavBar
          activeTab="home"
          arenaState="ready"
          onSelectTab={noop}
          reducedMotion
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.obsidian,
  },
  content: {
    padding: spacing['space-4'],
    gap: spacing['space-4'],
  },
  gap: {
    gap: spacing['space-3'],
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing['space-2'],
  },
  galleryBox: {
    padding: spacing['space-4'],
    alignItems: 'center',
  },
});
