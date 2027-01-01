import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '@/constants/theme';
import { useStore } from '@/lib/store';
import { currentTrack, music, next, togglePlay } from '@/player/music';

/** The always-visible "now playing" bar above the tab bar. */
export function MiniPlayer() {
  const track = useStore(music, (s) => currentTrack(s));
  const playing = useStore(music, (s) => s.playing);
  const pct = useStore(music, (s) => (s.duration > 0 ? s.position / s.duration : 0));
  if (!track) return null;
  return (
    <Pressable style={styles.wrap} onPress={() => router.push('/now-playing')} accessibilityLabel={`Now playing ${track.title}. Open player`}>
      <View style={[styles.progress, { width: `${pct * 100}%` }]} />
      <View style={styles.art}>
        <Ionicons name="musical-notes" size={18} color={colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={styles.title}>
          {track.title}
        </Text>
        <Text numberOfLines={1} style={styles.artist}>
          {track.artist ?? 'Unknown artist'}
        </Text>
      </View>
      <Pressable hitSlop={10} onPress={togglePlay} accessibilityLabel={playing ? 'Pause' : 'Play'}>
        <Ionicons name={playing ? 'pause' : 'play'} size={26} color={colors.text} />
      </Pressable>
      <Pressable hitSlop={10} onPress={next} accessibilityLabel="Next track">
        <Ionicons name="play-skip-forward" size={22} color={colors.text} />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.sm,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceHigh,
    overflow: 'hidden',
  },
  progress: { position: 'absolute', left: 0, bottom: 0, height: 2, backgroundColor: colors.accent },
  art: { width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 14, fontWeight: '600' },
  artist: { color: colors.textDim, fontSize: 12 },
});
