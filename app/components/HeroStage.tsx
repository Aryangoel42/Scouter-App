import React from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Badge } from './Badge';
import { colors, spacing } from './theme';

export interface HeroStageProps {
  level: number;
  formShort: string;
  formFull: string;
  heroSource: ImageSourcePropType;
  fatigued?: boolean;
  reducedMotion?: boolean;
  height?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function HeroStage({
  level,
  formShort,
  formFull,
  heroSource,
  fatigued = false,
  reducedMotion = false,
  height = 240,
  style,
  testID,
}: HeroStageProps): React.JSX.Element {
  const showAnimatedPulse = fatigued && !reducedMotion;

  return (
    <View testID={testID} style={[styles.stage, { height }, style]}>
      {fatigued ? (
        <View
          testID="hero-stage-fatigue-aura"
          pointerEvents="none"
          style={[
            styles.fatigueAura,
            showAnimatedPulse ? styles.fatiguePulseActive : styles.fatigueStatic,
          ]}
        />
      ) : null}

      <View style={styles.levelBadge}>
        <Badge
          testID="hero-stage-badge"
          tone={fatigued ? 'crimson' : 'gold'}
          label={`LV ${level} · ${formShort}`}
        />
      </View>

      <Image
        testID="hero-stage-sprite"
        source={heroSource}
        resizeMode="contain"
        accessibilityRole="image"
        accessibilityLabel={`${formFull}, level ${level}${fatigued ? ', fatigued' : ''}`}
        style={[
          styles.sprite,
          { height: Math.max(0, height - spacing['space-2']) },
          fatigued ? styles.spriteFatigued : undefined,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  levelBadge: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 2,
  },
  fatigueAura: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors['crimson-wash'],
    zIndex: 0,
  },
  fatiguePulseActive: {
    opacity: 0.9,
  },
  fatigueStatic: {
    opacity: 0.55,
  },
  sprite: {
    width: '80%',
    zIndex: 1,
  },
  spriteFatigued: {
    opacity: 0.85,
  },
});
