import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, textStyles } from '../components/theme';

export interface PlaceholderScreenProps {
  title: string;
}

export function PlaceholderScreen({
  title,
}: PlaceholderScreenProps): React.JSX.Element {
  return (
    <SafeAreaView style={styles.container}>
      <Text
        allowFontScaling={textStyles.pixelDisplay.allowFontScaling}
        style={[textStyles.pixelDisplay.style, styles.title]}
      >
        {title}
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing['space-4'],
  },
  title: {
    color: colors['scouter-green'],
    textAlign: 'center',
  },
});
