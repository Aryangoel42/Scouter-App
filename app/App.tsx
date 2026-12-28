import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { OBSIDIAN, Scanlines, useScouterFonts } from './components';
import { RootNavigator } from './navigation';

export default function App(): React.JSX.Element {
  const [fontsLoaded, fontError] = useScouterFonts();

  useEffect(() => {
    void ScreenOrientation.lockAsync(
      ScreenOrientation.OrientationLock.PORTRAIT_UP
    ).catch(() => {
      // Orientation lock is unavailable in some web/test environments.
    });
  }, []);

  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <StatusBar style="light" />
        {fontsLoaded || fontError ? <RootNavigator /> : null}
        <Scanlines />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: OBSIDIAN,
  },
});
