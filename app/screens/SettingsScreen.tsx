import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppBar,
  Button,
  HudCard,
  Overlay,
  Txt,
  colors,
  formatHudNumber,
  spacing,
  strokes,
  textStyles,
} from '../components';
import {
  canRecalibrate,
  type ReducedMotionSetting,
  type Weekday,
} from '../engine';
import { useAppStore, type AppStoreState } from '../store';

export interface AccountConflictSummary {
  readonly local: { readonly powerLevel: number; readonly lifetimeXP: number };
  readonly remote: { readonly powerLevel: number; readonly lifetimeXP: number };
}

export interface SettingsNavigationLike {
  goBack?: () => void;
  navigate?: (screen: string, params?: Record<string, unknown>) => void;
}

export interface SettingsScreenProps {
  navigation?: SettingsNavigationLike;
  onBack?: () => void;
  onRecalibrate?: () => void;
  onDeleted?: () => void;
  onLinkAccount?: (choice: 'keep_local' | 'use_remote') => void;
  accountLinked?: boolean;
  conflictSummary?: AccountConflictSummary | null;
  reminderPermissionDeniedMessage?: string | null;
  nowMs?: () => number;
  /**
   * Optional store state snapshot for deterministic testing.
   * Defaults to reading live state from `useAppStore`.
   */
  storeState?: Pick<
    AppStoreState,
    'stats' | 'settings' | 'hasPendingWrites' | 'updateSettings' | 'deleteAccount'
  >;
  testID?: string;
}

const WEEKDAYS: ReadonlyArray<Weekday> = [
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
  'SUN',
];

const MOTION_OPTIONS: ReadonlyArray<ReducedMotionSetting> = [
  'auto',
  'on',
  'off',
];

interface SwitchControlProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
  testID?: string;
}

function SwitchControl({
  label,
  checked,
  onToggle,
  testID,
}: SwitchControlProps): React.JSX.Element {
  return (
    <Pressable
      testID={testID}
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      style={[
        styles.switchBtn,
        checked ? styles.switchBtnOn : styles.switchBtnOff,
      ]}
    >
      <Txt
        variant="pixel-micro"
        color={checked ? 'on-accent' : 'ink-muted'}
        uppercase
      >
        {checked ? 'ON' : 'OFF'}
      </Txt>
    </Pressable>
  );
}

