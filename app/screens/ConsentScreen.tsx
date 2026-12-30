import React, { useCallback, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Button,
  ChamferBox,
  HudCard,
  Mark,
  Txt,
  bevels,
  colors,
  spacing,
  strokes,
} from '../components';
import { useAppStore } from '../store';

export interface ConsentScreenNavigationLike {
  navigate(screen: 'Calibration'): void;
}

export interface ConsentScreenProps {
  navigation?: ConsentScreenNavigationLike;
  onContinue?: () => void;
  testID?: string;
}

export function ConsentScreen({
  navigation,
  onContinue,
  testID,
}: ConsentScreenProps): React.JSX.Element {
  const acceptConsent = useAppStore((s) => s.acceptConsent);
  const [analyticsOptIn, setAnalyticsOptIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleToggleAnalytics = useCallback(() => {
    setAnalyticsOptIn((prev) => !prev);
  }, []);

  const handleContinue = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await acceptConsent(analyticsOptIn);
      if (onContinue) {
        onContinue();
      } else if (navigation) {
        navigation.navigate('Calibration');
      }
    } finally {
      setSubmitting(false);
    }
  }, [acceptConsent, analyticsOptIn, navigation, onContinue, submitting]);

  return (
    <SafeAreaView
      testID={testID ?? 'consent-screen'}
      style={styles.root}
      edges={['top', 'left', 'right']}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brand}>
          <View style={styles.brandLockup} accessible accessibilityLabel="Scouter">
            <Mark size={36} />
            <Txt variant="pixel-display" color="scouter-green" style={styles.brandWord}>
              SCOUTER
            </Txt>
          </View>
          <Txt variant="pixel-micro" color="scouter-green" align="center">
            PRE-FLIGHT // CLEARANCE
          </Txt>
        </View>

        <Txt
          variant="pixel-title"
          color="saiyan-gold"
          align="center"
          style={styles.heading}
        >
          HEALTH &amp; PRIVACY NOTICE
        </Txt>

        <HudCard variant="default" style={styles.card}>
          <Txt variant="body" color="ink" style={styles.disclaimerCopy}>
            Scouter tracks bodyweight workouts for informational and motivational use. It
            is not medical advice. Stop immediately if you feel pain, dizziness, or
            shortness of breath, and consult a qualified physician before starting or
            increasing an exercise routine.
          </Txt>
          <View style={styles.divider} />
          <Txt variant="body-sm" color="ink-muted">
            Your workouts save locally on your device and optionally sync to your
            account. Analytics are off by default; we do not sell your data or show ads.
          </Txt>
        </HudCard>

        <HudCard variant="default" style={styles.analyticsCard}>
          <View style={styles.analyticsText}>
            <Txt variant="pixel-micro" color="ink">
              USAGE ANALYTICS
            </Txt>
            <Txt variant="body-sm" color="ink-muted">
              Optional numeric events only. No PII.
            </Txt>
          </View>
          <Pressable
            testID="consent-analytics-toggle"
            accessibilityRole="switch"
            accessibilityLabel="Usage analytics"
            accessibilityState={{ checked: analyticsOptIn }}
            onPress={handleToggleAnalytics}
            style={styles.togglePressable}
          >
            <ChamferBox
              variant={analyticsOptIn ? 'default' : 'dim'}
              bevel={bevels.sm}
              fillColor={analyticsOptIn ? colors['scouter-green'] : colors.obsidian}
              edgeColor={
                analyticsOptIn ? colors['scouter-green'] : colors['scouter-green-dim']
              }
              style={styles.toggleSurface}
            >
              <Txt
                variant="pixel-micro"
                color={analyticsOptIn ? 'obsidian' : 'ink-muted'}
              >
                {analyticsOptIn ? 'ON' : 'OFF'}
              </Txt>
            </ChamferBox>
          </Pressable>
        </HudCard>
      </ScrollView>

      <View style={styles.footer}>
        <Txt variant="body-sm" color="ink-muted" align="center">
          Full disclaimer and privacy policy stay available in Settings.
        </Txt>
        <Button
          testID="consent-continue-button"
          label="I understand — calibrate"
          variant="primary"
          block
          disabled={submitting}
          onPress={() => {
            void handleContinue();
          }}
        />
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
    paddingTop: spacing['space-6'],
    paddingBottom: spacing['space-5'],
    gap: spacing['space-4'],
  },
  brand: {
    alignItems: 'center',
    gap: spacing['space-3'],
    marginTop: spacing['space-3'],
    marginBottom: spacing['space-1'],
  },
  brandLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['space-3'],
  },
  brandWord: {
    fontSize: 20,
    lineHeight: 24,
  },
  heading: {
    fontSize: 13,
    lineHeight: 20,
  },
  card: {
    padding: spacing['space-4'],
    gap: spacing['space-3'],
  },
  disclaimerCopy: {
    lineHeight: 22,
  },
  divider: {
    height: strokes.hair,
    backgroundColor: colors['scouter-green-dim'],
  },
  analyticsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing['space-3'],
    minHeight: 56,
    paddingHorizontal: spacing['space-4'],
    paddingVertical: spacing['space-3'],
  },
  analyticsText: {
    flex: 1,
    gap: 4,
  },
  togglePressable: {
    minWidth: 68,
    minHeight: 44,
    justifyContent: 'center',
  },
  toggleSurface: {
    minWidth: 68,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing['space-3'],
  },
  footer: {
    paddingHorizontal: spacing['space-4'],
    paddingTop: spacing['space-3'],
    paddingBottom: spacing['space-6'],
    gap: spacing['space-3'],
    backgroundColor: colors.obsidian,
    borderTopWidth: strokes.hair,
    borderTopColor: colors['scouter-green-dim'],
  },
});
