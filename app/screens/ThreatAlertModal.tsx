import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import {
  Button,
  HudCard,
  Overlay,
  Txt,
  assetsFor,
  formatHudNumber,
  spacing,
} from '../components';
import { getLevel } from '../engine';

export interface ThreatAlertModalProps {
  readonly visible: boolean;
  readonly level: number;
  readonly bossMaxHp: number;
  readonly onGoToArena: () => void;
  readonly onLater: () => void;
  readonly testID?: string;
}

export function ThreatAlertModal({
  visible,
  level,
  bossMaxHp,
  onGoToArena,
  onLater,
  testID,
}: ThreatAlertModalProps): React.JSX.Element {
  const safeLevel = Math.min(16, Math.max(1, Math.round(level)));
  const levelData = getLevel(safeLevel);
  const assets = assetsFor(safeLevel);

  return (
    <Overlay
      visible={visible}
      onClose={onLater}
      accessibilityLabel="New boss threat unlocked"
      testID={testID ?? 'threat-alert-modal'}
    >
      <HudCard
        variant="crimson"
        eyebrow="BOSS DETECTED"
        title="A NEW THREAT APPROACHES"
        idLabel={`LV ${safeLevel}`}
      >
        <View style={styles.content}>
          <Image
            source={assets.boss}
            accessibilityLabel={`${levelData.boss.name} silhouette`}
            resizeMode="contain"
            style={styles.bossImage}
          />
          <Txt variant="pixel-title" color="kaioken-crimson">
            {levelData.boss.name.toUpperCase()}
          </Txt>
          <Txt variant="telemetry-sm" color="ink-muted">
            {`HP ${formatHudNumber(bossMaxHp)}`}
          </Txt>
          <Txt variant="body-sm" color="ink-muted" style={styles.bodyCopy}>
            Defeat this threat in the Arena to unlock the next transformation tier.
          </Txt>
        </View>

        <View style={styles.actions}>
          <Button
            testID="threat-go-arena-btn"
            variant="primary"
            label="TO THE ARENA"
            block
            onPress={onGoToArena}
          />
          <Button
            testID="threat-later-btn"
            variant="text"
            label="LATER — KEEP TRAINING"
            block
            onPress={onLater}
          />
        </View>
      </HudCard>
    </Overlay>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    gap: spacing['space-2'],
    paddingVertical: spacing['space-2'],
  },
  bossImage: {
    width: 140,
    height: 140,
  },
  bodyCopy: {
    textAlign: 'center',
  },
  actions: {
    gap: spacing['space-2'],
  },
});
