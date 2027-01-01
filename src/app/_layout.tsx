import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PermissionGate } from '@/components/PermissionGate';
import { colors } from '@/constants/theme';
import { getDb } from '@/lib/db';
import { loadSettings } from '@/lib/settings';
import { initMusic } from '@/player/music';

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, primary: colors.accent, text: colors.text, border: colors.border },
};

export default function RootLayout() {
  useEffect(() => {
    // Library screens are portrait; the video screen unlocks rotation itself.
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    getDb()
      .then(() => Promise.all([loadSettings(), initMusic()]))
      .catch((e) => console.warn('Startup failed', e));
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider>
        <ThemeProvider value={theme}>
          <StatusBar style="light" />
          <PermissionGate>
            <Stack screenOptions={{ headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="now-playing" options={{ presentation: 'modal', headerShown: false }} />
              <Stack.Screen name="queue" options={{ title: 'Up next', presentation: 'modal' }} />
              <Stack.Screen name="video/[id]" options={{ headerShown: false, animation: 'fade', orientation: 'all' }} />
              <Stack.Screen name="playlist/[id]" options={{ title: 'Playlist' }} />
              <Stack.Screen name="hidden" options={{ title: 'Hidden items' }} />
            </Stack>
          </PermissionGate>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
