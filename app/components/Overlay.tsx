import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, spacing } from './theme';

export interface OverlayProps {
  visible: boolean;
  onClose?: () => void;
  dismissOnBackdropPress?: boolean;
  accessibilityLabel?: string;
  panelStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  testID?: string;
}

export function Overlay({
  visible,
  onClose,
  dismissOnBackdropPress = false,
  accessibilityLabel,
  panelStyle,
  children,
  testID,
}: OverlayProps): React.JSX.Element {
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
          accessibilityLabel="Close dialog"
          disabled={!dismissOnBackdropPress}
          onPress={dismissOnBackdropPress ? onClose : undefined}
          style={StyleSheet.absoluteFillObject}
        />
        <View style={[styles.panel, panelStyle]}>{children}</View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors['scrim-strong'],
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing['space-4'],
  },
  panel: {
    width: '100%',
    maxWidth: 398,
    zIndex: 1,
  },
});