export function SettingsScreen({
  navigation,
  onBack,
  onRecalibrate,
  onDeleted,
  onLinkAccount,
  accountLinked = true,
  conflictSummary = null,
  reminderPermissionDeniedMessage = null,
  nowMs = () => Date.now(),
  storeState,
  testID,
}: SettingsScreenProps): React.JSX.Element {
  const liveStats = useAppStore((s) => s.stats);
  const liveSettings = useAppStore((s) => s.settings);
  const livePending = useAppStore((s) => s.hasPendingWrites);
  const liveUpdateSettings = useAppStore((s) => s.updateSettings);
  const liveDeleteAccount = useAppStore((s) => s.deleteAccount);

  const stats = storeState ? storeState.stats : liveStats;
  const settings = storeState ? storeState.settings : liveSettings;
  const hasPendingWrites = storeState ? storeState.hasPendingWrites : livePending;
  const updateSettings = storeState ? storeState.updateSettings : liveUpdateSettings;
  const deleteAccount = storeState ? storeState.deleteAccount : liveDeleteAccount;

  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [conflictVisible, setConflictVisible] = useState(conflictSummary !== null);
  const [timeDraft, setTimeDraft] = useState(settings.reminderTime ?? '07:00');
  const [reminderError, setReminderError] = useState<string | null>(
    reminderPermissionDeniedMessage
  );

  const currentRestDay: Weekday =
    stats?.pendingRestDay?.day ?? stats?.restDays[0] ?? 'SAT';

  const recalEligibility = stats
    ? canRecalibrate(stats, nowMs())
    : { allowed: false, daysRemaining: 0 };

  const handleBack = (): void => {
    if (onBack) {
      onBack();
      return;
    }
    navigation?.goBack?.();
  };

  const handleToggleSound = (): void => {
    void updateSettings({ soundEnabled: !settings.soundEnabled });
  };

  const handleToggleHaptics = (): void => {
    void updateSettings({ hapticsEnabled: !settings.hapticsEnabled });
  };

  const handleSelectMotion = (mode: ReducedMotionSetting): void => {
    void updateSettings({ reducedMotion: mode });
  };

  const handleToggleAssist = (): void => {
    void updateSettings({ combatAssist: !settings.combatAssist });
  };

  const handleSelectRestDay = (day: Weekday): void => {
    void updateSettings({ restDay: day });
  };

  const isValidHHMM = (value: string): boolean =>
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

  const handleRecalibrate = (): void => {
    if (onRecalibrate) {
      onRecalibrate();
      return;
    }
    navigation?.navigate?.('Calibration', { mode: 'recalibrate' });
  };

  const handleToggleReminder = (): void => {
    const next = !settings.reminderEnabled;
    if (!next) {
      setReminderError(null);
      void updateSettings({ reminderEnabled: false });
      return;
    }
    if (reminderPermissionDeniedMessage) {
      setReminderError(reminderPermissionDeniedMessage);
      void updateSettings({ reminderEnabled: false });
      return;
    }
    if (!isValidHHMM(timeDraft)) {
      setReminderError('Enter a valid time in 24-hour HH:MM format.');
      return;
    }
    setReminderError(null);
    void updateSettings({ reminderEnabled: true, reminderTime: timeDraft });
  };

  const handleConfirmDelete = (): void => {
    setDeleteDialogVisible(false);
    void deleteAccount().then(() => {
      onDeleted?.();
    });
  };

  const handleConflictChoice = (choice: 'keep_local' | 'use_remote'): void => {
    setConflictVisible(false);
    onLinkAccount?.(choice);
  };

  return (
    <View testID={testID} style={styles.root}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <AppBar
          title="SETTINGS"
          onBack={handleBack}
          muted={!settings.soundEnabled}
          onToggleMute={handleToggleSound}
        />

        <ScrollView contentContainerStyle={styles.scrollContent}>
          <HudCard eyebrow="Preferences" style={styles.listCard}>
            {/* 1. Sound effects */}
            <View testID="settings-row-sound" style={styles.row}>
              <View style={styles.meta}>
                <Txt variant="body">Sound effects</Txt>
                <Txt variant="telemetry-sm" color="ink-muted">
                  Follows silent switch
                </Txt>
              </View>
              <SwitchControl
                testID="toggle-sound"
                label="Sound effects"
                checked={settings.soundEnabled}
                onToggle={handleToggleSound}
              />
            </View>

            {/* 2. Haptic feedback */}
            <View testID="settings-row-haptics" style={styles.row}>
              <View style={styles.meta}>
                <Txt variant="body">Haptic feedback</Txt>
                <Txt variant="telemetry-sm" color="ink-muted">
                  Tap and strike pulses
                </Txt>
              </View>
              <SwitchControl
                testID="toggle-haptics"
                label="Haptic feedback"
                checked={settings.hapticsEnabled}
                onToggle={handleToggleHaptics}
              />
            </View>

            {/* 3. Reduced motion */}
            <View testID="settings-row-motion" style={styles.rowStack}>
              <View style={styles.meta}>
                <Txt variant="body">Reduced motion</Txt>
                <Txt variant="telemetry-sm" color="ink-muted">
                  Override system motion setting
                </Txt>
              </View>
              <View accessibilityRole="radiogroup" style={styles.segmentRow}>
                {MOTION_OPTIONS.map((mode) => {
                  const selected = settings.reducedMotion === mode;
                  return (
                    <Pressable
                      key={mode}
                      testID={`motion-${mode}`}
                      onPress={() => handleSelectMotion(mode)}
                      accessibilityRole="radio"
                      accessibilityLabel={`Reduced motion ${mode.toUpperCase()}`}
                      accessibilityState={{ selected }}
                      style={[
                        styles.segmentBtn,
                        selected ? styles.segmentBtnOn : styles.segmentBtnOff,
                      ]}
                    >
                      <Txt
                        variant="pixel-micro"
                        color={selected ? 'on-accent' : 'ink-muted'}
                        uppercase
                      >
                        {mode}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 4. Combat assist */}
            <View testID="settings-row-assist" style={styles.row}>
              <View style={styles.meta}>
                <Txt variant="body">Combat assist</Txt>
                <Txt variant="telemetry-sm" color="ink-muted">
                  0.5× boss regen rate
                </Txt>
              </View>
              <SwitchControl
                testID="toggle-assist"
                label="Combat assist 0.5x regen"
                checked={settings.combatAssist}
                onToggle={handleToggleAssist}
              />
            </View>

            {/* 5. Rest day */}
            <View testID="settings-row-rest-day" style={styles.rowStack}>
              <View style={styles.meta}>
                <Txt variant="body">Rest day</Txt>
                <Txt variant="telemetry-sm" color="ink-muted">
                  Applies from next week
                </Txt>
                {stats?.pendingRestDay ? (
                  <Txt variant="telemetry-sm" color="saiyan-gold">
                    {`Pending: ${stats.pendingRestDay.day} (from ${stats.pendingRestDay.effectiveFromDayKey})`}
                  </Txt>
                ) : null}
              </View>
              <View style={styles.weekdayRow}>
                {WEEKDAYS.map((day) => {
                  const selected = currentRestDay === day;
                  return (
                    <Pressable
                      key={day}
                      testID={`rest-day-${day}`}
                      onPress={() => handleSelectRestDay(day)}
                      accessibilityRole="radio"
                      accessibilityLabel={`Rest day ${day}`}
                      accessibilityState={{ selected }}
                      style={[
                        styles.dayBtn,
                        selected ? styles.segmentBtnOn : styles.segmentBtnOff,
                      ]}
                    >
                      <Txt
                        variant="telemetry-sm"
                        color={selected ? 'on-accent' : 'ink-muted'}
                      >
                        {day}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 6. Daily reminder */}
            <View testID="settings-row-reminder" style={styles.rowStack}>
              <View style={styles.rowInner}>
                <View style={styles.meta}>
                  <Txt variant="body">Daily reminder</Txt>
                  <Txt variant="telemetry-sm" color="ink-muted">
                    On-device notification
                  </Txt>
                </View>
                <View style={styles.reminderControls}>
                  <TextInput
                    testID="reminder-time-input"
                    value={timeDraft}
                    onChangeText={(text) => {
                      setTimeDraft(text);
                      if (settings.reminderEnabled && isValidHHMM(text)) {
                        setReminderError(null);
                        void updateSettings({ reminderTime: text });
                      }
                    }}
                    editable={settings.reminderEnabled}
                    maxLength={5}
                    placeholder="07:00"
                    placeholderTextColor={colors['ink-muted']}
                    accessibilityLabel="Daily reminder time"
                    style={[
                      styles.timeInput,
                      textStyles.telemetrySm.style,
                      !settings.reminderEnabled ? styles.timeInputDisabled : undefined,
                    ]}
                  />
                  <SwitchControl
                    testID="toggle-reminder"
                    label="Daily reminder"
                    checked={settings.reminderEnabled}
                    onToggle={handleToggleReminder}
                  />
                </View>
              </View>
              {reminderError ? (
                <Txt
                  testID="reminder-error"
                  variant="body-sm"
                  color="kaioken-crimson"
                >
                  {reminderError}
                </Txt>
              ) : null}
            </View>

            {/* 7. Recalibrate scouter */}
            <View testID="settings-row-recalibrate" style={styles.row}>
              <View style={styles.meta}>
                <Txt variant="body">Recalibrate scouter</Txt>
                <Txt variant="telemetry-sm" color="ink-muted">
                  {recalEligibility.allowed
                    ? 'Downward recalibration ready'
                    : `Available in ${recalEligibility.daysRemaining}d`}
                </Txt>
              </View>
              <Button
                testID="settings-recalibrate-btn"
                variant="ghost"
                label={
                  recalEligibility.allowed
                    ? 'Recalibrate'
                    : `${recalEligibility.daysRemaining}d left`
                }
                disabled={!recalEligibility.allowed}
                onPress={handleRecalibrate}
              />
            </View>

            {/* 8. Cloud backup */}
            <View testID="settings-row-cloud" style={styles.row}>
              <View style={styles.meta}>
                <Txt variant="body">Cloud backup</Txt>
                <Txt variant="telemetry-sm" color="ink-muted">
                  {accountLinked
                    ? hasPendingWrites
                      ? 'Sync pending'
                      : 'Synced'
                    : 'Local profile only'}
                </Txt>
              </View>
              <Button
                testID="settings-cloud-btn"
                variant="ghost"
                label={
                  accountLinked
                    ? hasPendingWrites
                      ? 'Pending'
                      : 'Synced'
                    : 'Link account'
                }
                onPress={() => {
                  if (conflictSummary) {
                    setConflictVisible(true);
                  } else {
                    onLinkAccount?.('keep_local');
                  }
                }}
              />
            </View>

            {/* 9. Delete account */}
            <View testID="settings-row-delete" style={[styles.row, styles.lastRow]}>
              <View style={styles.meta}>
                <Txt variant="body">Delete account</Txt>
                <Txt variant="telemetry-sm" color="ink-muted">
                  Erase cloud and local data
                </Txt>
              </View>
              <Button
                testID="settings-delete-btn"
                variant="danger"
                label="Delete"
                onPress={() => setDeleteDialogVisible(true)}
              />
            </View>
          </HudCard>
        </ScrollView>

        {/* Delete account confirmation overlay */}
        <Overlay
          testID="delete-confirm-overlay"
          visible={deleteDialogVisible}
          onClose={() => setDeleteDialogVisible(false)}
          accessibilityLabel="Confirm delete account"
        >
          <HudCard variant="crimson" glow eyebrow="Danger" title="Delete account?">
            <Txt variant="body-sm" color="ink-muted">
              This permanently deletes your cloud profile, set history, and local cache. This action cannot be undone.
            </Txt>
            <View style={styles.modalActions}>
              <Button
                testID="cancel-delete-btn"
                variant="ghost"
                block
                label="Cancel"
                onPress={() => setDeleteDialogVisible(false)}
              />
              <Button
                testID="confirm-delete-btn"
                variant="danger"
                block
                label="Delete forever"
                onPress={handleConfirmDelete}
              />
            </View>
          </HudCard>
        </Overlay>

        {/* Account link conflict modal (R19) */}
        <Overlay
          testID="cloud-conflict-overlay"
          visible={conflictVisible && conflictSummary !== null}
          onClose={() => setConflictVisible(false)}
          accessibilityLabel="Choose profile to keep"
        >
          <HudCard variant="gold" glow eyebrow="Cloud conflict" title="Choose profile">
            {conflictSummary ? (
              <View style={styles.conflictGrid}>
                <View style={styles.conflictBox}>
                  <Txt variant="pixel-micro" color="scouter-green">
                    LOCAL
                  </Txt>
                  <Txt variant="telemetry" color="ink">
                    {`LV ${conflictSummary.local.powerLevel}`}
                  </Txt>
                  <Txt variant="telemetry-sm" color="ink-muted">
                    {`${formatHudNumber(conflictSummary.local.lifetimeXP)} XP`}
                  </Txt>
                </View>
                <View style={styles.conflictBox}>
                  <Txt variant="pixel-micro" color="saiyan-gold">
                    REMOTE
                  </Txt>
                  <Txt variant="telemetry" color="ink">
                    {`LV ${conflictSummary.remote.powerLevel}`}
                  </Txt>
                  <Txt variant="telemetry-sm" color="ink-muted">
                    {`${formatHudNumber(conflictSummary.remote.lifetimeXP)} XP`}
                  </Txt>
                </View>
              </View>
            ) : null}
            <View style={styles.modalActions}>
              <Button
                testID="conflict-keep-local"
                variant="primary"
                block
                label="Keep local"
                onPress={() => handleConflictChoice('keep_local')}
              />
              <Button
                testID="conflict-use-remote"
                variant="ghost"
                block
                label="Use remote"
                onPress={() => handleConflictChoice('use_remote')}
              />
            </View>
          </HudCard>
        </Overlay>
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
    paddingHorizontal: spacing['space-4'],
    paddingTop: spacing['space-2'],
    paddingBottom: spacing['space-6'],
  },
  listCard: {
    paddingHorizontal: spacing['space-3'],
    paddingVertical: spacing['space-2'],
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing['space-3'],
    paddingVertical: spacing['space-2'],
    borderBottomWidth: strokes.hair,
    borderBottomColor: colors['scouter-green-dim'],
  },
  rowStack: {
    minHeight: 56,
    gap: spacing['space-2'],
    paddingVertical: spacing['space-3'],
    borderBottomWidth: strokes.hair,
    borderBottomColor: colors['scouter-green-dim'],
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing['space-2'],
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  switchBtn: {
    minWidth: 64,
    minHeight: 44,
    paddingHorizontal: spacing['space-3'],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: strokes.hud,
  },
  switchBtnOn: {
    backgroundColor: colors['scouter-green'],
    borderColor: colors['scouter-green'],
  },
  switchBtnOff: {
    backgroundColor: colors['slate-raised'],
    borderColor: colors['scouter-green-dim'],
  },
  segmentRow: {
    flexDirection: 'row',
    gap: spacing['space-2'],
  },
  segmentBtn: {
    flex: 1,
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: strokes.hair,
  },
  segmentBtnOn: {
    backgroundColor: colors['scouter-green'],
    borderColor: colors['scouter-green'],
  },
  segmentBtnOff: {
    backgroundColor: colors.obsidian,
    borderColor: colors['scouter-green-dim'],
  },
  weekdayRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['space-1'],
  },
  dayBtn: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: spacing['space-2'],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: strokes.hair,
  },
  reminderControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['space-2'],
  },
  timeInput: {
    minWidth: 68,
    minHeight: 44,
    paddingHorizontal: spacing['space-2'],
    color: colors.ink,
    backgroundColor: colors['slate-raised'],
    borderWidth: strokes.hair,
    borderColor: colors['scouter-green-dim'],
    textAlign: 'center',
  },
  timeInputDisabled: {
    opacity: 0.45,
  },
  modalActions: {
    gap: spacing['space-2'],
    marginTop: spacing['space-3'],
  },
  conflictGrid: {
    flexDirection: 'row',
    gap: spacing['space-3'],
    marginTop: spacing['space-3'],
  },
  conflictBox: {
    flex: 1,
    padding: spacing['space-3'],
    backgroundColor: colors['slate-raised'],
    borderWidth: strokes.hair,
    borderColor: colors['scouter-green-dim'],
    gap: spacing['space-1'],
  },
});
