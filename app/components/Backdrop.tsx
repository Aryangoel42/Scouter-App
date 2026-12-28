import React from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, opacity } from './theme';

export type BackdropVariant = 'screen' | 'panel' | 'splash' | 'alert';

export interface BackdropProps {
  source: ImageSourcePropType;
  variant?: BackdropVariant;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function resolveBackdropOpacity(variant: BackdropVariant): number {
  switch (variant) {
    case 'panel':
      return opacity.backdropPanel;
    case 'splash':
      return opacity.backdropFull;
    case 'alert':
    case 'screen':
    default:
      return opacity.backdropScreen;
  }
}

export function Backdrop({
  source,
  variant = 'screen',
  style,
  testID,
}: BackdropProps): React.JSX.Element {
  const imageOpacity = resolveBackdropOpacity(variant);

  return (
    <View
      testID={testID}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.container, style]}
    >
      <Image
        source={source}
        resizeMode="cover"
        style={[styles.image, { opacity: imageOpacity }]}
      />
      <View
        testID="backdrop-scrim"
        style={[
          styles.scrim,
          variant === 'alert' ? styles.alertWash : undefined,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.obsidian,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.scrim,
  },
  alertWash: {
    backgroundColor: colors['crimson-wash'],
  },
});
