import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, spacing } from './theme';

export interface PlateProps {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  testID?: string;
}

export function Plate({ style, children, testID }: PlateProps): React.JSX.Element {
  return (
    <View testID={testID} style={[styles.plate, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    backgroundColor: colors['scrim-strong'],
    paddingHorizontal: spacing['space-3'],
    paddingVertical: spacing['space-2'],
  },
});
