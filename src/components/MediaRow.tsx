import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '@/constants/theme';
import { formatDuration } from '@/lib/format';
import type { MediaItem } from '@/lib/library';

type Props = {
  item: MediaItem;
  active?: boolean;
  progress?: number;
  onPress: () => void;
  onMore?: () => void;
};

export function MediaRow({ item, active, progress, onPress, onMore }: Props) {
  const isVideo = item.kind === 'video';
  const subtitle = isVideo
    ? [formatDuration(item.duration), item.height ? `${item.height}p` : null, item.folder]
        .filter(Boolean)
        .join(' · ')
    : [item.artist ?? 'Unknown artist', formatDuration(item.duration)].join(' · ');
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${subtitle}`}>
      <View style={[styles.thumb, isVideo && styles.thumbVideo]}>
        <Ionicons name={isVideo ? 'film-outline' : 'musical-note'} size={isVideo ? 26 : 20} color={active ? colors.accent : colors.textDim} />
        {progress !== undefined && progress > 0 ? (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.min(100, progress * 100)}%` }]} />
          </View>
        ) : null}
      </View>
      <View style={styles.text}>
        <Text numberOfLines={isVideo ? 2 : 1} style={[styles.title, active && { color: colors.accent }]}>
          {item.title}
        </Text>
        <Text numberOfLines={1} style={styles.subtitle}>
          {subtitle}
        </Text>
      </View>
      {onMore ? (
        <Pressable hitSlop={12} onPress={onMore} accessibilityLabel={`More options for ${item.title}`}>
          <Ionicons name="ellipsis-vertical" size={18} color={colors.textDim} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, gap: spacing.md },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbVideo: { width: 96, height: 56 },
  progressTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.15)' },
  progressFill: { height: 3, backgroundColor: colors.accent },
  text: { flex: 1 },
  title: { color: colors.text, fontSize: 15, fontWeight: '500' },
  subtitle: { color: colors.textDim, fontSize: 12, marginTop: 2 },
});
