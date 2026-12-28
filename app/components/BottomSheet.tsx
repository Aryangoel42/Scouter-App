import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, spacing, strokes } from './theme';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  testID?: string;
}

export function BottomSheet({
  visible,
  onClose,
  accessibilityLabel,
  style,
  children,
  testID,
}: BottomSheetProps): React.JSX.Element {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View
        testID={testID}
        accessibilityViewIsModal
        accessibilityLabel={accessibilityLabel}
        style={styles.backdrop}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close sheet"
          onPress={onClose}
          style={styles.scrim}
        />
        <View style={[styles.sheet, style]}>{children}</View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors['scrim-strong'],
  },
  scrim: {
    flex: 1,
  },
  sheet: {
    backgroundColor: colors.slate,
    borderTopWidth: strokes.hud,
    borderTopColor: colors['scouter-green'],
    paddingHorizontal: spacing['space-4'],
    paddingTop: spacing['space-4'],
    paddingBottom: spacing['space-6'],
    gap: spacing['space-3'],
  },
});
