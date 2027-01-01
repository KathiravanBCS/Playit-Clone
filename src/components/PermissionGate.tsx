import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '@/constants/theme';
import { hasMediaPermission, requestMediaPermission, scanLibrary, watchLibrary } from '@/lib/library';

/**
 * Explains why the app needs access before asking, and offers a way out
 * (import files manually) instead of nagging.
 */
export function PermissionGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'checking' | 'granted' | 'denied'>('checking');

  useEffect(() => {
    hasMediaPermission()
      .then((ok) => {
        setState(ok ? 'granted' : 'denied');
        if (ok) {
          watchLibrary();
          scanLibrary().catch(() => {});
        }
      })
      .catch(() => setState('denied'));
  }, []);

  if (state === 'checking') return null;
  if (state === 'granted') return <>{children}</>;

  return (
    <View style={styles.wrap}>
      <Ionicons name="folder-open-outline" size={48} color={colors.accent} />
      <Text style={styles.title}>Find your music and videos</Text>
      <Text style={styles.body}>
        To list the songs and videos on this device, the app needs permission to read audio and video files. It never asks for
        your photos, location, camera or contacts, and nothing is uploaded.
      </Text>
      <Pressable
        style={styles.button}
        onPress={async () => {
          const ok = await requestMediaPermission();
          setState(ok ? 'granted' : 'denied');
          if (ok) {
            watchLibrary();
            scanLibrary().catch(() => {});
          }
        }}>
        <Text style={styles.buttonText}>Allow access</Text>
      </Pressable>
      <Pressable onPress={() => Linking.openSettings()}>
        <Text style={styles.link}>Open system settings</Text>
      </Pressable>
      <Pressable onPress={() => setState('granted')}>
        <Text style={styles.link}>Skip and import files myself</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md, backgroundColor: colors.bg },
  title: { color: colors.text, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  body: { color: colors.textDim, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  button: { backgroundColor: colors.accent, paddingHorizontal: spacing.xl, paddingVertical: spacing.md, borderRadius: radius.pill, marginTop: spacing.sm },
  buttonText: { color: '#04130D', fontWeight: '700', fontSize: 15 },
  link: { color: colors.accent, fontSize: 14, paddingVertical: spacing.xs },
});
