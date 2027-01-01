import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddToPlaylistSheet } from '@/components/AddToPlaylistSheet';
import { OptionsSheet, type SheetOption } from '@/components/OptionsSheet';
import { SeekBar } from '@/components/SeekBar';
import { colors, radius, spacing } from '@/constants/theme';
import { formatDuration } from '@/lib/format';
import { useStore } from '@/lib/store';
import {
  currentTrack,
  music,
  next,
  previous,
  seekTo,
  setRate,
  setSleepTimer,
  togglePlay,
  toggleRepeat,
  toggleShuffle,
} from '@/player/music';

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const SLEEP = [5, 15, 30, 45, 60, 90];

export default function NowPlaying() {
  const track = useStore(music, (s) => currentTrack(s));
  const playing = useStore(music, (s) => s.playing);
  const position = useStore(music, (s) => s.position);
  const duration = useStore(music, (s) => s.duration);
  const shuffle = useStore(music, (s) => s.queue.shuffle);
  const repeat = useStore(music, (s) => s.queue.repeat);
  const rate = useStore(music, (s) => s.rate);
  const sleep = useStore(music, (s) => s.sleep);
  const [scrub, setScrub] = useState<number | null>(null);
  const [sheet, setSheet] = useState<{ title: string; options: SheetOption[] } | null>(null);
  const [addIds, setAddIds] = useState<string[] | null>(null);
  const sleepLabel = useSleepLabel(sleep);

  if (!track) {
    return (
      <SafeAreaView style={styles.screen}>
        <Pressable onPress={() => router.back()} style={styles.close}>
          <Ionicons name="chevron-down" size={28} color={colors.text} />
        </Pressable>
        <Text style={[styles.artist, { textAlign: 'center', marginTop: 80 }]}>Nothing is playing</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Close player">
          <Ionicons name="chevron-down" size={28} color={colors.text} />
        </Pressable>
        <Pressable onPress={() => router.push('/queue')} hitSlop={10} accessibilityLabel="Open queue">
          <Ionicons name="list" size={24} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.art}>
        <Ionicons name="musical-notes" size={120} color={colors.accent} />
      </View>

      <View style={styles.meta}>
        <Text style={styles.title} numberOfLines={2}>
          {track.title}
        </Text>
        <Text style={styles.artist} numberOfLines={1}>
          {track.artist ?? 'Unknown artist'}
        </Text>
      </View>

      <View style={styles.seek}>
        <SeekBar value={position} max={duration || track.duration} onSeek={seekTo} onScrub={setScrub} />
        <View style={styles.times}>
          <Text style={styles.time}>{formatDuration(scrub ?? position)}</Text>
          <Text style={styles.time}>{formatDuration(duration || track.duration)}</Text>
        </View>
      </View>

      <View style={styles.controls}>
        <Pressable onPress={toggleShuffle} hitSlop={10} accessibilityLabel={`Shuffle ${shuffle ? 'on' : 'off'}`}>
          <Ionicons name="shuffle" size={24} color={shuffle ? colors.accent : colors.textDim} />
        </Pressable>
        <Pressable onPress={previous} hitSlop={10} accessibilityLabel="Previous">
          <Ionicons name="play-skip-back" size={32} color={colors.text} />
        </Pressable>
        <Pressable onPress={togglePlay} style={styles.playBtn} accessibilityLabel={playing ? 'Pause' : 'Play'}>
          <Ionicons name={playing ? 'pause' : 'play'} size={36} color="#04130D" />
        </Pressable>
        <Pressable onPress={next} hitSlop={10} accessibilityLabel="Next">
          <Ionicons name="play-skip-forward" size={32} color={colors.text} />
        </Pressable>
        <Pressable onPress={toggleRepeat} hitSlop={10} accessibilityLabel={`Repeat ${repeat}`}>
          <Ionicons name={repeat === 'one' ? 'repeat' : 'repeat-outline'} size={24} color={repeat === 'off' ? colors.textDim : colors.accent} />
          {repeat === 'one' ? <Text style={styles.one}>1</Text> : null}
        </Pressable>
      </View>

      <View style={styles.extras}>
        <Pressable
          style={styles.extra}
          onPress={() => setSheet({ title: 'Playback speed', options: RATES.map((r) => ({ label: `${r}×`, selected: r === rate, onPress: () => setRate(r) })) })}>
          <Ionicons name="speedometer-outline" size={20} color={rate !== 1 ? colors.accent : colors.textDim} />
          <Text style={styles.extraText}>{rate}×</Text>
        </Pressable>
        <Pressable
          style={styles.extra}
          onPress={() =>
            setSheet({
              title: 'Sleep timer',
              options: [
                ...SLEEP.map((m) => ({ label: `${m} minutes`, onPress: () => setSleepTimer(m) })),
                { label: 'End of current track', onPress: () => setSleepTimer('endOfTrack') },
                ...(sleep ? [{ label: 'Turn off timer', destructive: true, onPress: () => setSleepTimer(null) }] : []),
              ],
            })
          }>
          <Ionicons name="moon-outline" size={20} color={sleep ? colors.accent : colors.textDim} />
          <Text style={styles.extraText}>{sleepLabel}</Text>
        </Pressable>
        <Pressable style={styles.extra} onPress={() => setAddIds([track.id])}>
          <Ionicons name="add-circle-outline" size={20} color={colors.textDim} />
          <Text style={styles.extraText}>Playlist</Text>
        </Pressable>
      </View>

      <OptionsSheet visible={!!sheet} title={sheet?.title} options={sheet?.options ?? []} onClose={() => setSheet(null)} />
      <AddToPlaylistSheet mediaIds={addIds} onClose={() => setAddIds(null)} />
    </SafeAreaView>
  );
}

function useSleepLabel(sleep: ReturnType<typeof music.get>['sleep']) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!sleep || !('endsAt' in sleep)) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [sleep]);
  if (!sleep) return 'Sleep';
  if ('endOfTrack' in sleep) return 'End of track';
  return formatDuration(Math.max(0, (sleep.endsAt - now) / 1000));
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.xl },
  close: { padding: spacing.lg },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.md },
  art: {
    aspectRatio: 1,
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
  meta: { marginTop: spacing.xl },
  title: { color: colors.text, fontSize: 22, fontWeight: '700' },
  artist: { color: colors.textDim, fontSize: 15, marginTop: 4 },
  seek: { marginTop: spacing.lg },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { color: colors.textDim, fontSize: 12, fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.lg },
  playBtn: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  one: { position: 'absolute', right: -6, top: -4, color: colors.accent, fontSize: 10, fontWeight: '800' },
  extras: { flexDirection: 'row', justifyContent: 'space-around', marginTop: spacing.xl },
  extra: { alignItems: 'center', gap: 4 },
  extraText: { color: colors.textDim, fontSize: 12 },
});
